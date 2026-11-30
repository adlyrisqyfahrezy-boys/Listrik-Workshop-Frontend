import { titikGrafik } from "../lib/rekam.js";

export default function GrafikDaya({
  nilai = [],
  tinggi = 160,
  terang = false,
  teksKosong = "Grafik aktif saat rekaman dimulai",
}) {
  const { garis, area } = titikGrafik(nilai, tinggi);
  const garisBatas = [1, 2, 3].map((bagian) => (tinggi / 4) * bagian);

  return (
    <div className={`mon-grafik${terang ? " terang" : ""}`}>
      <svg viewBox={`0 0 600 ${tinggi}`} preserveAspectRatio="none" aria-hidden="true">
        {garisBatas.map((y) => (
          <line
            key={y}
            x1="0"
            y1={y}
            x2="600"
            y2={y}
            stroke={terang ? "#d8e0ea" : "#ffffff"}
            strokeOpacity={terang ? "1" : "0.12"}
            strokeDasharray={terang ? "4 4" : undefined}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <polygon
          points={area}
          fill={terang ? "rgba(255, 184, 28, 0.18)" : "rgba(255, 184, 28, 0.14)"}
        />
        <polyline
          points={garis}
          fill="none"
          stroke={terang ? "#d98e00" : "#ffb81c"}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {!nilai.length && (
        <div className="mon-grafik-kosong">
          <span>{teksKosong}</span>
        </div>
      )}
    </div>
  );
}
