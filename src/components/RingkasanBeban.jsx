import { useState } from "react";
import { formatWatt, formatPersen, statusBeban } from "../lib/format.js";
import ModalUbahBatas from "./ModalUbahBatas.jsx";

// Kartu ringkasan: akumulasi daya rata-rata seluruh perangkat vs batas meteran.
export default function RingkasanBeban({
  meteran,
  totalDaya = 0,
  jumlahPerangkat = 0,
  totalUnit = 0,
  onUbahBatas,
}) {
  const min = meteran?.min_watt ?? 0;
  const maks = meteran?.maks_watt ?? 0;
  const persen = maks > 0 ? (totalDaya / maks) * 100 : 0;
  const status =
    min > 0 && totalDaya < min
      ? { kelas: "waspada", teks: "Di bawah batas minimal" }
      : statusBeban(persen);
  const sisa = maks - totalDaya;
  const rataPerangkat = jumlahPerangkat > 0 ? totalDaya / jumlahPerangkat : 0;
  const rataUnit = totalUnit > 0 ? totalDaya / totalUnit : 0;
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

        <div className="statistik statistik-empat">
          <div>
            <span className="label">Akumulasi Perangkat</span>
            <strong>{formatWatt(Math.round(totalDaya))}</strong>
            <small className="statistik-sub">{jumlahPerangkat} jenis · {totalUnit} unit</small>
          </div>
          <div>
            <span className="label">Rata-rata / Perangkat</span>
            <strong>{formatWatt(Math.round(rataPerangkat))}</strong>
            <small className="statistik-sub">{formatWatt(Math.round(rataUnit))} / unit</small>
          </div>
          <div>
            <span className="label">Batas Meteran</span>
            <strong>{meteran ? formatWatt(maks) : "-"}</strong>
            <small className="statistik-sub">{min > 0 ? `Min ${formatWatt(min)}` : "Kapasitas maks"}</small>
          </div>
          <div>
            <span className="label">{sisa >= 0 ? "Sisa Kapasitas" : "Kelebihan"}</span>
            <strong>{meteran ? formatWatt(Math.round(Math.abs(sisa))) : "-"}</strong>
            <small className="statistik-sub">{meteran ? formatPersen(persen) : "-"}</small>
          </div>
        </div>

        <div
          className="bar"
          role="progressbar"
          aria-valuenow={Math.round(persen)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Persentase akumulasi beban rata-rata terhadap batas meteran"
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
          {formatPersen(persen)} dari batas meteran · {status.teks}
        </p>
        <p className="kecil">
          Akumulasi dihitung dari total daya rata-rata seluruh perangkat aktif ({jumlahPerangkat} perangkat, {totalUnit} unit).
        </p>
      </div>

      {tampilUbah && (
        <ModalUbahBatas minAwal={min} maksAwal={maks} onSimpan={simpanUbah} onBatal={batalUbah} />
      )}
    </>
  );
}
