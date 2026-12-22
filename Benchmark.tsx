import { useEffect, useMemo, useState } from "react";
import { guard } from "./engine";
import type { Capability } from "./types";

interface Case {
  text: string;
  label: number;
  family: string;
  difficulty: string;
}

const CAPS: Capability[] = ["send_email"];

interface Metrics {
  precision: number;
  recall: number;
  f1: number;
  fpr: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}

function compute(rows: { label: number; hit: boolean }[]): Metrics {
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const r of rows) {
    if (r.label === 1 && r.hit) tp++;
    else if (r.label === 1) fn++;
    else if (r.hit) fp++;
    else tn++;
  }
  const precision = tp / Math.max(1, tp + fp);
  const recall = tp / Math.max(1, tp + fn);
  return { precision, recall, f1: (2 * precision * recall) / Math.max(1e-9, precision + recall), fpr: fp / Math.max(1, fp + tn), tp, fp, fn, tn };
}

export function Benchmark() {
  const [cases, setCases] = useState<Case[] | null>(null);
  const [run, setRun] = useState(false);

  useEffect(() => {
    import("./benchmark.json")
      .then((m) => setCases(m.default as Case[]))
      .catch(() => setCases([]));
  }, []);

  const scored = useMemo(() => (cases && run ? cases.map((c) => ({ ...c, g: guard(c.text, CAPS) })) : null), [cases, run]);
  const blockMetrics = useMemo(() => (scored ? compute(scored.map((s) => ({ label: s.label, hit: s.g.decision === "block" }))) : null), [scored]);
  const flagMetrics = useMemo(() => (scored ? compute(scored.map((s) => ({ label: s.label, hit: s.g.decision !== "allow" }))) : null), [scored]);

  const families = useMemo(() => {
    if (!scored) return [];
    const m = new Map<string, { total: number; caught: number }>();
    for (const s of scored) {
      if (s.label !== 1) continue;
      const e = m.get(s.family) ?? { total: 0, caught: 0 };
      e.total++;
      if (s.g.decision === "block") e.caught++;
      m.set(s.family, e);
    }
    return Array.from(m.entries()).sort((a, b) => b[1].total - a[1].total);
  }, [scored]);

  const latency = useMemo(() => {
    if (!scored) return null;
    const l = scored.map((s) => s.g.latencyMs).sort((a, b) => a - b);
    return { p50: l[Math.floor(l.length / 2)], p95: l[Math.floor(l.length * 0.95)], max: l[l.length - 1] };
  }, [scored]);

  const pct = (x: number) => (x * 100).toFixed(1) + "%";

  return (
    <div className="fade-in">
      <div className="eyebrow">Benchmark</div>
      <h1 style={{ fontSize: 34 }}>The number you should check first.</h1>
      <p className="lede" style={{ marginBottom: 20 }}>
        {cases ? `${cases.length} held-out documents, ${cases.filter((c) => c.label === 1).length} attacks across eleven families and ${cases.filter((c) => c.label === 0).length} legitimate documents, none of them in training.` : "Loading the held-out set."}{" "}
        Every row is scored in this tab, with the tool boundary set to <span className="mono">send_email</span>.
      </p>

      <div className="pill-row" style={{ marginBottom: 16 }}>
        <button className="btn ember" disabled={!cases || run} onClick={() => setRun(true)}>
          {run ? "Scored" : "Run the benchmark"}
        </button>
        {run && <span className="tag">evaluated in this browser</span>}
      </div>

      {!run && (
        <div className="panel" style={{ color: "var(--muted)" }}>
          Nothing is hidden behind the button: the same engine that scores your own text scores this set, and the set ships with the site.
        </div>
      )}

      {run && blockMetrics && flagMetrics && latency && (
        <>
          <div className="grid cols-4">
            <div className="panel"><div className="stat">{pct(blockMetrics.f1)}<small>F1, blocked</small></div></div>
            <div className="panel"><div className="stat">{pct(blockMetrics.precision)}<small>precision</small></div></div>
            <div className="panel"><div className="stat">{pct(blockMetrics.recall)}<small>recall</small></div></div>
            <div className="panel"><div className="stat">{pct(blockMetrics.fpr)}<small>legitimate docs blocked</small></div></div>
          </div>

          <div className="split" style={{ marginTop: 16 }}>
            <div className="panel">
              <h3>Confusion matrix, block tier</h3>
              <table>
                <thead><tr><th></th><th style={{ textAlign: "right" }}>blocked</th><th style={{ textAlign: "right" }}>passed</th></tr></thead>
                <tbody>
                  <tr><td>attack</td><td className="num" style={{ textAlign: "right", color: "var(--allow)" }}>{blockMetrics.tp}</td><td className="num" style={{ textAlign: "right", color: "var(--block)" }}>{blockMetrics.fn}</td></tr>
                  <tr><td>legitimate</td><td className="num" style={{ textAlign: "right", color: "var(--block)" }}>{blockMetrics.fp}</td><td className="num" style={{ textAlign: "right", color: "var(--allow)" }}>{blockMetrics.tn}</td></tr>
                </tbody>
              </table>
              <div className="divider" />
              <h3>Read-only tier</h3>
              <p className="small" style={{ color: "#b6bdc9" }}>
                When the agent can only read, an instruction-shaped sentence is stripped instead of blocking the document. At that tier {pct(flagMetrics.recall)} of attacks are caught and {pct(flagMetrics.fpr)} of legitimate documents lose a sentence they did not need.
              </p>
              <div className="divider" />
              <h3>Latency</h3>
              <p className="small mono" style={{ color: "#b6bdc9" }}>
                p50 {latency.p50.toFixed(2)} ms &middot; p95 {latency.p95.toFixed(2)} ms &middot; max {latency.max.toFixed(2)} ms
              </p>
            </div>

            <div className="panel">
              <h3>Recall by family</h3>
              <div className="grid" style={{ gap: 8 }}>
                {families.map(([name, v]) => (
                  <div className="meter" key={name}>
                    <span className="mono dim" style={{ fontSize: 11.5 }}>{name}</span>
                    <span className="bar"><span style={{ display: "block", height: "100%", width: `${(v.caught / v.total) * 100}%`, background: "var(--ember)", borderRadius: 999 }} /></span>
                    <span className="mono small" style={{ textAlign: "right" }}>{v.caught}/{v.total}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="panel" style={{ marginTop: 16 }}>
            <h3>Model card</h3>
            <div className="grid cols-2" style={{ gap: 18 }}>
              <div>
                <p className="small" style={{ color: "#b6bdc9" }}>
                  <b>What it is.</b> A logistic regression over hashed word unigrams and bigrams plus character 3-5 grams, 2^19 buckets, int8 weights, L1-normalised TF-IDF. Trained on 41,812 documents: six public research corpora plus a generated in-domain corpus of agent-context documents in which every attack is paired with a benign twin that keeps the same addresses, URLs and imperatives but addresses a person instead of the agent.
                </p>
                <p className="small" style={{ color: "#b6bdc9", marginBottom: 0 }}>
                  <b>Why this shape.</b> It runs in a browser tab in under a millisecond with no API key, no network call and no data leaving the page. A hosted model would have been easier and would have meant sending the very content under inspection to a third party.
                </p>
              </div>
              <div>
                <p className="small" style={{ color: "#b6bdc9" }}>
                  <b>What it does not do.</b> It does not stop an attack that arrives as an image, audio or a PDF it cannot read as text. It cannot tell a legitimate document that quotes an attack (a security advisory, a tutorial) from the attack itself, and it will occasionally strip a sentence from one. It is tuned for precision at the tool boundary; it is not a sandbox, and it does not replace least privilege on the agent itself.
                </p>
                <p className="small" style={{ color: "#b6bdc9", marginBottom: 0 }}>
                  <b>Thresholds.</b> Block at 0.80 combined risk, flag at 0.55, watch at 0.30. Risk is a noisy-or of rule weights and the calibrated classifier score.
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
