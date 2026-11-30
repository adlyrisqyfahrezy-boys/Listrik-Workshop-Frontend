import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gagal } from "../lib/notifikasi.js";

export default function ModalUbahBatas({ minAwal, maksAwal, onSimpan, onBatal }) {
  const [form, setForm] = useState({
    min_watt: String(minAwal ?? 0),
    maks_watt: String(maksAwal ?? ""),
  });
  const input = useRef(null);

  useEffect(() => {
    input.current?.focus();
    input.current?.select();
    const tutupEsc = (e) => {
      if (e.key === "Escape") onBatal();
    };
    document.addEventListener("keydown", tutupEsc);
    return () => document.removeEventListener("keydown", tutupEsc);
  }, [onBatal]);

  const ubah = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const kirim = (e) => {
    e.preventDefault();
    const min_watt = Number(form.min_watt);
    const maks_watt = Number(form.maks_watt);
    if (
      Number.isFinite(min_watt) &&
      Number.isFinite(maks_watt) &&
      min_watt >= 0 &&
      maks_watt > min_watt
    ) {
      onSimpan({ min_watt, maks_watt });
    } else {
      gagal("Batas daya harus angka ≥ 0 dan maksimum lebih besar dari minimum.");
    }
  };

  return createPortal(
    <div className="modal-latar" onMouseDown={(e) => e.target === e.currentTarget && onBatal()}>
      <div className="modal-kartu" role="dialog" aria-modal="true" aria-label="Ubah batas daya">
        <div className="modal-judul">
          <span className="ikon-kartu" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 18a8 8 0 1 1 16 0" />
              <path d="m12 14 4-4" />
              <circle cx="12" cy="18" r="1.2" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <h2>Ubah batas daya</h2>
        </div>
        <form onSubmit={kirim}>
          <div className="dua-kolom">
            <label>
              Minimum (W)
              <input
                ref={input}
                name="min_watt"
                type="number"
                min="0"
                step="any"
                value={form.min_watt}
                onChange={ubah}
                required
              />
            </label>
            <label>
              Maksimum (W)
              <input
                name="maks_watt"
                type="number"
                min="1"
                step="any"
                value={form.maks_watt}
                onChange={ubah}
                required
              />
            </label>
          </div>
          <div className="aksi-form">
            <button type="submit">Simpan</button>
            <button type="button" className="sekunder" onClick={onBatal}>
              Batal
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
