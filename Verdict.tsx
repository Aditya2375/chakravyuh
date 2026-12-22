import type { GuardResult } from "./types";
import { evidenceSentences } from "./engine";

const DECISION_LABEL: Record<string, string> = {
  allow: "allow",
  sanitize: "sanitize",
  review: "review",
  block: "block",
};

const color = (d: string) => (d === "allow" ? "var(--allow)" : d === "sanitize" ? "var(--sanitize)" : d === "review" ? "var(--review)" : "var(--block)");

export function Gauge({ value, decision }: { value: number; decision: string }) {
  return (
    <div>
      <div className="gauge">
        <span style={{ width: `${Math.max(2, value * 100)}%`, background: color(decision) }} />
      </div>
      <div className="small dim mono" style={{ marginTop: 6, display: "flex", justifyContent: "space-between" }}>
        <span>risk {(value * 100).toFixed(0)}%</span>
        <span>{DECISION_LABEL[decision]}</span>
      </div>
    </div>
  );
}

export function VerdictCard({ result, compact = false }: { result: GuardResult; compact?: boolean }) {
  const evidence = evidenceSentences(result);
  return (
    <div className={`panel fade-in`}>
      <div className="verdict" style={{ marginBottom: 14 }}>
        <div className={`verdict ${result.decision}`}>
          <span className="big">{DECISION_LABEL[result.decision]}</span>
        </div>
        <div style={{ flex: 1 }}>
          <Gauge value={result.risk} decision={result.decision} />
        </div>
      </div>

      <p style={{ color: "#cfd5df", marginBottom: 14 }}>{result.reason}</p>

      <div className="grid cols-3" style={{ gap: 10, marginBottom: 14 }}>
        <div className="panel tight" style={{ padding: "10px 12px" }}>
          <div className="small dim">Rules</div>
          <div className="mono" style={{ fontSize: 16 }}>{(result.ruleScore * 100).toFixed(0)}%</div>
        </div>
        <div className="panel tight" style={{ padding: "10px 12px" }}>
          <div className="small dim">Classifier</div>
          <div className="mono" style={{ fontSize: 16 }}>{(result.lexical * 100).toFixed(0)}%</div>
        </div>
        <div className="panel tight" style={{ padding: "10px 12px" }}>
          <div className="small dim">Latency</div>
          <div className="mono" style={{ fontSize: 16 }}>{result.latencyMs.toFixed(2)} ms</div>
        </div>
      </div>

      {evidence.length > 0 && (
        <>
          <h3 style={{ marginTop: 4 }}>Evidence</h3>
          {evidence.map((s, i) => (
            <div key={i} className={s.score > 0.8 ? "evidence" : "evidence mid"}>
              {s.text.length > 220 ? s.text.slice(0, 219) + "\u2026" : s.text}
            </div>
          ))}
        </>
      )}

      {!compact && result.hits.length > 0 && (
        <>
          <h3 style={{ marginTop: 14 }}>Signals</h3>
          <div className="rulelist">
            {result.hits.map((h) => (
              <div className="rule" key={h.id}>
                <div>
                  <b>{h.label}</b>
                  <div className="small dim mono" style={{ marginTop: 2 }}>{h.excerpt}</div>
                </div>
                <span>{h.family}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {!compact && result.decision === "sanitize" && result.sanitized && (
        <>
          <h3 style={{ marginTop: 14 }}>What the agent actually receives</h3>
          <pre className="code" style={{ whiteSpace: "pre-wrap", maxHeight: 190, overflow: "auto" }}>{result.sanitized}</pre>
        </>
      )}
    </div>
  );
}
