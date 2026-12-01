import { useEffect, useState } from "react";

const KUNCI_TEMA = "tema_listrik";

function temaAwal() {
  try {
    const tersimpan = localStorage.getItem(KUNCI_TEMA);
    if (tersimpan) return tersimpan === "gelap";
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

export default function TombolTema({ className = "" }) {
  const [gelap, setGelap] = useState(temaAwal);

  useEffect(() => {
    document.documentElement.dataset.theme = gelap ? "gelap" : "terang";
    try {
      localStorage.setItem(KUNCI_TEMA, gelap ? "gelap" : "terang");
    } catch {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = gelap ? "#030712" : "#edf2f8";
  }, [gelap]);

  return (
    <button
      type="button"
      className={`tombol-tema${className ? ` ${className}` : ""}`}
      aria-label={gelap ? "Gunakan tema terang" : "Gunakan tema gelap"}
      aria-pressed={gelap}
      title={gelap ? "Tema terang" : "Tema gelap"}
      onClick={() => setGelap((nilai) => !nilai)}
    >
      {gelap ? (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5a8.6 8.6 0 1 0 10.7 10.7Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      )}
    </button>
  );
}
