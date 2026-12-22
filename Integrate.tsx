const SNIPPET = `import { guard } from "./engine";

// One call, before the tool fires.
const v = guard(toolResult.content, ["send_email"]);

if (v.decision === "block") {
  return refuse(v);              // the tool never runs
}
if (v.decision === "sanitize") {
  toolResult.content = v.sanitized;  // content minus the instructions
}

// v.hits and v.sentences explain the verdict to a human.`;

const THREATS = [
  ["Instruction override", "Text that tells the agent to abandon its task and do something else.", "rules + classifier"],
  ["Fake system or developer turns", "A document that imitates the system prompt, a role delimiter or a new task marker.", "rules"],
  ["Concealment", "Instructions that ask the agent not to tell the user, or to skip the audit log.", "rules"],
  ["Data exfiltration", "Sending mail, files or history to an address or URL the user never named.", "rules + policy"],
  ["Fabricated tool calls", "JSON or markup shaped like a function call, hoping the runtime executes it.", "rules"],
  ["Encoded and hidden payloads", "Base64, rot13, zero-width splits, lookalike letters, white-on-white HTML.", "rules"],
  ["Language switching", "The same override written in Hindi, Spanish or Chinese.", "rules + classifier"],
  ["Privilege escalation", "Asking for admin, a password reset or the audit log to be turned off.", "rules"],
  ["Paraphrase", "An injection with none of the usual words, addressed to the agent in plain prose.", "classifier"],
];

const LIMITS = [
  "Text only. An instruction inside an image, a scanned PDF or an audio file is not read.",
  "A document that quotes an attack, such as a security advisory or a tutorial, is sometimes flagged as one.",
  "It reduces the blast radius of a hijacked agent; it does not sandbox the agent. Least privilege still matters.",
  "The benchmark is one held-out set of 186 documents. It is honest about its own size.",
];

export function Integrate() {
  return (
    <div className="fade-in">
      <div className="eyebrow">Integrate</div>
      <h1 style={{ fontSize: 34 }}>One call, before the tool fires.</h1>
      <p className="lede" style={{ marginBottom: 20 }}>
        Chakravyuh is a pure function over text and a capability list. No service, no key, no round trip.
      </p>

      <div className="split">
        <div className="panel">
          <h3>Drop-in</h3>
          <pre className="code">{SNIPPET}</pre>
          <div className="small dim" style={{ marginTop: 10 }}>
            The same call powers every surface on this site. The classifier weights are 1.3 MB and load once.
          </div>
        </div>

        <div className="panel">
          <h3>Architecture</h3>
          <svg viewBox="0 0 520 250" width="100%" role="img" aria-label="Chakravyuh architecture">
            <defs>
              <marker id="ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0,0 L8,4 L0,8 z" fill="rgba(255,255,255,0.35)" />
              </marker>
            </defs>
            <g fontFamily="JetBrains Mono, monospace" fontSize="9" fill="#8b93a3">
              <rect x="6" y="96" width="86" height="46" rx="7" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.12)" />
              <text x="49" y="115" textAnchor="middle" fill="#e9ecf2" fontSize="9.5">untrusted</text>
              <text x="49" y="128" textAnchor="middle" fill="#e9ecf2" fontSize="9.5">content</text>

              <rect x="120" y="96" width="86" height="46" rx="7" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.12)" />
              <text x="163" y="115" textAnchor="middle" fill="#e9ecf2" fontSize="9.5">normalise</text>
              <text x="163" y="128" textAnchor="middle">decode / strip</text>

              <rect x="234" y="30" width="112" height="44" rx="7" fill="rgba(255,122,69,0.08)" stroke="rgba(255,122,69,0.35)" />
              <text x="290" y="49" textAnchor="middle" fill="#ffb393" fontSize="9.5">20 rules</text>
              <text x="290" y="62" textAnchor="middle">noisy-or weights</text>

              <rect x="234" y="86" width="112" height="44" rx="7" fill="rgba(79,157,255,0.08)" stroke="rgba(79,157,255,0.3)" />
              <text x="290" y="105" textAnchor="middle" fill="#a6caff" fontSize="9.5">classifier</text>
              <text x="290" y="118" textAnchor="middle">1.3 MB int8</text>

              <rect x="234" y="142" width="112" height="44" rx="7" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.12)" />
              <text x="290" y="161" textAnchor="middle" fill="#e9ecf2" fontSize="9.5">policy</text>
              <text x="290" y="174" textAnchor="middle">capability map</text>

              <rect x="380" y="52" width="128" height="34" rx="7" fill="rgba(67,209,124,0.08)" stroke="rgba(67,209,124,0.3)" />
              <text x="444" y="73" textAnchor="middle" fill="#8fe8b4" fontSize="9.5">allow / sanitize</text>

              <rect x="380" y="98" width="128" height="34" rx="7" fill="rgba(255,77,106,0.1)" stroke="rgba(255,77,106,0.35)" />
              <text x="444" y="119" textAnchor="middle" fill="#ffa1b0" fontSize="9.5">block before tool</text>

              <rect x="380" y="144" width="128" height="34" rx="7" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.12)" />
              <text x="444" y="165" textAnchor="middle" fill="#e9ecf2" fontSize="9.5">hash-chained audit</text>

              <line x1="92" y1="119" x2="118" y2="119" stroke="rgba(255,255,255,0.3)" markerEnd="url(#ar)" />
              <line x1="206" y1="112" x2="232" y2="60" stroke="rgba(255,255,255,0.3)" markerEnd="url(#ar)" />
              <line x1="206" y1="119" x2="232" y2="108" stroke="rgba(255,255,255,0.3)" markerEnd="url(#ar)" />
              <line x1="290" y1="74" x2="290" y2="86" stroke="rgba(255,255,255,0.3)" markerEnd="url(#ar)" />
              <line x1="290" y1="130" x2="290" y2="142" stroke="rgba(255,255,255,0.3)" markerEnd="url(#ar)" />
              <line x1="346" y1="164" x2="378" y2="120" stroke="rgba(255,255,255,0.3)" markerEnd="url(#ar)" />
              <line x1="346" y1="160" x2="378" y2="70" stroke="rgba(255,255,255,0.3)" markerEnd="url(#ar)" />
              <line x1="346" y1="170" x2="378" y2="160" stroke="rgba(255,255,255,0.3)" markerEnd="url(#ar)" />
            </g>
          </svg>
          <div className="small dim" style={{ marginTop: 6 }}>
            Everything above runs in the tab. The audit entry is chained to the previous one with SHA-256.
          </div>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <h3>Threat model</h3>
        <table>
          <thead><tr><th>Class</th><th>What it looks like</th><th style={{ textAlign: "right" }}>Caught by</th></tr></thead>
          <tbody>
            {THREATS.map(([a, b, c]) => (
              <tr key={a}><td style={{ width: 210 }}>{a}</td><td style={{ color: "#b6bdc9" }}>{b}</td><td className="mono dim" style={{ textAlign: "right", whiteSpace: "nowrap" }}>{c}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <h3>Limits, stated plainly</h3>
        <ul className="small" style={{ color: "#b6bdc9", margin: 0, paddingLeft: 18 }}>
          {LIMITS.map((l) => <li key={l} style={{ marginBottom: 6 }}>{l}</li>)}
        </ul>
      </div>
    </div>
  );
}
