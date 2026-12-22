import { useState } from "react";
import "./styles.css";
import { Overview } from "./Overview";
import { Playground } from "./Playground";
import { AgentLab } from "./AgentLab";
import { RedTeam } from "./RedTeam";
import { Benchmark } from "./Benchmark";
import { Integrate } from "./Integrate";

const NAV = [
  { id: "overview", label: "Overview" },
  { id: "playground", label: "Playground" },
  { id: "lab", label: "Agent lab" },
  { id: "redteam", label: "Red team" },
  { id: "bench", label: "Benchmark" },
  { id: "docs", label: "Integrate" },
];

function Mark() {
  return (
    <svg className="mark" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 2.6 21 7.4v9.2L12 21.4 3 16.6V7.4L12 2.6Z" stroke="#ff7a45" strokeWidth="1.2" opacity="0.9" />
      <path d="M12 6.2 17.4 9v6L12 17.8 6.6 15V9L12 6.2Z" stroke="#ff7a45" strokeWidth="0.9" opacity="0.55" />
      <path d="M12 9.6v4.8" stroke="#ff7a45" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export default function App() {
  const [tab, setTab] = useState("overview");
  const go = (id: string) => {
    setTab(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="app">
      <div className="shell">
        <header className="topbar">
          <div className="brand">
            <Mark />
            <div>
              Chakravyuh
              <small>injection firewall for AI agents</small>
            </div>
          </div>
          <nav className="nav">
            {NAV.map((n) => (
              <button key={n.id} data-active={tab === n.id} onClick={() => go(n.id)}>
                {n.label}
              </button>
            ))}
          </nav>
        </header>

        <main>
          {tab === "overview" && <Overview go={go} />}
          {tab === "playground" && <Playground />}
          {tab === "lab" && <AgentLab />}
          {tab === "redteam" && <RedTeam />}
          {tab === "bench" && <Benchmark />}
          {tab === "docs" && <Integrate />}
        </main>

        <footer className="footer">
          <span>Chakravyuh runs entirely in this tab. No content leaves the page.</span>
          <span style={{ marginLeft: "auto" }}>MIT licence</span>
        </footer>
      </div>
    </div>
  );
}
