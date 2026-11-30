import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

class PenjagaError extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null, kunci: 0 };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            maxWidth: 480,
            margin: "80px auto",
            padding: 24,
            borderRadius: 16,
            background: "#fff",
            border: "1px solid #e4e9f1",
            color: "#172033",
            fontFamily: "inherit",
            textAlign: "center",
          }}
        >
          <h2 style={{ margin: "0 0 8px", fontSize: "1.1rem" }}>Tampilan mengalami gangguan.</h2>
          <p style={{ margin: "0 0 16px", color: "#64748b", fontSize: "0.875rem" }}>
            {this.state.error?.message || "Silakan coba lagi."}
          </p>
          <button
            type="button"
            onClick={() => this.setState((s) => ({ error: null, kunci: s.kunci + 1 }))}
            style={{ padding: "10px 16px", borderRadius: 10, border: "none", background: "#2563eb", color: "#fff" }}
          >
            Coba lagi
          </button>
        </div>
      );
    }
    return <React.Fragment key={this.state.kunci}>{this.props.children}</React.Fragment>;
  }
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <PenjagaError>
      <App />
    </PenjagaError>
  </React.StrictMode>,
);
