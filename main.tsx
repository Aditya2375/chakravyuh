import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { initModel } from "./lexical";

const root = createRoot(document.getElementById("root")!);

initModel()
  .then(() => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  })
  .catch((err) => {
    root.render(
      <div style={{ padding: 40, fontFamily: "monospace", color: "#ff9aab" }}>
        Could not load the classifier weights: {String(err)}
      </div>,
    );
  });
