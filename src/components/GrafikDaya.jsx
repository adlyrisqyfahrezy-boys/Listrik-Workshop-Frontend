import { useEffect, useRef, useState } from "react";
import { sebagaiAngka } from "../lib/rekam.js";

function hexRgba(hex, alpha) {
  const clean = hex.replace("#", "");
  const num = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Menggambar kurva Catmull-Rom yang halus (tidak kaku) pada Canvas 2D.
 */
function gambarKurvaHalus(ctx, pts) {
  if (pts.length < 2) return;
  ctx.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 2) {
    ctx.lineTo(pts[1].x, pts[1].y);
    return;
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
  }
}

function hitungTitik(seri, w, h, padX, padY, fase = 0, hidup = false) {
  const bersih = seri.map((n) => sebagaiAngka(n)).filter((n) => n !== null);
  if (!bersih.length) return { pts: [], min: 0, maks: 0, nilai: [] };
  const min = Math.min(...bersih);
  const maks = Math.max(...bersih);
  const span = maks - min || Math.max(1, Math.abs(maks) * 0.12);
  const minPad = min - span * 0.08;
  const maksPad = maks + span * 0.08;
  const rentang = maksPad - minPad || 1;
  const usableW = Math.max(10, w - padX * 2);
  const usableH = Math.max(10, h - padY * 2);

  // Jika baru ada 1 titik, perluas menjadi kurva lembut agar tetap mengalir
  const data = bersih.length === 1 ? [bersih[0], bersih[0]] : bersih;
  const pts = data.map((v, i) => {
    const t = i / (data.length - 1);
    const ripple = hidup
      ? Math.sin(fase * 2.4 + t * 9.5) * Math.min(2.2, usableH * 0.015)
      : 0;
    return {
      x: padX + t * usableW,
      y: padY + usableH - ((v - minPad) / rentang) * usableH + ripple,
      v,
    };
  });
  return { pts, min, maks, nilai: data };
}

