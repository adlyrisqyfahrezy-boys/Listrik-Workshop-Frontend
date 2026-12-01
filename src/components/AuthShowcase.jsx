// Panel kiri pada halaman masuk & daftar: pratinjau konsol telemetri VOLTGRID.
export default function AuthShowcase({ badge = "VOLTGRID OS · PZEM-004T" }) {
  return (
    <section className="auth-showcase" aria-hidden="true">
      <div className="auth-badge">
        <i />
        <span>{badge}</span>
      </div>

      <h2 className="auth-headline">
        Telemetry energi <span>presisi &amp; real-time</span> untuk workshop modern.
      </h2>

      <p className="auth-subcopy">
        Pantau gelombang arus, tegangan, dan daya secara mulus di osiloskop live, rekam profil beban tiap alat, serta kelola kapasitas grid antar ruangan.
      </p>

      <div className="auth-telemetry-preview">
        <div className="auth-preview-top">
          <span>Dual-Channel Oscilloscope · 60fps</span>
          <span>220.4 V · 50.0 Hz</span>
        </div>

        <svg
          className="auth-preview-wave"
          viewBox="0 0 420 76"
          fill="none"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="authWaveFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="authWaveStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="55%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#a78bfa" />
            </linearGradient>
          </defs>
          <path
            d="M0 54 C 35 46, 52 20, 86 26 C 120 32, 136 14, 172 20 C 206 26, 224 46, 260 32 C 296 18, 316 10, 350 18 C 380 25, 398 15, 420 12 L 420 76 L 0 76 Z"
            fill="url(#authWaveFill)"
          />
          <path
            d="M0 54 C 35 46, 52 20, 86 26 C 120 32, 136 14, 172 20 C 206 26, 224 46, 260 32 C 296 18, 316 10, 350 18 C 380 25, 398 15, 420 12"
            stroke="url(#authWaveStroke)"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M0 60 C 42 54, 62 38, 96 42 C 130 46, 152 30, 188 34 C 224 38, 240 54, 276 44 C 312 34, 336 28, 370 32 C 394 35, 408 30, 420 28"
            stroke="#10b981"
            strokeOpacity="0.65"
            strokeWidth="1.6"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
          <circle cx="416" cy="12" r="4" fill="#22d3ee" />
        </svg>

        <div className="auth-preview-metrics">
          <div>
            <span>Arus Live</span>
            <strong style={{ color: "var(--green)" }}>6.42 A</strong>
          </div>
          <div>
            <span>Daya Aktif</span>
            <strong style={{ color: "var(--cyan)" }}>1.412 W</strong>
          </div>
          <div>
            <span>Power Factor</span>
            <strong>0.98 PF</strong>
          </div>
        </div>
      </div>

      <div className="auth-features">
        <div className="auth-feature-item">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 12h3l2.5-6 4 12 3-8 2.5 2H22" />
          </svg>
          <span>Gelombang Spline 60fps</span>
        </div>
        <div className="auth-feature-item">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
          <span>Rekam Arus &amp; Tegangan</span>
        </div>
        <div className="auth-feature-item">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="m12 3 9 5-9 5-9-5 9-5Z" />
            <path d="m3 12 9 5 9-5" />
            <path d="m3 16 9 5 9-5" />
          </svg>
          <span>Grid Lokasi &amp; Ruangan</span>
        </div>
        <div className="auth-feature-item">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
          </svg>
          <span>Kontrol Relay &amp; Ekspor CSV</span>
        </div>
      </div>
    </section>
  );
}
