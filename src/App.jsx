import { useEffect, useMemo, useState } from "react";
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
import * as api from "./lib/api.js";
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

  // Lokasi aktif: yang dipilih user, atau lokasi pertama kalau belum memilih.
  const lokasiAktif =
    db.lokasi.find((l) => l.id === idLokasiDipilih) ?? db.lokasi[0] ?? null;

  // Semua data turunan dihitung dari lokasi aktif.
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

  const daftarPerangkat = ruangLokasi.flatMap((r) =>
    (perangkatPerRuang[r.id] || []).map((p) => ({
      id: p.id,
      nama: p.nama_perangkat,
      ruang: r.nama_ruang,
      jumlah: p.jumlah,
    })),
  );

  const simpanHasilIoT = async (id, hasil) => {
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
  };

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

  // Pulihkan detail pengguna dari token yang tersimpan saat halaman dimuat ulang.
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
    terhubung: "Terhubung",
    menghubungkan: "Connecting...",
    terputus: "Disconnected",
    error: "Disconnected",
  }[iot.status] ?? iot.status;
  const warnaStatus =
    iot.status === "terhubung"
      ? "hijau"
      : iot.status === "terputus" || iot.status === "error"
        ? "merah"
        : "kuning";

  return (
    <div className="monitor">
      <header className="mon-header">
        <div className="mon-header-dalam">
          <div className="mon-brand">
            <span className="mon-brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
              </svg>
            </span>
            <span className="mon-brand-nama">KWh Monitor</span>
            <span className="mon-device">
              {iot.statusAlat ? `Alat: ${iot.statusAlat}` : "Alat: --"}
            </span>
          </div>

          <nav className="mon-tab" aria-label="Mode Halaman">
            <button
              type="button"
              className={tab === "beranda" ? "aktif" : ""}
              onClick={() => setTab("beranda")}
            >
              Beranda
            </button>
            <button
              type="button"
              className={tab === "record" ? "aktif" : ""}
              onClick={() => setTab("record")}
            >
              Record <span className="mon-jumlah">({jumlahRekam})</span>
            </button>
            <button
              type="button"
              className={tab === "data" ? "aktif" : ""}
              onClick={() => setTab("data")}
            >
              Data
            </button>
          </nav>

          <div className="mon-header-kanan">
            <button
              type="button"
              className="mon-relay"
              disabled={!iot.terhubung}
              onClick={() => iot.kirimPerintah(iot.relay ? "RELAY_OFF" : "RELAY_ON")}
            >
              Relay: {iot.relay === null ? "--" : iot.relay ? "ON" : "OFF"}
            </button>
            <button type="button" className="mon-mqtt" onClick={() => setTampilMqtt(true)}>
              <span className={`mon-dot ${warnaStatus}`} />
              {labelStatus}
            </button>
            <div className={`header-menu${menuBuka ? " terbuka" : ""}`}>
              <button
                type="button"
                className="menu-hamburger"
                aria-label={menuBuka ? "Tutup menu akun" : "Buka menu akun"}
                aria-expanded={menuBuka}
                aria-haspopup="menu"
                onClick={() => setMenuBuka((buka) => !buka)}
              >
                <span className="hamburger-garis" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="mon-lokasi-bar">
          {db.lokasi.length > 0 && (
            <PemilihLokasi
              lokasi={db.lokasi}
              aktif={lokasiAktif}
              onPilih={setIdLokasiDipilih}
            />
          )}
          <button type="button" onClick={() => setTampilFormLokasi(true)}>
            + Lokasi
          </button>
        </div>
      </header>

      <main className="mon-main">
        {tampilFormLokasi ? (
          <div className="kartu">
            <div className="kartu-judul">
              <h2>Lokasi baru</h2>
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
        ) : tab === "data" && db.loading ? (
          <div className="kartu kosong">
            <p>Memuat data dari backend…</p>
          </div>
        ) : tab === "data" && db.error ? (
          <div className="kartu kosong">
            <p>Gagal memuat data: {db.error}</p>
            <button onClick={() => db.muatUlang(true)}>Coba lagi</button>
          </div>
        ) : tab === "data" && !lokasiAktif ? (
          <div className="kartu kosong">
            <p>Belum ada lokasi. Klik "+ Lokasi" untuk mulai mencatat.</p>
          </div>
        ) : tab === "data" ? (
          <div className="grid">
            <div className="kolom-samping">
              <RingkasanBeban
                meteran={meteran}
                totalDaya={totalDaya}
                totalDayaMin={totalDayaMin}
                totalDayaMaks={totalDayaMaks}
                onUbahBatas={(batas) => db.ubahBatasDaya(meteran.id, batas)}
              />
              <PetaLokasi lokasi={lokasiAktif} />
              <button className="link bahaya-teks" onClick={hapusLokasi}>
                Hapus lokasi ini
              </button>
            </div>

            <div className="kolom-utama">
              <form className="form-baris tambah-ruang" onSubmit={tambahRuang}>
                <input
                  placeholder="Nama ruang baru, mis. Ruang Cat"
                  value={namaRuangBaru}
                  onChange={(e) => setNamaRuangBaru(e.target.value)}
                  aria-label="Nama ruang baru"
                />
                <button type="submit">Tambah ruang</button>
              </form>

              {ruangLokasi.length === 0 ? (
                <div className="kartu kosong">
                  <p>Belum ada ruang di lokasi ini.</p>
                </div>
              ) : (
                ruangLokasi.map((r) => (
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
                ))
              )}
            </div>
          </div>
        ) : (
          <DasborIoT
            iot={iot}
            tab={tab}
            onGantiTab={setTab}
            daftarPerangkat={daftarPerangkat}
            onSimpan={simpanHasilIoT}
            onJumlahRekam={setJumlahRekam}
          />
        )}
      </main>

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
                <span className="menu-samping-judul">Menu akun</span>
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
              </div>
              <nav className="menu-samping-isi">
                <button
                  type="button"
                  className="menu-item"
                  role="menuitem"
                  onClick={() => {
                    setTampilProfil(true);
                    setMenuBuka(false);
                  }}
                >
                  Profil akun
                </button>
                {admin && (
                  <button
                    type="button"
                    className="menu-item"
                    role="menuitem"
                    onClick={() => {
                      setTampilAkun(true);
                      setTampilProfil(false);
                      setMenuBuka(false);
                    }}
                  >
                    Kelola akun
                  </button>
                )}
                <button
                  type="button"
                  className="menu-item bahaya"
                  role="menuitem"
                  onClick={keluar}
                >
                  Keluar
                </button>
              </nav>
              <div className="menu-samping-kaki">
                Masuk sebagai {admin ? "admin" : "user"}
              </div>
            </aside>
          </div>,
          document.body,
        )}
    </div>
  );
}