export default function GrafikDaya({
  nilai = [],
  sekunder = [],
  tinggi = 220,
  warna = "#22d3ee",
  warnaSekunder = "#10b981",
  satuan = "W",
  satuanSekunder = "A",
  desimal = 1,
  desimalSekunder = 2,
  label = "Daya",
  labelSekunder = "Arus",
  live = true,
  terang = false,
  teksKosong = "Menunggu telemetri live atau mulai rekaman...",
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const hoverRef = useRef(null);
  const animRef = useRef({ utama: [], sekunder: [], fase: 0 });
  const renderFnRef = useRef(null);
  const propsRef = useRef({});
  const [hoverInfo, setHoverInfo] = useState(null);

  propsRef.current = {
    nilai,
    sekunder,
    tinggi,
    warna,
    warnaSekunder,
    satuan,
    satuanSekunder,
    desimal,
    desimalSekunder,
    label,
    labelSekunder,
    live,
    terang,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    let rafId = 0;
    let width = wrap.clientWidth || 600;
    let height = tinggi;
    let renderFn = null;

    const resize = () => {
      width = wrap.clientWidth || 600;
      height = wrap.clientHeight || tinggi;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      if (renderFn && !propsRef.current.live) renderFn();
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const smoothArray = (prev, target, faktor = 0.16) => {
      if (!target.length) return [];
      if (prev.length !== target.length) return [...target];
      return target.map((val, idx) => prev[idx] + (val - prev[idx]) * faktor);
    };

    const render = () => {
      const p = propsRef.current;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const isLight =
        p.terang || document.documentElement.dataset.theme === "terang";
      const gridColor = isLight
        ? "rgba(15, 23, 42, 0.06)"
        : "rgba(148, 163, 184, 0.08)";
      const axisColor = isLight
        ? "rgba(15, 23, 42, 0.12)"
        : "rgba(56, 189, 248, 0.16)";
      const textColor = isLight
        ? "rgba(51, 65, 85, 0.72)"
        : "rgba(148, 163, 184, 0.76)";

      const padX = 14;
      const padY = 18;
      animRef.current.fase += 0.032;
      const fase = animRef.current.fase;

      // Grid presisi osiloskop
      ctx.save();
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      const rows = 4;
      for (let i = 1; i < rows; i++) {
        const y = (height / rows) * i;
        ctx.beginPath();
        ctx.setLineDash([4, 6]);
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      const cols = 8;
      for (let j = 1; j < cols; j++) {
        const x = (width / cols) * j;
        ctx.beginPath();
        ctx.setLineDash([2, 8]);
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      ctx.restore();

      const targetUtama = p.nilai
        .map((n) => sebagaiAngka(n))
        .filter((n) => n !== null);
      const targetSek = p.sekunder
        .map((n) => sebagaiAngka(n))
        .filter((n) => n !== null);

      animRef.current.utama = smoothArray(animRef.current.utama, targetUtama, 0.18);
      animRef.current.sekunder = smoothArray(animRef.current.sekunder, targetSek, 0.18);

      const utama = animRef.current.utama;
      const sek = animRef.current.sekunder;

      // Jika belum ada sampel, gambar gelombang standby harmonik yang hidup (bukan layar mati)
      if (!utama.length) {
        if (p.live) {
          const pts = [];
          const count = 48;
          for (let i = 0; i <= count; i++) {
            const t = i / count;
            const x = padX + t * (width - padX * 2);
            const env = Math.sin(t * Math.PI);
            const y =
              height * 0.54 +
              Math.sin(t * 10 - fase * 1.35) * 9 * env +
              Math.sin(t * 21 - fase * 2.1) * 3.5 * env;
            pts.push({ x, y });
          }
          ctx.save();
          ctx.beginPath();
          gambarKurvaHalus(ctx, pts);
          ctx.strokeStyle = hexRgba(p.warna, isLight ? 0.28 : 0.24);
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
        if (p.live) rafId = requestAnimationFrame(render);
        return;
      }

      const utamaData = hitungTitik(utama, width, height, padX, padY, fase, p.live);
      const sekData = sek.length
        ? hitungTitik(sek, width, height, padX, padY, fase + 1.1, p.live)
        : null;

      // Garis batas Min & Max pada layar
      ctx.save();
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillStyle = textColor;
      ctx.fillText(`PEAK ${utamaData.maks.toFixed(p.desimal)} ${p.satuan}`, padX, 13);
      ctx.fillText(`MIN ${utamaData.min.toFixed(p.desimal)} ${p.satuan}`, padX, height - 6);
      ctx.restore();

      // Gambar gelombang sekunder (jika dual-channel)
      if (sekData && sekData.pts.length >= 2) {
        ctx.save();
        ctx.beginPath();
        gambarKurvaHalus(ctx, sekData.pts);
        ctx.strokeStyle = hexRgba(p.warnaSekunder, 0.85);
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.shadowColor = hexRgba(p.warnaSekunder, 0.55);
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.restore();
      }

      // Area gradient utama
      if (utamaData.pts.length >= 2) {
        const grad = ctx.createLinearGradient(0, padY, 0, height);
        grad.addColorStop(0, hexRgba(p.warna, isLight ? 0.28 : 0.34));
        grad.addColorStop(0.65, hexRgba(p.warna, 0.08));
        grad.addColorStop(1, hexRgba(p.warna, 0));

        ctx.save();
        ctx.beginPath();
        gambarKurvaHalus(ctx, utamaData.pts);
        const last = utamaData.pts[utamaData.pts.length - 1];
        const first = utamaData.pts[0];
        ctx.lineTo(last.x, height);
        ctx.lineTo(first.x, height);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();

        // Glow luar
        ctx.save();
        ctx.beginPath();
        gambarKurvaHalus(ctx, utamaData.pts);
        ctx.strokeStyle = hexRgba(p.warna, 0.28);
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
        ctx.restore();

        // Inti garis utama
        ctx.save();
        ctx.beginPath();
        gambarKurvaHalus(ctx, utamaData.pts);
        ctx.strokeStyle = p.warna;
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.shadowColor = hexRgba(p.warna, 0.7);
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.restore();

        // Pulse tracer di ujung kurva
        const pulse = 4 + Math.sin(fase * 2.5) * 2.5;
        ctx.save();
        ctx.beginPath();
        ctx.arc(last.x, last.y, pulse + 3, 0, Math.PI * 2);
        ctx.fillStyle = hexRgba(p.warna, 0.22);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(last.x, last.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = p.warna;
        ctx.lineWidth = 2.2;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Crosshair interaktif saat hover
      const hoverX = hoverRef.current;
      if (hoverX !== null && utamaData.pts.length >= 2) {
        const idx = Math.max(
          0,
          Math.min(
            utamaData.pts.length - 1,
            Math.round(((hoverX - padX) / Math.max(1, width - padX * 2)) * (utamaData.pts.length - 1)),
          ),
        );
        const pt = utamaData.pts[idx];
        if (pt) {
          ctx.save();
          ctx.strokeStyle = axisColor;
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(pt.x, 0);
          ctx.lineTo(pt.x, height);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
          ctx.fillStyle = p.warna;
          ctx.fill();
          ctx.restore();
        }
      }

      if (p.live) {
        rafId = requestAnimationFrame(render);
      }
    };
    renderFn = render;
    renderFnRef.current = render;

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderFnRef.current = null;
    };
  }, [tinggi, nilai, sekunder, warna, warnaSekunder, live, terang]);

  const handleMove = (e) => {
    const wrap = wrapRef.current;
    if (!wrap || !nilai.length) return;
    const rect = wrap.getBoundingClientRect();
    const x = e.clientX - rect.left;
    hoverRef.current = x;
    const bersih = nilai.map((n) => sebagaiAngka(n)).filter((n) => n !== null);
    if (!bersih.length) return;
    const idx = Math.max(
      0,
      Math.min(bersih.length - 1, Math.round((x / Math.max(1, rect.width)) * (bersih.length - 1))),
    );
    const sekBersih = sekunder.map((n) => sebagaiAngka(n)).filter((n) => n !== null);
    setHoverInfo({
      x: Math.max(60, Math.min(rect.width - 70, x)),
      utama: bersih[idx],
      sek: sekBersih[idx] ?? null,
      indeks: idx + 1,
      total: bersih.length,
    });
    if (!live) renderFnRef.current?.();
  };

  const handleLeave = () => {
    hoverRef.current = null;
    setHoverInfo(null);
    if (!live) renderFnRef.current?.();
  };

  return (
    <div
      ref={wrapRef}
      className={`osc-wrap${terang ? " terang" : ""}`}
      style={{ height: tinggi }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <canvas ref={canvasRef} aria-hidden="true" />
      {hoverInfo && (
        <div className="osc-tooltip" style={{ left: hoverInfo.x }}>
          <span className="osc-tip-idx">#{hoverInfo.indeks}/{hoverInfo.total}</span>
          <strong style={{ color: warna }}>
            {label}: {hoverInfo.utama.toFixed(desimal)} {satuan}
          </strong>
          {hoverInfo.sek !== null && (
            <strong style={{ color: warnaSekunder }}>
              {labelSekunder}: {hoverInfo.sek.toFixed(desimalSekunder)} {satuanSekunder}
            </strong>
          )}
        </div>
      )}
      {!nilai.length && (
        <div className="osc-empty">
          <span>{teksKosong}</span>
        </div>
      )}
    </div>
  );
}
