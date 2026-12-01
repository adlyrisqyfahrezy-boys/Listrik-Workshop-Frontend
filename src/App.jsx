import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useInventory } from "./hooks/useInventory.js";
import { useIoT } from "./hooks/useIoT.js";
import DasborIoT from "./components/DasborIoT.jsx";
import ModalMqtt from "./components/ModalMqtt.jsx";
import RingkasanBeban from "./components/RingkasanBeban.jsx";
import PetaLokasi from "./components/PetaLokasi.jsx";
import KartuRuang from "./components/KartuRuang.jsx";
import FormLokasi from "./components/FormLokasi.jsx";
import PemilihLokasi from "./components/PemilihLokasi.jsx";
import HalamanLogin from "./components/HalamanLogin.jsx";
import HalamanDaftar from "./components/HalamanDaftar.jsx";
import HalamanProfil, { AvatarProfil } from "./components/HalamanProfil.jsx";
import HalamanAkun from "./components/HalamanAkun.jsx";
import TombolTema from "./components/TombolTema.jsx";
import * as api from "./lib/api.js";
import { angkaTeks, hitungMundur } from "./lib/rekam.js";
import { gagal, konfirmasi } from "./lib/notifikasi.js";

export default function App() {
  const [idLokasiDipilih, setIdLokasiDipilih] = useState(null);
  const [tampilFormLokasi, setTampilFormLokasi] = useState(false);
  const [namaRuangBaru, setNamaRuangBaru] = useState("");
  const [sudahMasuk, setSudahMasuk] = useState(() =>
    Boolean(api.ambilToken()),
  );
  const [tampilDaftar, setTampilDaftar] = useState(false);
  const [pengguna, setPengguna] = useState(() => api.ambilPengguna());
  const [pesanSesi, setPesanSesi] = useState("");
  const [menuBuka, setMenuBuka] = useState(false);
  const [tampilProfil, setTampilProfil] = useState(false);
  const [tampilAkun, setTampilAkun] = useState(false);
  const [tampilMqtt, setTampilMqtt] = useState(false);
  const [tab, setTab] = useState("beranda");
  const [jumlahRekam, setJumlahRekam] = useState(0);
  const [statusRekam, setStatusRekam] = useState(null);
  const [peran, setPeran] = useState(() => api.ambilPeran());
  const admin = api.adalahAdmin({ role: peran });
  const [namaProfil, setNamaProfil] = useState(
    () => localStorage.getItem("nama_profil") || "",
  );
  const [fotoProfil, setFotoProfil] = useState(
    () => localStorage.getItem("foto_profil") || "",
  );
  const db = useInventory(sudahMasuk, () => {
    setPesanSesi("Sesi berakhir. Silakan masuk kembali.");
    setSudahMasuk(false);
    setMenuBuka(false);
    setTampilProfil(false);
    setTampilAkun(false);
  });
  const iot = useIoT(sudahMasuk);

  const lokasiAktif =
    db.lokasi.find((l) => l.id === idLokasiDipilih) ?? db.lokasi[0] ?? null;

  const { meteran, ruangLokasi, perangkatPerRuang, totalDaya, totalDayaMin, totalDayaMaks } =
    useMemo(() => {
      const kosong = {
        meteran: null,
        ruangLokasi: [],
        perangkatPerRuang: {},
        totalDaya: 0,
        totalDayaMin: 0,
        totalDayaMaks: 0,
      };
      if (!lokasiAktif) return kosong;
      const totalMin = (p) =>
        Number(p.total_min ?? Number(p.jumlah ?? 1) * Number(p.daya_min ?? p.daya ?? 0)) || 0;
      const totalMaks = (p) =>
        Number(p.total_max ?? Number(p.jumlah ?? 1) * Number(p.daya_max ?? p.daya ?? 0)) || 0;
      const ruangLokasi = db.ruang.filter((r) => r.id_lokasi === lokasiAktif.id);
      const perangkatPerRuang = {};
      let totalDaya = 0;
      let totalDayaMin = 0;
      let totalDayaMaks = 0;
      for (const r of ruangLokasi) {
        const daftar = db.perangkat.filter((p) => p.id_ruang === r.id);
        perangkatPerRuang[r.id] = daftar;
        totalDaya += daftar.reduce((jml, p) => jml + Number(p.total_daya ?? 0), 0);
        totalDayaMin += daftar.reduce((jml, p) => jml + totalMin(p), 0);
        totalDayaMaks += daftar.reduce((jml, p) => jml + totalMaks(p), 0);
      }
      return {
        meteran: db.meteran.find((m) => m.id_lokasi === lokasiAktif.id) ?? null,
        ruangLokasi,
        perangkatPerRuang,
        totalDaya,
        totalDayaMin,
        totalDayaMaks,
      };
    }, [db.ruang, db.perangkat, db.meteran, lokasiAktif]);

  const daftarPerangkat = useMemo(
    () =>
      ruangLokasi.flatMap((r) =>
        (perangkatPerRuang[r.id] || []).map((p) => ({
          id: p.id,
          nama: p.nama_perangkat,
          ruang: r.nama_ruang,
          jumlah: p.jumlah,
        })),
      ),
    [ruangLokasi, perangkatPerRuang],
  );

  const simpanHasilIoT = useCallback(
    async (id, hasil) => {
      const perangkat = db.perangkat.find((p) => p.id === id);
      if (!perangkat) return;
      await db.ubahPerangkat(id, {
        id_ruang: perangkat.id_ruang,
        nama_perangkat: perangkat.nama_perangkat,
        jumlah: perangkat.jumlah,
        uom: perangkat.uom,
        daya: Number(hasil.avgPower.toFixed(1)),
        daya_min: Number(hasil.minPower.toFixed(1)),
        daya_max: Number(hasil.maxPower.toFixed(1)),
      });
    },
    [db],
  );

  useEffect(() => {
    if (!menuBuka) return;
    const tutupEsc = (e) => {
      if (e.key === "Escape") setMenuBuka(false);
    };
    const overflowLama = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", tutupEsc);
    return () => {
      document.body.style.overflow = overflowLama;
      document.removeEventListener("keydown", tutupEsc);
    };
  }, [menuBuka]);

  useEffect(() => {
    if (!sudahMasuk || pengguna) return;
    let batal = false;
    api
      .ambilProfil()
      .then((isi) => {
        if (batal) return;
        const data = api.penggunaDari(isi);
        if (data?.email) {
          setPengguna(data.email);
          api.simpanPengguna(data.email);
        }
        if (data?.name) {
          setNamaProfil(data.name);
          localStorage.setItem("nama_profil", data.name);
        }
        if (data?.role !== undefined) {
          setPeran(data.role);
          api.simpanPeran(data.role);
        }
      })
      .catch((e) => {
        if (batal) return;
        if (e instanceof api.SesiHabisError) {
          setPesanSesi("Sesi berakhir. Silakan masuk kembali.");
          setSudahMasuk(false);
        }
      });
    return () => {
      batal = true;
    };
  }, [sudahMasuk, pengguna]);

  const simpanProfilData = ({ nama, email, foto, peran: peranBaru }) => {
    if (nama) {
      setNamaProfil(nama);
      localStorage.setItem("nama_profil", nama);
    }
    if (email) {
      setPengguna(email);
      api.simpanPengguna(email);
    }
    if (foto !== undefined) {
      setFotoProfil(foto);
      if (foto) localStorage.setItem("foto_profil", foto);
      else localStorage.removeItem("foto_profil");
    }
    if (peranBaru !== undefined) {
      setPeran(peranBaru || "");
      api.simpanPeran(peranBaru);
    }
  };

  const keluar = () => {
    api.hapusToken();
    localStorage.removeItem("nama_profil");
    localStorage.removeItem("foto_profil");
    setNamaProfil("");
    setFotoProfil("");
    setPengguna("");
    setPesanSesi("");
    setTampilProfil(false);
    setTampilAkun(false);
    setPeran("");
    setMenuBuka(false);
    setSudahMasuk(false);
  };

  const pindahTab = (tujuan) => {
    setTab(tujuan);
    setTampilFormLokasi(false);
    setTampilProfil(false);
    setTampilAkun(false);
  };

  const tambahRuang = async (e) => {
    e.preventDefault();
    const nama = namaRuangBaru.trim();
    if (!nama) {
      gagal("Nama ruang belum diisi.");
      return;
    }
    if (!lokasiAktif) return;
    const hasil = await db.tambahRuang(nama, lokasiAktif.id);
    if (hasil?.ok) setNamaRuangBaru("");
  };

  const hapusLokasi = async () => {
    if (!lokasiAktif) return;
    const ya = await konfirmasi({
      judul: `Hapus lokasi "${lokasiAktif.nama_lokasi}"?`,
      teks: "Seluruh ruang dan perangkat di lokasi ini juga akan ikut terhapus.",
      labelYa: "Ya, hapus lokasi",
    });
    if (!ya) return;
    await db.hapusLokasi(lokasiAktif.id);
    setIdLokasiDipilih(null);
  };

  if (!sudahMasuk) {
    const masuk = (email, penggunaData) => {
      const peranBaru = penggunaData?.role ?? "";
      setPengguna(email);
      api.simpanPengguna(email);
      setPeran(peranBaru);
      api.simpanPeran(peranBaru);
      setPesanSesi("");
      setTampilDaftar(false);
      setTampilProfil(false);
      setTampilAkun(false);
      setMenuBuka(false);
      setSudahMasuk(true);
    };
    return tampilDaftar ? (
      <HalamanDaftar
        onDaftar={masuk}
        onKeMasuk={() => setTampilDaftar(false)}
      />
    ) : (
      <HalamanLogin
        onMasuk={masuk}
        onKeDaftar={() => setTampilDaftar(true)}
        pesanSesi={pesanSesi}
      />
    );
  }

  const labelStatus = {
    terhubung: "MQTT Online",
    menghubungkan: "Syncing...",
    terputus: "Offline",
    error: "Link Error",
  }[iot.status] ?? iot.status;

  const warnaStatus =
    iot.status === "terhubung"
      ? "hijau"
      : iot.status === "terputus" || iot.status === "error"
        ? "merah"
        : "kuning";

  const subHalaman = tampilFormLokasi || tampilProfil || (tampilAkun && admin);
  const jumlahPerangkatLokasi = daftarPerangkat.length;

  return (
    <div className="os-shell">
      {/* LEFT VERTICAL CYBER COMMAND DOCK */}
      <aside className="os-rail" aria-label="Navigasi Utama">
        <div className="os-brand">
          <div className="os-brand-core" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
            </svg>
          </div>
          <div className="os-brand-info">
            <span className="os-brand-title">VOLTGRID</span>
            <span className="os-brand-sub">Telemetry OS · PZEM</span>
          </div>
        </div>

        <div className="os-nav-group">
          <span className="os-nav-label">MODULES</span>
          <nav className="os-nav" aria-label="Mode Halaman">
            <button
              type="button"
              className={`os-nav-btn${!subHalaman && tab === "beranda" ? " aktif" : ""}`}
              onClick={() => pindahTab("beranda")}
            >
              <span className="os-nav-ico" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 12h3l2.5-6 4 12 3-8 2.5 2H22" />
                </svg>
              </span>
              <span className="os-nav-text">
                <strong>Live Monitor</strong>
                <small>Osiloskop &amp; Rekam</small>
              </span>
              {statusRekam?.aktif && <span className="os-pill-rec">REC</span>}
            </button>

            <button
              type="button"
              className={`os-nav-btn${!subHalaman && tab === "record" ? " aktif" : ""}`}
              onClick={() => pindahTab("record")}
            >
              <span className="os-nav-ico" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="16" rx="3" />
                  <path d="M7 12h2l2-4 2 8 2-4h2" />
                </svg>
              </span>
              <span className="os-nav-text">
                <strong>Arsip Record</strong>
                <small>Log &amp; Analisis</small>
              </span>
              <span className="os-nav-badge">{jumlahRekam}</span>
            </button>

            <button
              type="button"
              className={`os-nav-btn${!subHalaman && tab === "data" ? " aktif" : ""}`}
              onClick={() => pindahTab("data")}
            >
              <span className="os-nav-ico" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m12 3 9 5-9 5-9-5 9-5Z" />
                  <path d="m3 12 9 5 9-5" />
                  <path d="m3 16 9 5 9-5" />
                </svg>
              </span>
              <span className="os-nav-text">
                <strong>Grid &amp; Data</strong>
                <small>{ruangLokasi.length} ruang · {jumlahPerangkatLokasi} unit</small>
              </span>
            </button>
          </nav>
        </div>

        <div className="os-hw-pod">
          <span className="os-nav-label">HARDWARE LINK</span>

          <button type="button" className="os-hw-card" onClick={() => setTampilMqtt(true)}>
            <div className="os-hw-row">
              <span className={`mon-dot ${warnaStatus}`} />
              <strong>{labelStatus}</strong>
              <span className="os-hw-cfg">CFG</span>
            </div>
            <span className="os-hw-meta">
              {iot.konfigurasi?.host || "broker"} · /{iot.konfigurasi?.topic || "kwh"}
            </span>
          </button>

          <div className="os-hw-split">
            <button
              type="button"
              className={`os-relay-btn${iot.relay === true ? " on" : iot.relay === false ? " off" : ""}`}
              disabled={!iot.terhubung}
              onClick={() => iot.kirimPerintah(iot.relay ? "RELAY_OFF" : "RELAY_ON")}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 2v10" />
                <path d="M18.4 6.6a9 9 0 1 1-12.77.04" />
              </svg>
              <span>Relay: {iot.relay === null ? "--" : iot.relay ? "ON" : "OFF"}</span>
            </button>

            <div className="os-node-chip" title="Status node PZEM">
              <span className={`os-node-led${iot.statusAlat === "Online" ? " up" : ""}`} />
              <span>{iot.statusAlat || "Standby"}</span>
            </div>
          </div>
        </div>

        <div className="os-rail-foot">
          <button
            type="button"
            className="os-user-pill"
            onClick={() => setMenuBuka(true)}
            aria-label="Buka menu akun"
          >
            <AvatarProfil
              nama={namaProfil || pengguna}
              email={pengguna}
              foto={fotoProfil}
              className="header-avatar-mini"
            />
            <span className="os-user-meta">
              <strong>{namaProfil || pengguna || "Operator"}</strong>
              <small>{admin ? "Administrator" : "Operator"}</small>
            </span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
          <TombolTema className="os-theme-btn" />
        </div>
      </aside>

      {/* MAIN WORKSPACE */}
      <div className="os-viewport">
        <header className="os-topbar">
          <div className="os-topbar-left">
            {db.lokasi.length > 0 && (
              <PemilihLokasi
                lokasi={db.lokasi}
                aktif={lokasiAktif}
                onPilih={setIdLokasiDipilih}
              />
            )}
            <button type="button" className="os-btn-loc" onClick={() => setTampilFormLokasi(true)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span>Lokasi</span>
            </button>
          </div>

          <div className="os-topbar-right">
            {statusRekam?.aktif && (
              <button
                type="button"
                className="os-rec-banner-pill"
                onClick={() => pindahTab("beranda")}
              >
                <i />
                <span>REC · {hitungMundur(statusRekam.detik * 1000)} · {statusRekam.nama}</span>
              </button>
            )}

            <div className="os-grid-pulse" title="Live Line Telemetry">
              <span className={`os-pulse-dot${iot.terhubung ? " on" : ""}`} />
              <span>
                {iot.dataTerakhir
                  ? `${angkaTeks(iot.dataTerakhir.voltage)} V · ${angkaTeks(iot.dataTerakhir.frequency)} Hz`
                  : "LINE STANDBY"}
              </span>
            </div>

            <div className="os-mobile-actions">
              <button
                type="button"
                className="os-mobile-chip"
                onClick={() => setTampilMqtt(true)}
                aria-label="Konfigurasi MQTT"
              >
                <span className={`mon-dot ${warnaStatus}`} />
                <span>MQTT</span>
              </button>
              <TombolTema className="os-theme-btn" />
              <button
                type="button"
                className="os-mobile-avatar"
                onClick={() => setMenuBuka(true)}
                aria-label="Menu Akun"
              >
                <AvatarProfil
                  nama={namaProfil || pengguna}
                  email={pengguna}
                  foto={fotoProfil}
                  className="header-avatar-mini"
                />
              </button>
            </div>
          </div>
        </header>

        <main className="os-content">
          {tampilFormLokasi ? (
            <div className="kartu os-form-card">
              <div className="kartu-judul">
                <div className="judul-grup">
                  <span className="ikon-kartu" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                      <circle cx="12" cy="10" r="2.5" />
                    </svg>
                  </span>
                  <div>
                    <h2>Node Lokasi Baru</h2>
                    <p className="kecil">Tambahkan titik workshop beserta batas kapasitas meteran.</p>
                  </div>
                </div>
              </div>
              <FormLokasi
                onBatal={() => setTampilFormLokasi(false)}
                onTambah={async (data) => {
                  const hasil = await db.tambahLokasi(data);
                  if (hasil?.ok) {
                    if (hasil.data != null) setIdLokasiDipilih(hasil.data);
                    setTampilFormLokasi(false);
                  }
                  return hasil;
                }}
              />
            </div>
          ) : tampilAkun && admin ? (
            <HalamanAkun
              emailSaatIni={pengguna}
              onKembali={() => setTampilAkun(false)}
            />
          ) : tampilProfil ? (
            <HalamanProfil
              nama={namaProfil || pengguna}
              email={pengguna}
              foto={fotoProfil}
              onSimpan={simpanProfilData}
              onKembali={() => setTampilProfil(false)}
            />
          ) : tab === "data" ? (
            db.loading ? (
              <div className="kartu kosong kartu-kosong-aksi">
                <p>Sinkronisasi data grid dari backend…</p>
              </div>
            ) : db.error ? (
              <div className="kartu kosong kartu-kosong-aksi">
                <p>Gagal memuat data: {db.error}</p>
                <button onClick={() => db.muatUlang(true)}>Coba lagi</button>
              </div>
            ) : !lokasiAktif ? (
              <div className="kartu kosong kartu-kosong-aksi">
                <p>Belum ada lokasi. Klik "+ Lokasi" di bar atas untuk mulai mencatat.</p>
              </div>
            ) : (
              <div className="grid-os">
                <div className="grid-os-top">
                  <RingkasanBeban
                    meteran={meteran}
                    totalDaya={totalDaya}
                    totalDayaMin={totalDayaMin}
                    totalDayaMaks={totalDayaMaks}
                    onUbahBatas={(batas) => db.ubahBatasDaya(meteran.id, batas)}
                  />
                  <PetaLokasi lokasi={lokasiAktif} />
                </div>

                <div className="grid-os-toolbar">
                  <form className="form-baris tambah-ruang" onSubmit={tambahRuang}>
                    <input
                      placeholder="Tambah modul ruang baru, mis. Ruang CNC / Las..."
                      value={namaRuangBaru}
                      onChange={(e) => setNamaRuangBaru(e.target.value)}
                      aria-label="Nama ruang baru"
                    />
                    <button type="submit">Tambah ruang</button>
                  </form>
                  <button className="link bahaya-teks os-hapus-loc" onClick={hapusLokasi}>
                    Hapus node lokasi
                  </button>
                </div>

                {ruangLokasi.length === 0 ? (
                  <div className="kartu kosong">
                    <p>Belum ada ruang di lokasi ini.</p>
                  </div>
                ) : (
                  <div className="grid-os-rooms">
                    {ruangLokasi.map((r) => (
                      <KartuRuang
                        key={r.id}
                        ruang={r}
                        perangkat={perangkatPerRuang[r.id]}
                        totalSemua={totalDaya}
                        totalSemuaMaks={totalDayaMaks}
                        onTambahPerangkat={db.tambahPerangkat}
                        onUbahPerangkat={db.ubahPerangkat}
                        onHapusPerangkat={db.hapusPerangkat}
                        onHapusRuang={db.hapusRuang}
                      />
                    ))}
                  </div>
                )}
              </div>
            )
          ) : null}

          {/* Tetap terpasang agar sesi rekaman tidak terputus saat membuka tab Data */}
          <div style={{ display: subHalaman || tab === "data" ? "none" : undefined }}>
            <DasborIoT
              iot={iot}
              tab={tab === "record" ? "record" : "beranda"}
              onGantiTab={pindahTab}
              daftarPerangkat={daftarPerangkat}
              onSimpan={simpanHasilIoT}
              onJumlahRekam={setJumlahRekam}
              onStatusRekam={setStatusRekam}
              totalDayaInventaris={totalDayaMaks || totalDaya}
              meteranAktif={meteran}
            />
          </div>
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="os-mobile-dock" aria-label="Navigasi Mobile">
        <button
          type="button"
          className={!subHalaman && tab === "beranda" ? "aktif" : ""}
          onClick={() => pindahTab("beranda")}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 12h3l2.5-6 4 12 3-8 2.5 2H22" />
          </svg>
          <span>Monitor</span>
        </button>
        <button
          type="button"
          className={!subHalaman && tab === "record" ? "aktif" : ""}
          onClick={() => pindahTab("record")}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <path d="M7 12h2l2-4 2 8 2-4h2" />
          </svg>
          <span>Record ({jumlahRekam})</span>
        </button>
        <button
          type="button"
          className={!subHalaman && tab === "data" ? "aktif" : ""}
          onClick={() => pindahTab("data")}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m12 3 9 5-9 5-9-5 9-5Z" />
            <path d="m3 12 9 5 9-5" />
            <path d="m3 16 9 5 9-5" />
          </svg>
          <span>Grid Data</span>
        </button>
      </nav>

      <ModalMqtt iot={iot} buka={tampilMqtt} onTutup={() => setTampilMqtt(false)} />

      {menuBuka &&
        createPortal(
          <div
            className="sidebar-latar"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setMenuBuka(false);
            }}
          >
            <aside className="menu-samping" role="menu" aria-label="Menu akun">
              <div className="menu-samping-header">
                <span className="menu-samping-judul">Operator Console</span>
                <button
                  type="button"
                  className="menu-tutup"
                  aria-label="Tutup menu"
                  onClick={() => setMenuBuka(false)}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </div>
              <div className="menu-pengguna">
                <AvatarProfil
                  nama={namaProfil || pengguna}
                  email={pengguna}
                  foto={fotoProfil}
                  className="profil-avatar sidebar-avatar"
                />
                <strong className="sidebar-nama">{namaProfil || pengguna}</strong>
                <span className="kecil sidebar-email">{pengguna}</span>
                <span className="sidebar-peran-pill">{admin ? "Administrator" : "Operator"}</span>
              </div>
              <nav className="menu-samping-isi">
                <button
                  type="button"
                  className="menu-item"
                  role="menuitem"
                  onClick={() => {
                    setTampilProfil(true);
                    setTampilAkun(false);
                    setTampilFormLokasi(false);
                    setMenuBuka(false);
                  }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5 20a7 7 0 0 1 14 0" />
                  </svg>
                  <span>Profil akun</span>
                </button>
                {admin && (
                  <button
                    type="button"
                    className="menu-item"
                    role="menuitem"
                    onClick={() => {
                      setTampilAkun(true);
                      setTampilProfil(false);
                      setTampilFormLokasi(false);
                      setMenuBuka(false);
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 3 5 6v5c0 4.6 2.9 8.4 7 10 4.1-1.6 7-5.4 7-10V6l-7-3Z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                    <span>Kelola akun</span>
                  </button>
                )}
                <button
                  type="button"
                  className="menu-item bahaya"
                  role="menuitem"
                  onClick={keluar}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  <span>Keluar</span>
                </button>
              </nav>
              <div className="menu-samping-kaki">
                Sesi aktif · {admin ? "admin" : "user"}
              </div>
            </aside>
          </div>,
          document.body,
        )}
    </div>
  );
}
