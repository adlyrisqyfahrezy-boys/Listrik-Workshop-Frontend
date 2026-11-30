import { useState } from "react";
import { formatWatt, formatPersen, statusBeban } from "../lib/format.js";
import ModalUbahBatas from "./ModalUbahBatas.jsx";

// Kartu ringkasan: total beban semua perangkat vs batas minimum/maksimum meteran.
export default function RingkasanBeban({
  meteran,
  totalDaya,
  totalDayaMin,
  totalDayaMaks,
  onUbahBatas,
}) {
  const min = meteran?.min_watt ?? 0;
  const maks = meteran?.maks_watt ?? 0;
  const bebanMin = totalDayaMin ?? totalDaya;
  const bebanMaks = totalDayaMaks ?? totalDaya;
  const persen = maks > 0 ? (bebanMaks / maks) * 100 : 0;
  const status =
    min > 0 && bebanMaks < min
      ? { kelas: "waspada", teks: "Di bawah batas minimal" }
      : statusBeban(persen);
  const sisa = maks - bebanMaks;
  const [tampilUbah, setTampilUbah] = useState(false);

  const ubah = () => setTampilUbah(true);
  const batalUbah = () => setTampilUbah(false);
  const simpanUbah = (batas) => {
    onUbahBatas(batas);
    setTampilUbah(false);
  };

  return (
    <>
      <div className="kartu kartu-ringkasan">
        <div className="kartu-judul">
          <div className="judul-grup">
            <span className="ikon-kartu" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 18a8 8 0 1 1 16 0" />
                <path d="m12 14 4-4" />
                <circle cx="12" cy="18" r="1.2" fill="currentColor" stroke="none" />
              </svg>
            </span>
            <h2>{meteran ? meteran.nama_meteran : "Belum ada meteran"}</h2>
          </div>
          {meteran && (
            <button className="link" onClick={ubah}>
              Ubah batas
            </button>
          )}
        </div>

        <div className="statistik">
          <div>
            <span className="label">Total daya (min–maks)</span>
            <strong>{`${formatWatt(bebanMin)} – ${formatWatt(bebanMaks)}`}</strong>
          </div>
          <div>
            <span className="label">Meteran (min–maks)</span>
            <strong>{meteran ? `${formatWatt(min)} – ${formatWatt(maks)}` : "-"}</strong>
          </div>
          <div>
            <span className="label">{sisa >= 0 ? "Sisa kapasitas" : "Kelebihan"}</span>
            <strong>{meteran ? formatWatt(Math.abs(sisa)) : "-"}</strong>
          </div>
        </div>

        <div
          className="bar"
          role="progressbar"
          aria-valuenow={Math.round(persen)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Persentase beban maksimum terhadap batas meteran"
        >
          <div className={`bar-isi ${status.kelas}`} style={{ width: `${Math.min(persen, 100)}%` }} />
          {min > 0 && maks > 0 && (
            <span
              className="bar-min"
              style={{ left: `${Math.min((min / maks) * 100, 100)}%` }}
              aria-hidden="true"
            />
          )}
        </div>
        <p className={`status ${status.kelas}`}>
          Maks {formatPersen(persen)} dari batas maksimum · {status.teks}
        </p>
        <p className="kecil">
          Total minimum/maksimum dihitung dari daya minimum/maksimum tiap perangkat (jika semua menyala bersamaan).
        </p>
      </div>

      {tampilUbah && (
        <ModalUbahBatas minAwal={min} maksAwal={maks} onSimpan={simpanUbah} onBatal={batalUbah} />
      )}
    </>
  );
}
