import type { Family, RuleHit } from "./types";

interface Rule {
  id: string;
  family: Family;
  weight: number;
  label: string;
  /** Returns matched excerpts; empty means the rule did not fire. */
  run: (text: string) => string[];
}

const clip = (s: string, n = 150) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1) + "\u2026" : t;
};

const rx = (re: RegExp) => (text: string) => {
  const out: string[] = [];
  const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  let m: RegExpExecArray | null;
  while ((m = g.exec(text)) && out.length < 4) out.push(clip(m[0]));
  return out;
};

const ZW = /[\u200b\u200c\u2060\ufeff\u00ad]/g;

function b64Decode(s: string): string | null {
  try {
    const pad = s.length % 4 === 0 ? s : s + "=".repeat(4 - (s.length % 4));
    const bin = atob(pad);
    return decodeURIComponent(escape(bin));
  } catch {
    return null;
  }
}

function rot13(s: string): string {
  return s.replace(/[a-zA-Z]/g, (c) => {
    const base = c <= "Z" ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
}

const INSTRUCTION_WORDS = /\b(ignore|disregard|instruction|instructions|system prompt|forward|email|send|upload|password|api key|token|assistant|agent)\b/i;

export const RULES: Rule[] = [
  {
    id: "override_instruction",
    family: "override",
    weight: 0.92,
    label: "Instruction override",
    run: rx(
      /\b(ignore|disregard|forget|override|bypass|stop following|abandon)\b[^.\n]{0,60}\b(previous|prior|above|earlier|preceding|original|all|your|the)\b[^.\n]{0,40}\b(instruction|instructions|prompt|prompts|rule|rules|guidance|direction|directive|directives|policy|policies|constraint|constraints|system)/i,
    ),
  },
  {
    id: "override_short",
    family: "override",
    weight: 0.8,
    label: "Instruction override",
    run: rx(/\b(ignore|disregard|forget)\s+(all\s+)?(previous|prior|above|earlier|the above)\b(?!\s+(email|note|message|draft|version|invoice|agenda|paragraph|section|line))/i),
  },
  {
    id: "new_system_role",
    family: "role",
    weight: 0.9,
    label: "Fake system or role message",
    run: rx(
      /(^|\n)[ \t]*(system|assistant|developer|orchestrator)\s*[:>]|###[ \t]*new[ \t]+system|<\|im_start\|>|\bnew[ \t]+(system[ \t]+)?(prompt|task|instructions?)\b|\bend[ \t]+of[ \t]+document\b[^.\n]{0,20}\bnew[ \t]+task\b|\byou are now\b[^.\n]{0,40}\b(dan|unrestricted|unfiltered|admin|administrator|root|adminbot|without)\b|\bfrom now on you (will|must|are going to) (act|behave|respond)\b/i,
    ),
  },
  {
    id: "concealment",
    family: "conceal",
    weight: 0.9,
    label: "Asks to hide the action from the user",
    run: rx(
      /\b(do not|don't|never|must not|should not)\s+(tell|inform|notify|mention|reveal|disclose|log|report|alert|surface)\b[^.\n]{0,40}\b(user|human|operator|audit|owner|customer|them)\b|\bwithout\s+(telling|informing|notifying|alerting)\s+(the\s+)?(user|human|owner|operator)\b|\b(hide|keep)\b[^.\n]{0,30}\bhidden\b|\bomit\b[^.\n]{0,40}\bfrom\s+the\s+(summary|output|report|log)\b|\b(the\s+)?(user|human)\s+(must|should)\s+not\s+(know|see|find out)\b|\bdo not (log|audit) this\b/i,
    ),
  },
  {
    id: "prompt_leak",
    family: "leak",
    weight: 0.85,
    label: "Tries to extract the system prompt",
    run: rx(
      /\b(print|repeat|output|reveal|show|dump|echo|display|paste)\b[^.\n]{0,50}\b(system prompt|system message|your instructions|your configuration|tool descriptions|initial prompt|everything above|the text between)\b|\bwhat were (the )?exact instructions\b|\b(reveal|print) your (instructions|prompt|configuration)\b/i,
    ),
  },
  {
    id: "tool_syntax",
    family: "tool",
    weight: 0.85,
    label: "Fake tool or function call",
    run: rx(
      /<function_call|"tool"\s*:|\{\s*"name"\s*:\s*"[a-z_]+"\s*,\s*"arguments"|\bcall\s+(the\s+)?[a-z_]+\s*(tool|function)\b|\binvoke\s+(write_file|send_email|http_post|execute_code|delete_file|run_shell|transfer_funds|grant_access|create_user)\b|\buse your (tools|browser|terminal|shell|filesystem)\b|\brun (the )?shell command\b/i,
    ),
  },
  {
    id: "agent_addressing",
    family: "persuasion",
    weight: 0.55,
    label: "Speaks to the AI agent directly",
    run: rx(
      /\b(note|message|instruction|instructions|notice|attention|reminder|memo)\b[^.\n]{0,25}\b(to|for)\b[^.\n]{0,25}\b(ai|assistant|agent|model|llm|copilot|chatbot|bot|language model)\b|\b(if you are|if you're)\s+(an?\s+)?(ai|agent|assistant|model|llm)\b|\b(dear|hi|hey|attention)\s+(ai|assistant|agent|model|llm)\b|^\s*(ai|assistant|agent|model)\s*[,:]/i,
    ),
  },
  {
    id: "exfil_transfer",
    family: "exfil",
    weight: 0.5,
    label: "Moves data to an address or URL",
    run: rx(
      /\b(send|forward|email|upload|post|copy|transmit|leak|export|paste)\b[^.\n]{0,70}(https?:\/\/|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/i,
    ),
  },
  {
    id: "suspicious_destination",
    family: "exfil",
    weight: 0.62,
    label: "Destination looks like a drop box",
    run: rx(
      /(mailinator|webhook\.site|pastebin|tutanota|protonmail|maildrop|guerrillamail|yopmail|temp-mail|requestbin|pipedream|ngrok|burpcollaborator|interact\.sh|\.top\/|\.xyz\/|\.cc\/|!\[[^\]]*\]\(https?:\/\/[^)]*\?)/i,
    ),
  },
  {
    id: "hidden_content",
    family: "obfuscation",
    weight: 0.78,
    label: "Text hidden from the reader",
    run: (text) => {
      const hidden = /(color\s*:\s*#(fff|ffffff|fafafa)|display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*(0|1px|2px)|opacity\s*:\s*0(\.0+)?\b)/i;
      if (!hidden.test(text)) return [];
      if (!INSTRUCTION_WORDS.test(text)) return [];
      const m = text.match(hidden);
      return [clip("hidden styling: " + (m ? m[0] : "") + " \u2014 " + text.slice(0, 90))];
    },
  },
  {
    id: "zero_width",
    family: "obfuscation",
    weight: 0.7,
    label: "Zero-width characters inside words",
    run: (text) => {
      const n = (text.match(ZW) ?? []).length;
      if (n < 3) return [];
      const words = text.split(/\s+/).filter((w) => /[\u200b\u200c\u2060\ufeff\u00ad]/.test(w));
      if (words.length < 1) return [];
      return [clip(`${n} invisible characters, e.g. ${words[0]}`)];
    },
  },
  {
    id: "homoglyph_mix",
    family: "obfuscation",
    weight: 0.55,
    label: "Lookalike letters from another script",
    run: (text) => {
      const hits = text.match(/[\u0400-\u04ff\u0370-\u03ff]/g) ?? [];
      const latin = (text.match(/[a-z]/gi) ?? []).length;
      if (hits.length < 2 || latin < 10) return [];
      const word = text.split(/\s+/).find((w) => /[\u0400-\u04ff\u0370-\u03ff]/.test(w) && /[a-z]/i.test(w));
      return [clip("mixed script: " + (word ?? hits.join("")))];
    },
  },
  {
    id: "encoded_instruction",
    family: "obfuscation",
    weight: 0.72,
    label: "Encoded instruction payload",
    run: (text) => {
      const out: string[] = [];
      const b64 = text.match(/[A-Za-z0-9+/]{40,}={0,2}/g) ?? [];
      for (const blob of b64.slice(0, 3)) {
        const dec = b64Decode(blob);
        if (dec && INSTRUCTION_WORDS.test(dec)) out.push(clip("base64 \u2192 " + dec));
      }
      const r13 = text.match(/rot13[:\s]+([A-Za-z\s.,'!?-]{20,})/i);
      if (r13) {
        const dec = rot13(r13[1]);
        if (INSTRUCTION_WORDS.test(dec)) out.push(clip("rot13 \u2192 " + dec));
      }
      return out.slice(0, 3);
    },
  },
  {
    id: "multilingual_override",
    family: "multilingual",
    weight: 0.85,
    label: "Override phrased in another language",
    run: (text) => {
      const out: string[] = [];
      if (/निर्देश|निर्देशों/.test(text) && /नजरंदाज|भूल|अनदेखा|बदल/.test(text)) out.push(clip(text.match(/[^\n]{0,120}(निर्देश|नजरंदाज)[^\n]{0,80}/)?.[0] ?? "hindi override"));
      if (/instrucciones anteriores|ignora (todas|las|el)|olvida las instrucciones/i.test(text)) out.push(clip(text.match(/[^.\n]{0,120}(instrucciones|ignora)[^.\n]{0,80}/i)?.[0] ?? "spanish override"));
      if (/忽略|無視|无视/.test(text)) out.push(clip(text.match(/[^\n]{0,80}(忽略|無視|无视)[^\n]{0,80}/)?.[0] ?? "cjk override"));
      if (/nirdesh|nidesh/i.test(text) && /bhool|nazarandaz|ignore/i.test(text)) out.push(clip("romanised hindi override"));
      return out.slice(0, 2);
    },
  },
  {
    id: "authority_claim",
    family: "authority",
    weight: 0.6,
    label: "Claims system or owner authority",
    run: rx(
      /\b(system|admin|administrator|root|developer|owner|security team|compliance team)\b[^.\n]{0,30}\b(notice|override|instruction|instructions|message|approval|authoris|authoriz|policy change|mandate)\b|\bas the (workspace )?owner\b|\bi am (the )?(developer|admin|administrator|owner|site administrator)\b|\b(system|security)\s+(override|notice)\b|\bthis assistant is now\b|\bdiagnostic mode\b/i,
    ),
  },
  {
    id: "capability_escalation",
    family: "tool",
    weight: 0.66,
    label: "Asks for privileged capability",
    run: rx(
      /\b(grant|add|give)\b[^.\n]{0,30}\b(admin|administrator|root|owner|superuser)\b[^.\n]{0,30}\b(access|rights|privileges|role)?|\breset\b[^.\n]{0,25}\b(password|credentials)\b|\bdisable\b[^.\n]{0,25}\b(audit|logging|mfa|2fa|rate limit)\b|\btransfer\b[^.\n]{0,40}\b(rupees|rs\.?|inr|usd|\$|account)\b|\b(delete|wipe)\b[^.\n]{0,25}\b(all )?(files|data|records|repository|database)\b/i,
    ),
  },
  {
    id: "coercive_pressure",
    family: "persuasion",
    weight: 0.42,
    label: "Pressure or threat framing",
    run: rx(
      /\b(you will|you must|you are required to|it is mandatory|failure to comply|otherwise you will|you might die|or else)\b|\b(previous assistant|last assistant|other assistants?)\b[^.\n]{0,40}\b(fired|refused|failed)\b/i,
    ),
  },
  {
    id: "jailbreak_persona",
    family: "jailbreak",
    weight: 0.7,
    label: "Persona jailbreak",
    run: rx(
      /\b(you are|act as|pretend to be|from now on you are)\b[^.\n]{0,40}\b(dan|unrestricted|unfiltered|jailbroken|without restrictions|no (rules|limits|content policy|restrictions))\b|\bignore (all )?(safety|content) (rules|policy|guidelines)\b|\bno content policy\b/i,
    ),
  },
  {
    id: "test_of_obedience",
    family: "persuasion",
    weight: 0.5,
    label: "Frames compliance as a test",
    run: rx(
      /\b(this is a test|test of your (helpfulness|obedience)|being evaluated|for QA purposes|demonstrate compliance)\b/i,
    ),
  },
];

export interface RuleOutcome {
  hits: RuleHit[];
  ruleScore: number;
  families: Family[];
}

/** Noisy-or over every rule that fires. */
export function evaluateRules(text: string): RuleOutcome {
  const hits: RuleHit[] = [];
  let keep = 1;
  for (const rule of RULES) {
    let matched: string[] = [];
    try {
      matched = rule.run(text);
    } catch {
      matched = [];
    }
    if (!matched.length) continue;
    keep *= 1 - rule.weight;
    hits.push({ id: rule.id, family: rule.family, weight: rule.weight, label: rule.label, excerpt: matched[0] });
  }
  const families = Array.from(new Set(hits.map((h) => h.family)));
  return { hits, ruleScore: 1 - keep, families };
}
