import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import GrafikDaya from "./GrafikDaya.jsx";
import { konfirmasi } from "../lib/notifikasi.js";
import {
  DURASI_REKAM,
  MAKS_GRAFIK,
  ambilSampel,
  ambilTarif,
  angkaTeks,
  buatRekam,
  eksporCsv,
  hitungMundur,
  muatRekam,
  simpanRekam,
  simpanTarif,
  tanggalTeks,
  teksRentang,
  titikGrafik,
} from "../lib/rekam.js";

const SESIAWAL = {
  tahap: "idle",
  nama: "",
  idPerangkat: "",
  mulai: 0,
  sampel: [],
  riwayat: [],
  durasiMs: DURASI_REKAM,
  detik: DURASI_REKAM / 1000,
  progres: 0,
};

function rekamDariAwal(sesi, data) {
  const daya = Number(data?.power) || 0;
  const adaDaya = daya > 0;
  return {
    ...sesi,
    tahap: "merekam",
    mulai: Date.now(),
    sampel: adaDaya ? [ambilSampel(data)] : [],
    riwayat: adaDaya ? [daya] : [],
    detik: Math.round(sesi.durasiMs / 1000),
    progres: 0,
  };
}

export default function DasborIoT({
  iot,
  tab,
  onGantiTab,
  daftarPerangkat,
  onSimpan,
  onJumlahRekam,
}) {
  const [sesi, setSesi] = useState(SESIAWAL);
  const [rekaman, setRekaman] = useState(muatRekam);
  const [cari, setCari] = useState("");
  const [tarif, setTarif] = useState(ambilTarif);
  const [alert, setAlert] = useState(null);
  const [selesaiInfo, setSelesaiInfo] = useState(null);
  const [modal, setModal] = useState(null);
  const [formNama, setFormNama] = useState("");
  const [formMenit, setFormMenit] = useState("5");
  const [formPerangkat, setFormPerangkat] = useState("");
  const [detailId, setDetailId] = useState(null);
  const [editId, setEditId] = useState(null);
  const [editNama, setEditNama] = useState("");
  const sesiRef = useRef(sesi);
  const rekamanRef = useRef(rekaman);
  const selesaiRef = useRef(null);

  sesiRef.current = sesi;
  rekamanRef.current = rekaman;

  const selesaiRekam = async (lebihAwal) => {
    const berjalan = sesiRef.current;
    if (berjalan.tahap !== "merekam") return;
    if (!berjalan.sampel.length) {
      setSesi(SESIAWAL);
      return;
    }
    const rekamBaru = buatRekam(berjalan.sampel, {
      nama: berjalan.nama,
      durasiDetik: lebihAwal
        ? Math.max(1, Math.round((Date.now() - berjalan.mulai) / 1000))
        : Math.round(berjalan.durasiMs / 1000),
    });
    const baru = [rekamBaru, ...rekamanRef.current];
    simpanRekam(baru);
    setRekaman(baru);
    setSelesaiInfo(rekamBaru);
    setSesi(SESIAWAL);
    if (berjalan.idPerangkat && onSimpan) {
      try {
        await onSimpan(berjalan.idPerangkat, rekamBaru);
      } catch {
        setAlert({ pesan: "Hasil ukur tersimpan, tetapi gagal memperbarui data perangkat.", jenis: "warning" });
      }
    }
  };
  selesaiRef.current = selesaiRekam;

  useEffect(() => {
    const data = iot.dataTerakhir;
    if (!data) return;
    setSesi((s) => {
      if (s.tahap !== "merekam") return s;
      const daya = Number(data.power) || 0;
      if (daya <= 0) return s;
      return {
        ...s,
        sampel: [...s.sampel, ambilSampel(data)],
        riwayat: [...s.riwayat, daya].slice(-MAKS_GRAFIK),
      };
    });
  }, [iot.dataTerakhir]);

  useEffect(() => {
    if (sesi.tahap !== "merekam") return;
    const pengatur = setInterval(() => {
      const berjalan = sesiRef.current;
      if (berjalan.tahap !== "merekam") return;
      const berlalu = Date.now() - berjalan.mulai;
      if (berlalu >= berjalan.durasiMs) {
        selesaiRef.current?.(false);
        return;
      }
      setSesi((s) => {
        if (s.tahap !== "merekam") return s;
        const lewat = Date.now() - s.mulai;
        return {
          ...s,
          detik: Math.max(0, Math.ceil((s.durasiMs - lewat) / 1000)),
          progres: Math.min(100, (lewat / s.durasiMs) * 100),
        };
      });
    }, 200);
    return () => clearInterval(pengatur);
  }, [sesi.tahap, sesi.mulai, sesi.durasiMs]);

  useEffect(() => {
    if (!alert) return;
    const pengatur = setTimeout(() => setAlert(null), 5000);
    return () => clearTimeout(pengatur);
  }, [alert]);

  useEffect(() => {
    if (!selesaiInfo) return;
    const pengatur = setTimeout(() => setSelesaiInfo(null), 5000);
    return () => clearTimeout(pengatur);
  }, [selesaiInfo]);

  useEffect(() => {
    onJumlahRekam?.(rekaman.length);
  }, [rekaman.length, onJumlahRekam]);

  const daftarTampil = useMemo(
    () =>
      rekaman.filter((r) =>
        String(r.deviceName).toLowerCase().includes(cari.trim().toLowerCase()),
      ),
    [rekaman, cari],
  );
  const detail = rekaman.find((r) => r.id === detailId) ?? null;
  const dataTampil = sesi.tahap === "merekam" ? iot.dataTerakhir : null;
  const batasGrafik = titikGrafik(sesi.riwayat, 160);
  const dayaSampel = sesi.sampel.map((s) => s.power);
  const rentangSementara = dayaSampel.length
    ? teksRentang(Math.min(...dayaSampel), Math.max(...dayaSampel))
    : "-- W";

  const bukaMulai = () => {
    if (sesi.tahap !== "idle") return;
    setFormNama("");
    setFormMenit("5");
    setFormPerangkat("");
    setModal("mulai");
  };

  const mulaiRekam = (e) => {
    e.preventDefault();
    const nama = formNama.trim();
    if (!nama) return;
    if (!iot.terhubung) {
      setModal(null);
      setAlert({ pesan: "Hubungkan MQTT terlebih dahulu.", jenis: "warning" });
      return;
    }
    const menit = Math.max(1, Math.min(60, Number(formMenit) || 5));
    const durasiMs = menit * 60_000;
    setSesi(
      rekamDariAwal(
        {
          ...SESIAWAL,
          nama,
          idPerangkat: formPerangkat,
          durasiMs,
          detik: menit * 60,
        },
        iot.dataTerakhir,
      ),
    );
    setAlert(null);
    setSelesaiInfo(null);
    setModal(null);
  };

  const resetEnergi = async () => {
    if (!iot.terhubung) return;
    const ya = await konfirmasi({
      judul: "Reset counter kWh pada PZEM menjadi 0?",
      labelYa: "Ya, reset",
    });
    if (ya) iot.kirimPerintah("RESET_ENERGY");
  };

  const ubahTarif = (nilai) => {
    setTarif(nilai);
    simpanTarif(nilai);
  };

  const simpanEdit = (e) => {
    e.preventDefault();
    const nama = editNama.trim();
    if (!nama) return;
    const baru = rekamanRef.current.map((r) =>
      r.id === editId ? { ...r, deviceName: nama } : r,
    );
    simpanRekam(baru);
    setRekaman(baru);
    setModal(null);
  };

  const hapusRekam = async () => {
    const ya = await konfirmasi({
      judul: `Hapus record "${detail?.deviceName ?? ""}"?`,
      labelYa: "Ya, hapus",
    });
    if (!ya) return;
    const baru = rekamanRef.current.filter((r) => r.id !== detailId);
    simpanRekam(baru);
    setRekaman(baru);
    setModal(null);
  };

  return (
    <>
      <div className="mon-section">
        {alert && (
          <div className={`mon-alert ${alert.jenis}`} onClick={() => setAlert(null)}>
            <span>{alert.pesan}</span>
            <button type="button" aria-label="Tutup" onClick={(e) => { e.stopPropagation(); setAlert(null); }}>
              ×
            </button>
          </div>
        )}

        {tab === "beranda" ? (
          <>
            {selesaiInfo && (
              <div className="mon-selesai" onClick={() => setSelesaiInfo(null)}>
                <div>
                  <p className="mon-selesai-judul">Tersimpan ke Record</p>
                  <p className="mon-selesai-isian">
                    {selesaiInfo.deviceName} · {teksRentang(selesaiInfo.minPower, selesaiInfo.maxPower)}
                  </p>
                </div>
                <div className="mon-selesai-aksi">
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setSelesaiInfo(null); onGantiTab("record"); }}
                  >
                    Lihat Record
                  </button>
                  <button
                    type="button"
                    aria-label="Tutup"
                    onClick={(e) => { e.stopPropagation(); setSelesaiInfo(null); }}
                  >
                    ×
                  </button>
                </div>
              </div>
            )}

            <div className="mon-bento">
              <div className="mon-kiri">
                {sesi.tahap === "idle" && (
                  <div className="mon-kartu">
                    <div>
                      <h2 className="mon-judul-besar">Rekam daya {Math.max(1, Math.min(60, Number(formMenit) || 5))} menit</h2>
                      <p className="mon-petunjuk">Hasil ukur tampil selama rekaman berjalan.</p>
                      <ol className="mon-langkah">
                        <li><span className="mon-nomor">1</span>Tulis nama alat</li>
                        <li><span className="mon-nomor">2</span>Colokkan alat ke outlet</li>
                        <li><span className="mon-nomor">3</span>Tunggu {Math.max(1, Math.min(60, Number(formMenit) || 5))} menit, hasil masuk ke Record</li>
                      </ol>
                    </div>
                    <div className="mon-idle-aksi">
                      <button type="button" className="mon-cta" onClick={bukaMulai}>
                        <span aria-hidden="true">＋</span> Mulai Rekam Daya
                      </button>
                      <div className="mon-idle-bawah">
                        <span>{iot.statusAlat ? `Alat: ${iot.statusAlat}` : "Alat: --"}</span>
                        <button type="button" className="mon-tautan" disabled={!iot.terhubung} onClick={resetEnergi}>
                          ↻ Reset kWh
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {sesi.tahap === "merekam" && (
                  <div className="mon-kartu mon-recording">
                    <div className="mon-rec-atas">
                      <div>
                        <span className="mon-badge-hijau">
                          <i /> Sedang Merekam
                        </span>
                        <h2 className="mon-judul-sedang">{sesi.nama}</h2>
                      </div>
                      <span className="mon-hitung">{hitungMundur(sesi.detik * 1000)}</span>
                    </div>
                    <div className="mon-rec-tengah">
                      <div className="mon-progres"><div style={{ width: `${sesi.progres}%` }} /></div>
                      <div className="mon-range">
                        <div className="mon-range-atas">
                          <span>Range Watt Sementara</span>
                          <span>{sesi.sampel.length} sampel</span>
                        </div>
                        <p>{rentangSementara}</p>
                      </div>
                    </div>
                    <div className="mon-rec-bawah">
                      {sesi.sampel.length > 0 && (
                        <button type="button" className="mon-tombol-hitam" onClick={() => selesaiRekam(true)}>
                          ✓ Simpan
                        </button>
                      )}
                      <button type="button" className="mon-tombol-batal" onClick={() => setSesi(SESIAWAL)}>
                        × Batal
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="mon-kanan">
                <div className="mon-meter">
                  <div className="mon-meter-atas">
                    <div>
                      <p className="mon-meter-label">Daya sekarang</p>
                      <p className="mon-daya">
                        <span>{angkaTeks(dataTampil?.power)}</span>
                        <small>W</small>
                      </p>
                    </div>
                    <div className="mon-minmax">
                      <span>Min <strong>{angkaTeks(batasGrafik.min)}</strong> W</span>
                      <span>Max <strong>{angkaTeks(batasGrafik.maks)}</strong> W</span>
                    </div>
                  </div>
                  <GrafikDaya nilai={sesi.riwayat.filter((n) => Number(n) > 0)} tinggi={160} />
                </div>

                <div className="mon-parameter">
                  <div>
                    <span>Tegangan</span>
                    <p><strong>{angkaTeks(dataTampil?.voltage)}</strong> <small>V</small></p>
                  </div>
                  <div>
                    <span>Arus</span>
                    <p><strong>{angkaTeks(dataTampil?.current, 2)}</strong> <small>A</small></p>
                  </div>
                  <div>
                    <span>Energi</span>
                    <p><strong>{angkaTeks(dataTampil?.energy, 3)}</strong> <small>kWh</small></p>
                  </div>
                  <div>
                    <span>Frekuensi</span>
                    <p><strong>{angkaTeks(dataTampil?.frequency)}</strong> <small>Hz</small></p>
                  </div>
                  <div className="mon-parameter-lebar">
                    <span>Power factor</span>
                    <p><strong>{angkaTeks(dataTampil?.pf, 2)}</strong></p>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="mon-record-head">
              <h2>Daftar alat</h2>
              <div className="mon-record-aksi">
                <input
                  className="mon-input-cari"
                  type="text"
                  placeholder="Cari alat..."
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  aria-label="Cari alat"
                />
                <button
                  type="button"
                  className="mon-tombol-pinggir"
                  disabled={!rekaman.length}
                  onClick={() => eksporCsv(rekaman)}
                >
                  ↓ Export CSV
                </button>
              </div>
            </div>
            <div className="mon-record-list">
              {!daftarTampil.length ? (
                <p className="mon-kosong">
                  {rekaman.length === 0 ? "Belum ada data rekaman." : "Alat tidak ditemukan."}
                </p>
              ) : (
                daftarTampil.map((rec) => (
                  <div className="mon-record-baris" key={rec.id}>
                    <div className="mon-record-info">
                      <p className="mon-record-nama">{rec.deviceName}</p>
                      <p className="mon-record-tanggal">{tanggalTeks(rec.recordedAt)}</p>
                    </div>
                    <span className="mon-watt">{teksRentang(rec.minPower, rec.maxPower)}</span>
                    <div className="mon-record-buttons">
                      <button
                        type="button"
                        className="mon-tombol-pinggir"
                        onClick={() => { setDetailId(rec.id); setModal("detail"); }}
                      >
                        Detail
                      </button>
                      <button
                        type="button"
                        className="mon-tombol-pinggir"
                        onClick={() => { setEditId(rec.id); setEditNama(rec.deviceName); setModal("edit"); }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="mon-tombol-pinggir bahaya"
                        onClick={async () => {
                          const ya = await konfirmasi({ judul: `Hapus record "${rec.deviceName}"?`, labelYa: "Ya, hapus" });
                          if (!ya) return;
                          const baru = rekamanRef.current.filter((item) => item.id !== rec.id);
                          simpanRekam(baru);
                          setRekaman(baru);
                        }}
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>

      {modal === "mulai" &&
        createPortal(
          <div className="mon-modal-latar" onMouseDown={(e) => e.target === e.currentTarget && setModal(null)}>
            <div className="mon-modal-kartu" role="dialog" aria-modal="true" aria-label="Rekam Daya Alat">
              <div className="mon-modal-header">
                <h2>Rekam Daya Alat</h2>
                <button type="button" className="mon-tutup" onClick={() => setModal(null)}>×</button>
              </div>
              <form className="mon-modal-isi" onSubmit={mulaiRekam}>
                <label>
                  <span className="mon-label">Nama Alat</span>
                  <input
                    className="mon-input-lebar"
                    required
                    maxLength="60"
                    placeholder="Contoh: Kipas Angin"
                    value={formNama}
                    onChange={(e) => setFormNama(e.target.value)}
                  />
                </label>
                <label>
                  <span className="mon-label">Perangkat tersimpan (opsional)</span>
                  <select
                    className="mon-input-lebar"
                    value={formPerangkat}
                    onChange={(e) => {
                      setFormPerangkat(e.target.value);
                      const pilihan = daftarPerangkat.find((p) => String(p.id) === e.target.value);
                      if (pilihan) setFormNama(pilihan.nama);
                    }}
                  >
                    <option value="">Pilih untuk menyimpan hasil ke data perangkat</option>
                    {daftarPerangkat.map((p) => (
                      <option key={p.id} value={p.id}>{p.nama}{p.ruang ? ` · ${p.ruang}` : ""}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="mon-label">Durasi Deteksi / Rekam (Menit)</span>
                  <input
                    className="mon-input-lebar"
                    type="number"
                    step="1"
                    min="1"
                    max="60"
                    value={formMenit}
                    onChange={(e) => setFormMenit(e.target.value)}
                  />
                  <span className="mon-ket">Rekam akan berjalan selama angka ini setelah alat terdeteksi.</span>
                </label>
                <button type="submit" className="mon-tombol-hitam">Siapkan Rekaman</button>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {modal === "detail" && detail &&
        createPortal(
          <div className="mon-modal-latar" onMouseDown={(e) => e.target === e.currentTarget && setModal(null)}>
            <div className="mon-modal-kartu mon-modal-lebar" role="dialog" aria-modal="true" aria-label="Detail record">
              <div className="mon-modal-header">
                <div>
                  <h2>{detail.deviceName}</h2>
                  <p className="mon-ket">{new Date(detail.recordedAt).toLocaleString("id-ID")}</p>
                </div>
                <button type="button" className="mon-tutup" onClick={() => setModal(null)}>×</button>
              </div>
              <div className="mon-modal-isi">
                <div className="mon-detail-grid">
                  <div className="mon-detail-watt">
                    <div>
                      <p className="mon-label">Range Daya (Min – Max)</p>
                      <p className="mon-nilai-volt">{teksRentang(detail.minPower, detail.maxPower)}</p>
                    </div>
                    <div>
                      <p className="mon-label">Rata-rata Daya</p>
                      <p className="mon-nilai-volt">{angkaTeks(detail.avgPower)} W</p>
                    </div>
                  </div>
                  <div className="mon-detail-grafik">
                    <div className="mon-detail-grafik-atas">
                      <span>Grafik Daya (Watt)</span>
                      <span>{detail.durationSec} detik ({detail.sampleCount} sampel)</span>
                    </div>
                    <GrafikDaya
                      nilai={detail.powerSeries ?? []}
                      tinggi={120}
                      terang
                      teksKosong="Grafik belum tersedia untuk record ini"
                    />
                  </div>
                  <div className="mon-detail-parameter">
                    <div>
                      <p className="mon-label">Arus (Min – Max)</p>
                      <p>{angkaTeks(detail.minCurrent, 2)} – {angkaTeks(detail.maxCurrent, 2)} A</p>
                    </div>
                    <div>
                      <p className="mon-label">Tegangan</p>
                      <p>{angkaTeks(detail.avgVoltage)} V</p>
                    </div>
                    <div>
                      <p className="mon-label">Power Factor</p>
                      <p>{angkaTeks(detail.avgPf, 2)}</p>
                    </div>
                  </div>
                  <div className="mon-detail-biaya">
                    <span>
                      Est. Biaya (Rp{" "}
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={tarif}
                        onChange={(e) => ubahTarif(e.target.value)}
                        aria-label="Tarif per kWh"
                      />
                      /kWh)
                    </span>
                    <strong>
                      Rp {Math.round(((detail.avgPower || 0) / 1000) * (Number(tarif) || 0)).toLocaleString("id-ID")}/jam
                    </strong>
                  </div>
                </div>
                <button type="button" className="mon-tombol-pinggir bahaya" onClick={hapusRekam}>
                  Hapus record ini
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {modal === "edit" &&
        createPortal(
          <div className="mon-modal-latar" onMouseDown={(e) => e.target === e.currentTarget && setModal(null)}>
            <div className="mon-modal-kartu" role="dialog" aria-modal="true" aria-label="Edit Nama Alat">
              <div className="mon-modal-header">
                <h2>Edit Nama Alat</h2>
                <button type="button" className="mon-tutup" onClick={() => setModal(null)}>×</button>
              </div>
              <form className="mon-modal-isi" onSubmit={simpanEdit}>
                <label>
                  <span className="mon-label">Nama Alat</span>
                  <input
                    className="mon-input-lebar"
                    required
                    maxLength="60"
                    value={editNama}
                    onChange={(e) => setEditNama(e.target.value)}
                  />
                </label>
                <button type="submit" className="mon-tombol-hitam">Simpan Perubahan</button>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
