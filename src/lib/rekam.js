export const KUNCI_REKAM = "kwh_appliance_records_v1";
export const KUNCI_TARIF = "kwh_tariff_rp_v1";
export const DURASI_REKAM = 60_000;
export const MAKS_GRAFIK = 60;
export const AMBANG_BAWAN = 2;

export function sebagaiAngka(nilai) {
  const angka = typeof nilai === "number" ? nilai : Number(nilai);
  return Number.isFinite(angka) ? angka : null;
}

export function angkaTeks(nilai, desimal = 1) {
  const angka = sebagaiAngka(nilai);
  return angka === null ? "--" : angka.toFixed(desimal);
}

export function dayaTerbaca(data, ambang = AMBANG_BAWAN) {
  if (!data || data.pzem !== true) return false;
  const daya = sebagaiAngka(data.power);
  return daya !== null && daya >= ambang;
}

export function ambilSampel(data) {
  const nilai = (kunci) => sebagaiAngka(data?.[kunci]) ?? 0;
  return {
    power: nilai("power"),
    current: nilai("current"),
    voltage: nilai("voltage"),
    pf: nilai("pf"),
    energy: nilai("energy"),
    frequency: nilai("frequency"),
    ts: Date.now(),
  };
}

export function muatRekam() {
  try {
    const mentah = localStorage.getItem(KUNCI_REKAM);
    const isi = mentah ? JSON.parse(mentah) : [];
    return Array.isArray(isi) ? isi : [];
  } catch {
    return [];
  }
}

export function simpanRekam(daftar) {
  try {
    localStorage.setItem(KUNCI_REKAM, JSON.stringify(daftar));
  } catch {
    return;
  }
}

export function ambilTarif() {
  const tarif = sebagaiAngka(localStorage.getItem(KUNCI_TARIF));
  return tarif !== null && tarif > 0 ? tarif : 1445;
}

export function simpanTarif(nilai) {
  try {
    localStorage.setItem(KUNCI_TARIF, String(nilai));
  } catch {
    return;
  }
}

export function buatRekam(sampel, { nama, durasiDetik }) {
  const bersih = sampel.filter((s) => sebagaiAngka(s.power) !== null);
  const rata = (kunci) =>
    bersih.reduce((jumlah, s) => jumlah + (sebagaiAngka(s[kunci]) ?? 0), 0) / bersih.length;
  const daya = bersih.map((s) => sebagaiAngka(s.power));
  const arus = bersih.map((s) => sebagaiAngka(s.current) ?? 0);
  const tegangan = bersih.map((s) => sebagaiAngka(s.voltage) ?? 0);
  return {
    id: `rec-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    deviceName: nama,
    recordedAt: new Date().toISOString(),
    durationSec: durasiDetik,
    sampleCount: bersih.length,
    minPower: Math.min(...daya),
    maxPower: Math.max(...daya),
    avgPower: rata("power"),
    minCurrent: Math.min(...arus),
    maxCurrent: Math.max(...arus),
    avgCurrent: rata("current"),
    minVoltage: Math.min(...tegangan),
    maxVoltage: Math.max(...tegangan),
    avgVoltage: rata("voltage"),
    avgPf: rata("pf"),
    powerSeries: daya,
    currentSeries: arus,
    voltageSeries: tegangan,
  };
}

export function teksRentang(min, maks, satuan = "W", desimal = 1) {
  const minimum = sebagaiAngka(min) ?? 0;
  const maksimum = sebagaiAngka(maks) ?? 0;
  const toleransi = desimal >= 2 ? 0.005 : 0.05;
  if (Math.abs(maksimum - minimum) < toleransi) return `${minimum.toFixed(desimal)} ${satuan}`;
  return `${minimum.toFixed(desimal)} – ${maksimum.toFixed(desimal)} ${satuan}`;
}

export function hitungMundur(ms) {
  const detik = Math.max(0, Math.ceil(ms / 1000));
  const menit = Math.floor(detik / 60);
  return `${String(menit).padStart(2, "0")}:${String(detik % 60).padStart(2, "0")}`;
}

export function titikGrafik(series, tinggi) {
  const nilai = Array.isArray(series) ? series.filter((n) => sebagaiAngka(n) !== null) : [];
  if (!nilai.length) return { garis: "", area: "", min: null, maks: null, koordinat: [] };
  const minimum = Math.min(...nilai);
  const maksimum = Math.max(...nilai);
  const rentang = maksimum - minimum || 1;
  const ruang = tinggi - 20;
  const koordinat = nilai.map((n, indeks) => {
    const x = nilai.length === 1 ? 300 : (indeks / (nilai.length - 1)) * 600;
    const y = 10 + ruang - ((n - minimum) / rentang) * ruang;
    return { x, y, v: n };
  });
  const titik = koordinat.map((k) => `${k.x.toFixed(1)},${k.y.toFixed(1)}`);
  return {
    garis: titik.join(" "),
    area: titik.length > 1 ? `0,${tinggi} ${titik.join(" ")} 600,${tinggi}` : "",
    min: minimum,
    maks: maksimum,
    koordinat,
  };
}

/**
 * Menghasilkan path SVG kurva halus (Catmull-Rom -> Cubic Bezier) agar gelombang tidak kaku.
 */
export function jalurKurvaHalus(series, lebar = 220, tinggi = 44, padY = 5) {
  const nilai = Array.isArray(series) ? series.filter((n) => sebagaiAngka(n) !== null) : [];
  if (nilai.length < 2) return { garis: "", area: "" };
  const min = Math.min(...nilai);
  const maks = Math.max(...nilai);
  const rentang = maks - min || 1;
  const ruang = Math.max(4, tinggi - padY * 2);
  const pts = nilai.map((n, i) => ({
    x: (i / (nilai.length - 1)) * lebar,
    y: padY + ruang - ((n - min) / rentang) * ruang,
  }));

  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  const area = `${d} L ${pts[pts.length - 1].x.toFixed(2)} ${tinggi} L ${pts[0].x.toFixed(2)} ${tinggi} Z`;
  return { garis: d, area };
}

export function tanggalTeks(iso) {
  const tanggal = new Date(iso);
  if (Number.isNaN(tanggal.getTime())) return "-";
  return tanggal.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function eksporCsv(daftar) {
  if (!daftar.length) return;
  const kepala =
    "Waktu,Nama Alat,Watt Min,Watt Max,Watt Rata-rata,Arus Min,Arus Max,Tegangan,PF,Durasi (detik),Sampel";
  const baris = daftar.map((r) =>
    [
      new Date(r.recordedAt).toISOString(),
      `"${String(r.deviceName).replace(/"/g, '""')}"`,
      sebagaiAngka(r.minPower)?.toFixed(1) ?? "0.0",
      sebagaiAngka(r.maxPower)?.toFixed(1) ?? "0.0",
      sebagaiAngka(r.avgPower)?.toFixed(1) ?? "0.0",
      sebagaiAngka(r.minCurrent)?.toFixed(2) ?? "0.00",
      sebagaiAngka(r.maxCurrent)?.toFixed(2) ?? "0.00",
      sebagaiAngka(r.avgVoltage)?.toFixed(1) ?? "0.0",
      sebagaiAngka(r.avgPf)?.toFixed(2) ?? "0.00",
      r.durationSec,
      r.sampleCount,
    ].join(","),
  );
  const blob = new Blob([[kepala, ...baris].join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const tautan = document.createElement("a");
  tautan.href = url;
  tautan.download = `record-kwh-${new Date().toISOString().slice(0, 10)}.csv`;
  tautan.click();
  URL.revokeObjectURL(url);
}
