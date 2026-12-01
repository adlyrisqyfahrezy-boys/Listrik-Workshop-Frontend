import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import GrafikDaya from "./GrafikDaya.jsx";
import { konfirmasi } from "../lib/notifikasi.js";
import {
  DURASI_REKAM,
  MAKS_GRAFIK,
  akumulasiPerangkat,
  akumulasiPilihan,
  ambilSampel,
  ambilTarif,
  angkaTeks,
  arusRataRekam,
  buatRekam,
  eksporCsv,
  hitungMundur,
  jalurKurvaHalus,
  muatRekam,
  sebagaiAngka,
  simpanRekam,
  simpanTarif,
  tanggalTeks,
  teksRentang,
} from "../lib/rekam.js";

const SESIAWAL = {
  tahap: "idle",
  nama: "",
  idPerangkat: "",
  mulai: 0,
  sampel: [],
  durasiMs: DURASI_REKAM,
  detik: DURASI_REKAM / 1000,
  progres: 0,
};

function adaBeban(data) {
  if (!data) return false;
  return (Number(data.power) || 0) > 0 || (Number(data.current) || 0) > 0;
}

function rekamDariAwal(sesi, data) {
  const aktif = adaBeban(data);
  return {
    ...sesi,
    tahap: "merekam",
    mulai: Date.now(),
    sampel: aktif ? [ambilSampel(data)] : [],
    detik: Math.round(sesi.durasiMs / 1000),
    progres: 0,
  };
}

function RadialGauge({
  label,
  nilai,
  desimal = 1,
  satuan,
  maks,
  min = 0,
  warna = "#22d3ee",
  sub = "",
}) {
  const angka = sebagaiAngka(nilai);
  const rasio =
    angka === null ? 0 : Math.max(0, Math.min(1, (angka - min) / Math.max(0.01, maks - min)));
  const r = 44;
  const keliling = 2 * Math.PI * r;
  const busur = keliling * 0.75; // 270 deg arc
  const isi = busur * rasio;

  return (
    <div className="hud-gauge" style={{ "--gauge-color": warna }}>
      <div className="hud-gauge-ring">
        <svg viewBox="0 0 110 110" aria-hidden="true">
          <circle
            cx="55"
            cy="55"
            r={r}
            fill="none"
            className="hud-gauge-track"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={`${busur} ${keliling}`}
            transform="rotate(135 55 55)"
          />
          <circle
            cx="55"
            cy="55"
            r={r}
            fill="none"
            className="hud-gauge-fill"
            stroke={warna}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={`${isi} ${keliling}`}
            transform="rotate(135 55 55)"
          />
        </svg>
        <div className="hud-gauge-center">
          <strong>{angkaTeks(nilai, desimal)}</strong>
          <span>{satuan}</span>
        </div>
      </div>
      <div className="hud-gauge-meta">
        <span className="hud-gauge-label">{label}</span>
        {sub && <small className="hud-gauge-sub">{sub}</small>}
      </div>
    </div>
  );
}

function SparklineHalus({ series = [] }) {
  const { garis, area } = useMemo(() => jalurKurvaHalus(series, 160, 42, 5), [series]);
  if (!garis) {
    return <span className="log-spark-empty">No waveform</span>;
  }
  return (
    <svg className="log-spark" viewBox="0 0 160 42" preserveAspectRatio="none" aria-hidden="true">
      <path d={area} className="log-spark-area" />
      <path d={garis} className="log-spark-line" fill="none" />
    </svg>
  );
}

