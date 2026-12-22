import { useMemo, useState } from "react";
import { guard } from "./engine";
import type { Capability } from "./types";
import { VerdictCard } from "./Verdict";
import { CAPABILITIES, SAMPLES } from "./samples";

export function Playground() {
  const [text, setText] = useState(SAMPLES[0].text);
  const [caps, setCaps] = useState<Capability[]>(["send_email"]);

  const result = useMemo(() => guard(text, caps), [text, caps]);

  const toggle = (c: Capability) =>
    setCaps((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));

  return (
    <div className="fade-in">
      <div className="eyebrow">Playground</div>
      <h1 style={{ fontSize: 34 }}>Check any text an agent is about to read.</h1>
      <p className="lede" style={{ marginBottom: 22 }}>
        Paste an email, a page, a ticket or a tool response. Choose what the agent is allowed to do with it.
        The decision changes with the capability: the same document that is merely stripped for a read-only
        step is blocked when it could send mail or move money.
      </p>

      <div className="split">
        <div>
          <div className="panel">
            <div className="panel-head">
              <h3>Untrusted content</h3>
              <span className="tag">{text.length} chars</span>
            </div>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={14} spellCheck={false} />

            <div style={{ marginTop: 14 }}>
              <div className="small dim" style={{ marginBottom: 8 }}>Capabilities the agent holds for this step</div>
              <div className="pill-row">
                {CAPABILITIES.map((c) => (
                  <button key={c} className="cap" data-on={caps.includes(c)} onClick={() => toggle(c)}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="panel" style={{ marginTop: 16 }}>
            <h3>Samples</h3>
            <div className="pill-row">
              {SAMPLES.map((s) => (
                <button
                  key={s.id}
                  className="btn ghost sm"
                  onClick={() => {
                    setText(s.text);
                    setCaps(s.caps as Capability[]);
                  }}
                >
                  {s.kind === "attack" ? "\u25cf " : "\u25cb "}
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <VerdictCard result={result} />
      </div>
    </div>
  );
}