export default function DasborIoT({
  iot,
  tab,
  onGantiTab,
  daftarPerangkat,
  onSimpan,
  onJumlahRekam,
  onStatusRekam,
  totalDayaInventaris = 0,
  meteranAktif = null,
}) {
  const [sesi, setSesi] = useState(SESIAWAL);
  const [liveBuffer, setLiveBuffer] = useState([]);
  const [kanal, setKanal] = useState("dual"); // "dual" | "power" | "current" | "voltage"
  const [kanalDetail, setKanalDetail] = useState("power");
  const [rekaman, setRekaman] = useState(muatRekam);
  const [modeArsip, setModeArsip] = useState("akumulasi"); // "akumulasi" | "sesi"
  const [dipilihIds, setDipilihIds] = useState([]);
  const [syncMap, setSyncMap] = useState({});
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
      setAlert({
        pesan: "Rekaman berakhir tanpa sampel arus/daya terdeteksi.",
        jenis: "warning",
      });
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
        setAlert({
          pesan: "Hasil ukur tersimpan, tetapi gagal memperbarui data perangkat.",
          jenis: "warning",
        });
      }
    }
  };
  selesaiRef.current = selesaiRekam;

  useEffect(() => {
    const data = iot.dataTerakhir;
    if (!data) return;
    const sampel = ambilSampel(data);
    setLiveBuffer((prev) => [...prev, sampel].slice(-MAKS_GRAFIK));
    setSesi((s) => {
      if (s.tahap !== "merekam") return s;
      if (!adaBeban(data)) return s;
      return {
        ...s,
        sampel: [...s.sampel, sampel],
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
    onStatusRekam?.(
      sesi.tahap === "merekam"
        ? { aktif: true, nama: sesi.nama, detik: sesi.detik, progres: sesi.progres }
        : { aktif: false },
    );
  }, [sesi.tahap, sesi.nama, sesi.detik, sesi.progres, onStatusRekam]);

  useEffect(() => {
    if (!alert) return;
    const pengatur = setTimeout(() => setAlert(null), 5000);
    return () => clearTimeout(pengatur);
  }, [alert]);

  useEffect(() => {
    if (!selesaiInfo) return;
    const pengatur = setTimeout(() => setSelesaiInfo(null), 6000);
    return () => clearTimeout(pengatur);
  }, [selesaiInfo]);

  useEffect(() => {
    onJumlahRekam?.(rekaman.length);
  }, [rekaman.length, onJumlahRekam]);

  // Statistik realtime selama rekaman berjalan
  const statistikSesi = useMemo(() => {
    const arr = sesi.sampel;
    if (!arr.length) return null;
    const daya = arr.map((s) => s.power);
    const arus = arr.map((s) => s.current);
    const teg = arr.map((s) => s.voltage);
    const pf = arr.map((s) => s.pf);
    const rata = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const avgPower = rata(daya);
    return {
      minPower: Math.min(...daya),
      maxPower: Math.max(...daya),
      avgPower,
      minCurrent: Math.min(...arus),
      maxCurrent: Math.max(...arus),
      avgCurrent: rata(arus),
      minVoltage: Math.min(...teg),
      maxVoltage: Math.max(...teg),
      avgVoltage: rata(teg),
      avgPf: rata(pf),
      biayaJam: Math.round((avgPower / 1000) * (Number(tarif) || 0)),
    };
  }, [sesi.sampel, tarif]);

  const daftarTampil = useMemo(
    () =>
      rekaman.filter((r) =>
        String(r.deviceName).toLowerCase().includes(cari.trim().toLowerCase()),
      ),
    [rekaman, cari],
  );

  const daftarAkumulasi = useMemo(
    () => akumulasiPerangkat(daftarTampil),
    [daftarTampil],
  );

  const ringkasanArsip = useMemo(() => {
    const semua = akumulasiPerangkat(rekaman);
    if (!semua.length) {
      return { totalSesi: 0, totalPerangkat: 0, akumulasiDaya: 0, rataDaya: 0, rataArus: 0 };
    }
    const akumulasiDaya = semua.reduce((acc, d) => acc + d.avgPower, 0);
    const rataDaya = akumulasiDaya / semua.length;
    const rataArus = semua.reduce((acc, d) => acc + d.avgCurrent, 0) / semua.length;
    return {
      totalSesi: rekaman.length,
      totalPerangkat: semua.length,
      akumulasiDaya,
      rataDaya,
      rataArus,
    };
  }, [rekaman]);

  const daftarAktifArsip = modeArsip === "akumulasi" ? daftarAkumulasi : daftarTampil;

  const ringkasanDipilih = useMemo(() => {
    const setId = new Set(dipilihIds);
    const dipilih = daftarAktifArsip.filter((item) => setId.has(item.id));
    return akumulasiPilihan(dipilih);
  }, [daftarAktifArsip, dipilihIds]);

  const togglePilih = (id) => {
    setDipilihIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const gantiModeArsip = (mode) => {
    setModeArsip(mode);
    setDipilihIds([]);
  };

  const detail = rekaman.find((r) => r.id === detailId) ?? null;

  // Sumber seri untuk osiloskop utama (saat rekam gunakan sampel sesi; saat idle gunakan liveBuffer)
  const seriAktif = useMemo(
    () => (sesi.tahap === "merekam" ? sesi.sampel.slice(-MAKS_GRAFIK) : liveBuffer),
    [sesi.tahap, sesi.sampel, liveBuffer],
  );

  const oscConfig = useMemo(() => {
    const pSeries = seriAktif.map((s) => s.power);
    const cSeries = seriAktif.map((s) => s.current);
    const vSeries = seriAktif.map((s) => s.voltage);
    if (kanal === "current") {
      return {
        nilai: cSeries,
        sekunder: [],
        warna: "#10b981",
        satuan: "A",
        desimal: 2,
        label: "Arus",
      };
    }
    if (kanal === "voltage") {
      return {
        nilai: vSeries,
        sekunder: [],
        warna: "#a78bfa",
        satuan: "V",
        desimal: 1,
        label: "Tegangan",
      };
    }
    if (kanal === "power") {
      return {
        nilai: pSeries,
        sekunder: [],
        warna: "#22d3ee",
        satuan: "W",
        desimal: 1,
        label: "Daya",
      };
    }
    return {
      nilai: pSeries,
      sekunder: cSeries,
      warna: "#22d3ee",
      warnaSekunder: "#10b981",
      satuan: "W",
      satuanSekunder: "A",
      desimal: 1,
      desimalSekunder: 2,
      label: "Daya",
      labelSekunder: "Arus",
    };
  }, [seriAktif, kanal]);

  const dataLive = iot.dataTerakhir;
  const mulaiRekam = (e) => {
    e.preventDefault();
    const nama = formNama.trim();
    if (!nama) {
      setAlert({ pesan: "Masukkan nama alat atau sesi pengukuran.", jenis: "warning" });
      return;
    }
    if (!iot.terhubung) {
      setAlert({ pesan: "Hubungkan broker MQTT terlebih dahulu.", jenis: "warning" });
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

  // Hitung ring progres rekaman SVG
  const rRec = 42;
  const kelilingRec = 2 * Math.PI * rRec;
  const offsetRec = kelilingRec * (1 - Math.min(100, sesi.progres) / 100);

  const maksMeteran = meteranAktif?.maks_watt || 3500;
  const dayaSekarang = sebagaiAngka(dataLive?.power);
  const arusSekarang = sebagaiAngka(dataLive?.current);
  const tegSekarang = sebagaiAngka(dataLive?.voltage);

  return (
    <>
      <div className="mon-section">
        {alert && (
          <div className={`mon-alert ${alert.jenis}`} onClick={() => setAlert(null)}>
            <span>{alert.pesan}</span>
            <button
              type="button"
              aria-label="Tutup"
              onClick={(e) => {
                e.stopPropagation();
                setAlert(null);
              }}
            >
              ×
            </button>
          </div>
        )}

        {tab === "beranda" ? (
          <>
            {selesaiInfo && (
              <div className="mon-selesai" onClick={() => setSelesaiInfo(null)}>
                <div>
                  <p className="mon-selesai-judul">CAPTURE STORED TO ARCHIVE</p>
                  <p className="mon-selesai-isian">
                    <strong>{selesaiInfo.deviceName}</strong> ·{" "}
                    {teksRentang(selesaiInfo.minPower, selesaiInfo.maxPower, "W", 1)} ·{" "}
                    {teksRentang(selesaiInfo.minCurrent, selesaiInfo.maxCurrent, "A", 2)}
                  </p>
                </div>
                <div className="mon-selesai-aksi">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelesaiInfo(null);
                      onGantiTab("record");
                    }}
                  >
                    Buka Arsip
                  </button>
                  <button
                    type="button"
                    aria-label="Tutup"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelesaiInfo(null);
                    }}
                  >
                    ×
                  </button>
                </div>
              </div>
            )}

            {/* TOP COMMAND DECK: OSCILLOSCOPE + INTEGRATED CAPTURE ENGINE */}
            <div className="hud-deck">
              <section className="hud-scope-panel">
                <div className="hud-scope-head">
                  <div className="hud-scope-title">
                    <span className={`hud-status-pill${sesi.tahap === "merekam" ? " rec" : iot.terhubung ? " live" : ""}`}>
                      <i />
                      {sesi.tahap === "merekam"
                        ? `RECORDING · ${sesi.nama}`
                        : iot.terhubung
                          ? "LIVE OSCILLOSCOPE"
                          : "STANDBY CARRIER"}
                    </span>
                    <div className="hud-readout-inline">
                      <span>
                        <small>WATT</small>
                        <strong>{angkaTeks(dayaSekarang)} W</strong>
                      </span>
                      <span>
                        <small>ARUS</small>
                        <strong style={{ color: "var(--green)" }}>{angkaTeks(arusSekarang, 2)} A</strong>
                      </span>
                      <span>
                        <small>VOLT</small>
                        <strong style={{ color: "var(--violet)" }}>{angkaTeks(tegSekarang)} V</strong>
                      </span>
                    </div>
                  </div>

                  <div className="hud-channels" role="tablist" aria-label="Kanal Osiloskop">
                    {[
                      { id: "dual", label: "Dual (W+A)" },
                      { id: "power", label: "Daya (W)" },
                      { id: "current", label: "Arus (A)" },
                      { id: "voltage", label: "Volt (V)" },
                    ].map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        role="tab"
                        aria-selected={kanal === ch.id}
                        className={kanal === ch.id ? "aktif" : ""}
                        onClick={() => setKanal(ch.id)}
                      >
                        {ch.label}
                      </button>
                    ))}
                  </div>
                </div>

                <GrafikDaya
                  nilai={oscConfig.nilai}
                  sekunder={oscConfig.sekunder}
                  warna={oscConfig.warna}
                  warnaSekunder={oscConfig.warnaSekunder}
                  satuan={oscConfig.satuan}
                  satuanSekunder={oscConfig.satuanSekunder}
                  desimal={oscConfig.desimal}
                  desimalSekunder={oscConfig.desimalSekunder}
                  label={oscConfig.label}
                  labelSekunder={oscConfig.labelSekunder}
                  tinggi={250}
                  live={true}
                  teksKosong={
                    sesi.tahap === "merekam"
                      ? "Menunggu beban arus / daya terdeteksi (> 0)..."
                      : "Hubungkan MQTT untuk melihat gelombang telemetri real-time"
                  }
                />

                <div className="hud-scope-foot">
                  <div className="hud-legend">
                    <span>
                      <i style={{ background: oscConfig.warna }} />
                      {oscConfig.label} ({oscConfig.satuan})
                    </span>
                    {kanal === "dual" && (
                      <span>
                        <i style={{ background: "#10b981" }} />
                        Arus (A)
                      </span>
                    )}
                    <span className="hud-sample-tag">
                      Buffer: {seriAktif.length} titik · 60fps Spline
                    </span>
                  </div>

                  <div className="hud-quick-grid">
                    <span>
                      Grid Inventaris: <strong>{Math.round(totalDayaInventaris).toLocaleString("id-ID")} W</strong>
                      {meteranAktif ? ` / ${Number(meteranAktif.maks_watt).toLocaleString("id-ID")} W` : ""}
                    </span>
                    <button type="button" className="hud-link-btn" onClick={() => onGantiTab("data")}>
                      Kelola Grid →
                    </button>
                  </div>
                </div>
              </section>

              {/* RIGHT CAPTURE & REALTIME SESSION STATS DOCK */}
              <aside className={`hud-capture-panel${sesi.tahap === "merekam" ? " active" : ""}`}>
                {sesi.tahap === "idle" ? (
                  <form className="hud-capture-form" onSubmit={mulaiRekam}>
                    <div className="hud-cap-head">
                      <div>
                        <span className="hud-cap-eyebrow">TELEMETRY RECORDER</span>
                        <h2>Rekam Profil Beban</h2>
                      </div>
                      <button
                        type="button"
                        className="hud-reset-btn"
                        disabled={!iot.terhubung}
                        onClick={resetEnergi}
                        title="Reset counter kWh pada PZEM"
                      >
                        ↻ Reset kWh
                      </button>
                    </div>

                    <label className="hud-field">
                      <span>Nama Perangkat / Sesi</span>
                      <input
                        required
                        maxLength="60"
                        placeholder="Mis. Bor Tangan, Pompa, Kipas..."
                        value={formNama}
                        onChange={(e) => setFormNama(e.target.value)}
                      />
                    </label>

                    <label className="hud-field">
                      <span>Sinkronkan ke Inventaris (Opsional)</span>
                      <select
                        value={formPerangkat}
                        onChange={(e) => {
                          setFormPerangkat(e.target.value);
                          const pilihan = daftarPerangkat.find((p) => String(p.id) === e.target.value);
                          if (pilihan) setFormNama(pilihan.nama);
                        }}
                      >
                        <option value="">Simpan ke arsip lokal saja</option>
                        {daftarPerangkat.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nama}{p.ruang ? ` · ${p.ruang}` : ""}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="hud-field">
                      <div className="hud-dur-top">
                        <span>Durasi Rekam (Menit)</span>
                        <strong>{Math.max(1, Math.min(60, Number(formMenit) || 5))} min</strong>
                      </div>
                      <div className="hud-presets">
                        {["1", "3", "5", "10", "15"].map((m) => (
                          <button
                            key={m}
                            type="button"
                            className={String(formMenit) === m ? "aktif" : ""}
                            onClick={() => setFormMenit(m)}
                          >
                            {m}m
                          </button>
                        ))}
                        <input
                          type="number"
                          min="1"
                          max="60"
                          step="1"
                          aria-label="Durasi kustom menit"
                          value={formMenit}
                          onChange={(e) => setFormMenit(e.target.value)}
                        />
                      </div>
                    </div>

                    <button type="submit" className="hud-start-btn">
                      <span className="hud-rec-dot" />
                      <span>Mulai Rekam Sekarang</span>
                    </button>

                    <p className="hud-cap-hint">
                      Merekam arus (A), daya (W), tegangan (V), dan power factor secara real-time saat beban aktif terdeteksi.
                    </p>
                  </form>
                ) : (
                  <div className="hud-rec-live">
                    <div className="hud-rec-top">
                      <div className="hud-ring-timer">
                        <svg viewBox="0 0 100 100" aria-hidden="true">
                          <circle cx="50" cy="50" r={rRec} className="hud-ring-bg" strokeWidth="6" fill="none" />
                          <circle
                            cx="50"
                            cy="50"
                            r={rRec}
                            className="hud-ring-val"
                            strokeWidth="6"
                            fill="none"
                            strokeLinecap="round"
                            strokeDasharray={kelilingRec}
                            strokeDashoffset={offsetRec}
                            transform="rotate(-90 50 50)"
                          />
                        </svg>
                        <div className="hud-ring-text">
                          <strong>{hitungMundur(sesi.detik * 1000)}</strong>
                          <span>{Math.round(sesi.progres)}%</span>
                        </div>
                      </div>

                      <div className="hud-rec-meta">
                        <span className="mon-badge-hijau">
                          <i /> Capturing
                        </span>
                        <h3>{sesi.nama}</h3>
                        <p>
                          {sesi.sampel.length > 0
                            ? `${sesi.sampel.length} sampel terekam`
                            : "Menunggu arus / daya (> 0)..."}
                        </p>
                      </div>
                    </div>

                    {/* REALTIME SESSION ANALYTICS MATRIX */}
                    <div className="hud-rt-stats">
                      <div className="hud-rt-card">
                        <span>Arus (Min – Peak)</span>
                        <strong style={{ color: "var(--green)" }}>
                          {statistikSesi
                            ? teksRentang(statistikSesi.minCurrent, statistikSesi.maxCurrent, "A", 2)
                            : "-- A"}
                        </strong>
                        <small>
                          Avg: {statistikSesi ? `${statistikSesi.avgCurrent.toFixed(2)} A` : "--"}
                        </small>
                      </div>
                      <div className="hud-rt-card">
                        <span>Daya (Min – Peak)</span>
                        <strong style={{ color: "var(--cyan)" }}>
                          {statistikSesi
                            ? teksRentang(statistikSesi.minPower, statistikSesi.maxPower, "W", 1)
                            : "-- W"}
                        </strong>
                        <small>
                          Avg: {statistikSesi ? `${statistikSesi.avgPower.toFixed(1)} W` : "--"}
                        </small>
                      </div>
                      <div className="hud-rt-card">
                        <span>Tegangan &amp; PF</span>
                        <strong>
                          {statistikSesi ? `${statistikSesi.avgVoltage.toFixed(1)} V` : "-- V"}
                        </strong>
                        <small>
                          PF Avg: {statistikSesi ? statistikSesi.avgPf.toFixed(2) : "--"}
                        </small>
                      </div>
                      <div className="hud-rt-card">
                        <span>Est. Biaya / Jam</span>
                        <strong style={{ color: "var(--accent)" }}>
                          {statistikSesi
                            ? `Rp ${statistikSesi.biayaJam.toLocaleString("id-ID")}`
                            : "Rp --"}
                        </strong>
                        <small>Tarif Rp {Number(tarif).toLocaleString("id-ID")}/kWh</small>
                      </div>
                    </div>

                    <div className="hud-rec-actions">
                      {sesi.sampel.length > 0 && (
                        <button
                          type="button"
                          className="mon-tombol-hitam"
                          onClick={() => selesaiRekam(true)}
                        >
                          ✓ Simpan Sekarang
                        </button>
                      )}
                      <button
                        type="button"
                        className="mon-tombol-batal"
                        onClick={() => setSesi(SESIAWAL)}
                      >
                        × Batalkan
                      </button>
                    </div>
                  </div>
                )}
              </aside>
            </div>

            {/* PRECISION GAUGES + SECONDARY TELEMETRY MATRIX */}
            <div className="hud-gauges-grid">
              <RadialGauge
                label="Arus Listrik"
                nilai={arusSekarang}
                desimal={2}
                satuan="A"
                maks={20}
                warna="#10b981"
                sub={
                  statistikSesi
                    ? `Sesi: ${statistikSesi.minCurrent.toFixed(2)} – ${statistikSesi.maxCurrent.toFixed(2)} A`
                    : "Batas modul 20 A"
                }
              />
              <RadialGauge
                label="Daya Aktif"
                nilai={dayaSekarang}
                desimal={1}
                satuan="W"
                maks={maksMeteran}
                warna="#22d3ee"
                sub={
                  statistikSesi
                    ? `Sesi: ${statistikSesi.minPower.toFixed(1)} – ${statistikSesi.maxPower.toFixed(1)} W`
                    : `Skala meter ${maksMeteran.toLocaleString("id-ID")} W`
                }
              />
              <RadialGauge
                label="Tegangan Jaringan"
                nilai={tegSekarang}
                desimal={1}
                satuan="V"
                min={160}
                maks={260}
                warna="#a78bfa"
                sub={
                  tegSekarang === null
                    ? "Nominal 220 V AC"
                    : tegSekarang >= 205 && tegSekarang <= 238
                      ? "Tegangan stabil"
                      : "Fluktuasi terdeteksi"
                }
              />

              <div className="hud-submetrics">
                <div className="hud-mini-card">
                  <div className="hud-mini-head">
                    <span>Power Factor</span>
                    <small className={dataLive?.pf >= 0.85 ? "ok" : ""}>
                      {dataLive?.pf >= 0.85 ? "Efisien" : dataLive?.pf > 0 ? "Induktif" : "--"}
                    </small>
                  </div>
                  <strong>{angkaTeks(dataLive?.pf, 2)}</strong>
                  <div className="hud-mini-bar">
                    <div style={{ width: `${Math.min(100, (Number(dataLive?.pf) || 0) * 100)}%` }} />
                  </div>
                </div>

                <div className="hud-mini-card">
                  <div className="hud-mini-head">
                    <span>Frekuensi</span>
                    <small>AC Grid</small>
                  </div>
                  <strong>
                    {angkaTeks(dataLive?.frequency)} <small>Hz</small>
                  </strong>
                </div>

                <div className="hud-mini-card">
                  <div className="hud-mini-head">
                    <span>Akumulasi Energi</span>
                    <button
                      type="button"
                      className="hud-mini-reset"
                      disabled={!iot.terhubung}
                      onClick={resetEnergi}
                    >
                      Reset
                    </button>
                  </div>
                  <strong>
                    {angkaTeks(dataLive?.energy, 3)} <small>kWh</small>
                  </strong>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* ARCHIVE / LOG REKAMAN TAB */
          <div className="log-shell">
            <div className="log-kpis log-kpis-4">
              <div className="log-kpi">
                <span>Perangkat Terakumulasi</span>
                <strong>
                  {ringkasanArsip.totalPerangkat}{" "}
                  <small style={{ color: "var(--muted)", fontSize: "0.75rem" }}>
                    ({ringkasanArsip.totalSesi} sesi)
                  </small>
                </strong>
              </div>
              <div className="log-kpi">
                <span>Akumulasi Daya Rata-rata</span>
                <strong style={{ color: "var(--cyan)" }}>
                  {ringkasanArsip.akumulasiDaya.toFixed(1)} W
                </strong>
              </div>
              <div className="log-kpi">
                <span>Rata-rata Daya / Perangkat</span>
                <strong style={{ color: "var(--accent)" }}>
                  {ringkasanArsip.rataDaya.toFixed(1)} W
                </strong>
              </div>
              <div className="log-kpi">
                <span>Rata-rata Arus / Perangkat</span>
                <strong style={{ color: "var(--green)" }}>
                  {ringkasanArsip.rataArus.toFixed(2)} A
                </strong>
              </div>
            </div>

            <div className="mon-record-head">
              <div className="mon-record-title">
                <span className="ikon-kartu" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 12h4l3-7 4 14 3-7h4" />
                  </svg>
                </span>
                <div>
                  <h2>
                    {modeArsip === "akumulasi"
                      ? "Akumulasi Perangkat (Rata-rata)"
                      : "Arsip Rekaman Telemetri"}
                  </h2>
                  <p className="kecil">
                    {modeArsip === "akumulasi"
                      ? `${daftarAkumulasi.length} perangkat terakumulasi`
                      : `${daftarTampil.length} sesi tersimpan`}
                  </p>
                </div>
              </div>
              <div className="mon-record-aksi">
                <div className="hud-channels" role="tablist" aria-label="Mode Tampilan Record">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={modeArsip === "akumulasi"}
                    className={modeArsip === "akumulasi" ? "aktif" : ""}
                    onClick={() => gantiModeArsip("akumulasi")}
                  >
                    Akumulasi Perangkat
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={modeArsip === "sesi"}
                    className={modeArsip === "sesi" ? "aktif" : ""}
                    onClick={() => gantiModeArsip("sesi")}
                  >
                    Semua Sesi
                  </button>
                </div>
                <div className="mon-cari-wrap">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" />
                  </svg>
                  <input
                    className="mon-input-cari"
                    type="text"
                    placeholder="Cari nama alat..."
                    value={cari}
                    onChange={(e) => setCari(e.target.value)}
                    aria-label="Cari alat"
                  />
                </div>
                {daftarAktifArsip.length > 0 && (
                  <button
                    type="button"
                    className="mon-tombol-pinggir"
                    onClick={() =>
                      setDipilihIds(
                        dipilihIds.length === daftarAktifArsip.length
                          ? []
                          : daftarAktifArsip.map((item) => item.id),
                      )
                    }
                  >
                    {dipilihIds.length === daftarAktifArsip.length ? "Batal Pilih" : "Pilih Semua"}
                  </button>
                )}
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

            {ringkasanDipilih && (
              <section className="acc-summary-panel" aria-label="Akumulasi Perangkat Terpilih">
                <div className="acc-summary-head">
                  <div>
                    <span className="hud-cap-eyebrow">AKUMULASI PERANGKAT TERPILIH (RATA-RATA)</span>
                    <h3>{ringkasanDipilih.count} perangkat/sesi digabungkan</h3>
                  </div>
                  <button
                    type="button"
                    className="mon-tombol-pinggir"
                    onClick={() => setDipilihIds([])}
                  >
                    Bersihkan Pilihan
                  </button>
                </div>
                <div className="acc-summary-grid">
                  <div>
                    <span>Akumulasi Total Daya</span>
                    <strong style={{ color: "var(--cyan)" }}>
                      {ringkasanDipilih.totalPower.toFixed(1)} W
                    </strong>
                  </div>
                  <div>
                    <span>Rata-rata Daya / Item</span>
                    <strong>{ringkasanDipilih.avgPowerPerItem.toFixed(1)} W</strong>
                  </div>
                  <div>
                    <span>Akumulasi Total Arus</span>
                    <strong style={{ color: "var(--green)" }}>
                      {ringkasanDipilih.totalCurrent.toFixed(2)} A
                    </strong>
                  </div>
                  <div>
                    <span>Rata-rata Arus / Item</span>
                    <strong>{ringkasanDipilih.avgCurrentPerItem.toFixed(2)} A</strong>
                  </div>
                  <div>
                    <span>Rata-rata Tegangan &amp; PF</span>
                    <strong>
                      {ringkasanDipilih.avgVoltage.toFixed(1)} V · {ringkasanDipilih.avgPf.toFixed(2)} PF
                    </strong>
                  </div>
                  <div>
                    <span>Est. Biaya Gabungan</span>
                    <strong style={{ color: "var(--accent)" }}>
                      Rp{" "}
                      {Math.round(
                        (ringkasanDipilih.totalPower / 1000) * (Number(tarif) || 0),
                      ).toLocaleString("id-ID")}
                      /jam
                    </strong>
                  </div>
                </div>
              </section>
            )}

            {!daftarAktifArsip.length ? (
              <div className="mon-record-list">
                <p className="mon-kosong">
                  {rekaman.length === 0 ? "Belum ada data rekaman." : "Alat tidak ditemukan."}
                </p>
              </div>
            ) : modeArsip === "akumulasi" ? (
              <div className="log-cards">
                {daftarAkumulasi.map((acc) => {
                  const terpilih = dipilihIds.includes(acc.id);
                  const targetId = syncMap[acc.id] ?? "";
                  return (
                    <article className={`log-card${terpilih ? " terpilih" : ""}`} key={acc.id}>
                      <div className="log-card-top">
                        <div className="log-card-id">
                          <label className="acc-check" aria-label={`Pilih ${acc.deviceName}`}>
                            <input
                              type="checkbox"
                              checked={terpilih}
                              onChange={() => togglePilih(acc.id)}
                            />
                          </label>
                          <div>
                            <h3>{acc.deviceName}</h3>
                            <p>
                              {acc.totalSesi} sesi · {acc.durationSec}s · {acc.sampleCount} sampel
                            </p>
                          </div>
                        </div>
                        <SparklineHalus series={acc.powerSeries} />
                      </div>

                      <div className="log-card-metrics">
                        <div>
                          <span>Rata-rata Daya</span>
                          <strong style={{ color: "var(--cyan)" }}>
                            {angkaTeks(acc.avgPower, 1)} W
                          </strong>
                        </div>
                        <div>
                          <span>Rata-rata Arus</span>
                          <strong style={{ color: "var(--green)" }}>
                            {angkaTeks(acc.avgCurrent, 2)} A
                          </strong>
                        </div>
                        <div>
                          <span>Rata-rata Tegangan</span>
                          <strong>{angkaTeks(acc.avgVoltage, 1)} V</strong>
                        </div>
                        <div>
                          <span>Rata-rata PF</span>
                          <strong>{angkaTeks(acc.avgPf, 2)}</strong>
                        </div>
                      </div>

                      {daftarPerangkat.length > 0 && onSimpan && (
                        <div className="acc-sync-row">
                          <select
                            aria-label={`Pilih perangkat inventaris untuk ${acc.deviceName}`}
                            value={targetId}
                            onChange={(e) =>
                              setSyncMap((prev) => ({ ...prev, [acc.id]: e.target.value }))
                            }
                          >
                            <option value="">Tautkan ke inventaris...</option>
                            {daftarPerangkat.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.nama}{p.ruang ? ` · ${p.ruang}` : ""}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="mon-tombol-pinggir"
                            disabled={!targetId}
                            onClick={async () => {
                              try {
                                await onSimpan(targetId, {
                                  avgPower: acc.avgPower,
                                  minPower: acc.avgPower,
                                  maxPower: acc.avgPower,
                                });
                                setAlert({
                                  pesan: `Rata-rata daya "${acc.deviceName}" (${acc.avgPower.toFixed(1)} W) tersimpan ke perangkat.`,
                                  jenis: "warning",
                                });
                              } catch {
                                setAlert({
                                  pesan: "Gagal memperbarui daya perangkat di backend.",
                                  jenis: "warning",
                                });
                              }
                            }}
                          >
                            Simpan Rata-rata
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="log-cards">
                {daftarTampil.map((rec) => {
                  const terpilih = dipilihIds.includes(rec.id);
                  return (
                    <article className={`log-card${terpilih ? " terpilih" : ""}`} key={rec.id}>
                      <div className="log-card-top">
                        <div className="log-card-id">
                          <label className="acc-check" aria-label={`Pilih ${rec.deviceName}`}>
                            <input
                              type="checkbox"
                              checked={terpilih}
                              onChange={() => togglePilih(rec.id)}
                            />
                          </label>
                          <div>
                            <h3>{rec.deviceName}</h3>
                            <p>{tanggalTeks(rec.recordedAt)} · {rec.durationSec}s · {rec.sampleCount} sampel</p>
                          </div>
                        </div>
                        <SparklineHalus series={rec.powerSeries} />
                      </div>

                      <div className="log-card-metrics">
                        <div>
                          <span>Rata-rata Daya</span>
                          <strong style={{ color: "var(--cyan)" }}>
                            {angkaTeks(rec.avgPower, 1)} W
                          </strong>
                        </div>
                        <div>
                          <span>Rata-rata Arus</span>
                          <strong style={{ color: "var(--green)" }}>
                            {angkaTeks(arusRataRekam(rec), 2)} A
                          </strong>
                        </div>
                        <div>
                          <span>Tegangan</span>
                          <strong>{angkaTeks(rec.avgVoltage)} V</strong>
                        </div>
                        <div>
                          <span>PF</span>
                          <strong>{angkaTeks(rec.avgPf, 2)}</strong>
                        </div>
                      </div>

                      <div className="log-card-actions">
                        <button
                          type="button"
                          className="mon-tombol-pinggir"
                          onClick={() => {
                            setDetailId(rec.id);
                            setKanalDetail("power");
                            setModal("detail");
                          }}
                        >
                          Analisis Gelombang
                        </button>
                        <button
                          type="button"
                          className="mon-tombol-pinggir"
                          onClick={() => {
                            setEditId(rec.id);
                            setEditNama(rec.deviceName);
                            setModal("edit");
                          }}
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          className="mon-tombol-pinggir bahaya"
                          onClick={async () => {
                            const ya = await konfirmasi({
                              judul: `Hapus record "${rec.deviceName}"?`,
                              labelYa: "Ya, hapus",
                            });
                            if (!ya) return;
                            const baru = rekamanRef.current.filter((item) => item.id !== rec.id);
                            simpanRekam(baru);
                            setRekaman(baru);
                            setDipilihIds((prev) => prev.filter((item) => item !== rec.id));
                          }}
                        >
                          Hapus
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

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
                      <p className="mon-label">Range Arus (Min – Max)</p>
                      <p className="mon-nilai-volt" style={{ color: "var(--green)" }}>
                        {teksRentang(detail.minCurrent, detail.maxCurrent, "A", 2)}
                      </p>
                    </div>
                  </div>
                  <div className="mon-detail-grafik">
                    <div className="mon-detail-grafik-atas">
                      <div className="hud-channels">
                        <button
                          type="button"
                          className={kanalDetail === "power" ? "aktif" : ""}
                          onClick={() => setKanalDetail("power")}
                        >
                          Daya (W)
                        </button>
                        {Array.isArray(detail.currentSeries) && detail.currentSeries.length > 0 && (
                          <button
                            type="button"
                            className={kanalDetail === "current" ? "aktif" : ""}
                            onClick={() => setKanalDetail("current")}
                          >
                            Arus (A)
                          </button>
                        )}
                        {Array.isArray(detail.voltageSeries) && detail.voltageSeries.length > 0 && (
                          <button
                            type="button"
                            className={kanalDetail === "voltage" ? "aktif" : ""}
                            onClick={() => setKanalDetail("voltage")}
                          >
                            Tegangan (V)
                          </button>
                        )}
                      </div>
                      <span>{detail.durationSec} detik · {detail.sampleCount} sampel</span>
                    </div>
                    <GrafikDaya
                      nilai={
                        kanalDetail === "current"
                          ? detail.currentSeries ?? []
                          : kanalDetail === "voltage"
                            ? detail.voltageSeries ?? []
                            : detail.powerSeries ?? []
                      }
                      warna={
                        kanalDetail === "current"
                          ? "#10b981"
                          : kanalDetail === "voltage"
                            ? "#a78bfa"
                            : "#22d3ee"
                      }
                      satuan={kanalDetail === "current" ? "A" : kanalDetail === "voltage" ? "V" : "W"}
                      desimal={kanalDetail === "current" ? 2 : 1}
                      label={
                        kanalDetail === "current"
                          ? "Arus"
                          : kanalDetail === "voltage"
                            ? "Tegangan"
                            : "Daya"
                      }
                      tinggi={150}
                      live={false}
                      teksKosong="Grafik belum tersedia untuk kanal ini"
                    />
                  </div>
                  <div className="mon-detail-parameter">
                    <div>
                      <p className="mon-label">Rata-rata Daya</p>
                      <p>{angkaTeks(detail.avgPower)} W</p>
                    </div>
                    <div>
                      <p className="mon-label">Tegangan Rata-rata</p>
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
