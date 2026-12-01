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

/**
 * Mengambil nilai arus rata-rata suatu rekaman (fallback ke titik tengah min-max pada record lama).
 */
export function arusRataRekam(r) {
  const avg = sebagaiAngka(r?.avgCurrent);
  if (avg !== null) return avg;
  const min = sebagaiAngka(r?.minCurrent) ?? 0;
  const max = sebagaiAngka(r?.maxCurrent) ?? 0;
  return (min + max) / 2;
}

/**
 * Mengelompokkan dan mengakumulasikan rekaman per nama perangkat lalu menghitung rata-rata saja.
 */
export function akumulasiPerangkat(daftar = []) {
  const grup = new Map();
  for (const r of daftar) {
    const namaAsli = String(r?.deviceName || "Perangkat").trim() || "Perangkat";
    const kunci = namaAsli.toLowerCase();
    const bobot = Math.max(1, sebagaiAngka(r?.sampleCount) ?? 1);
    const daya = sebagaiAngka(r?.avgPower) ?? 0;
    const arus = arusRataRekam(r);
    const teg = sebagaiAngka(r?.avgVoltage) ?? 0;
    const pf = sebagaiAngka(r?.avgPf) ?? 0;
    const durasi = Math.max(0, sebagaiAngka(r?.durationSec) ?? 0);
    const seri = Array.isArray(r?.powerSeries) ? r.powerSeries : [];

    if (!grup.has(kunci)) {
      grup.set(kunci, {
        id: `acc-${kunci}`,
        deviceName: namaAsli,
        totalSesi: 0,
        totalSampel: 0,
        totalBobot: 0,
        totalDurasi: 0,
        sumPower: 0,
        sumCurrent: 0,
        sumVoltage: 0,
        sumPf: 0,
        lastRecordedAt: r?.recordedAt || "",
        powerSeries: [],
      });
    }
    const item = grup.get(kunci);
    item.totalSesi += 1;
    item.totalSampel += Math.max(0, sebagaiAngka(r?.sampleCount) ?? 0);
    item.totalBobot += bobot;
    item.totalDurasi += durasi;
    item.sumPower += daya * bobot;
    item.sumCurrent += arus * bobot;
    item.sumVoltage += teg * bobot;
    item.sumPf += pf * bobot;
    if (r?.recordedAt && (!item.lastRecordedAt || r.recordedAt > item.lastRecordedAt)) {
      item.lastRecordedAt = r.recordedAt;
    }
    if (seri.length) {
      item.powerSeries = [...item.powerSeries, ...seri].slice(-MAKS_GRAFIK);
    }
  }

  return Array.from(grup.values()).map((g) => ({
    id: g.id,
    deviceName: g.deviceName,
    totalSesi: g.totalSesi,
    sampleCount: g.totalSampel,
    durationSec: g.totalDurasi,
    avgPower: g.sumPower / g.totalBobot,
    avgCurrent: g.sumCurrent / g.totalBobot,
    avgVoltage: g.sumVoltage / g.totalBobot,
    avgPf: g.sumPf / g.totalBobot,
    lastRecordedAt: g.lastRecordedAt,
    powerSeries: g.powerSeries,
  }));
}

/**
 * Mengakumulasikan beberapa perangkat/rekaman terpilih dan menghitung rata-ratanya.
 */
export function akumulasiPilihan(items = []) {
  if (!items.length) return null;
  let totalPower = 0;
  let totalCurrent = 0;
  let sumVoltage = 0;
  let sumPf = 0;
  for (const item of items) {
    totalPower += sebagaiAngka(item?.avgPower) ?? 0;
    totalCurrent += arusRataRekam(item);
    sumVoltage += sebagaiAngka(item?.avgVoltage) ?? 0;
    sumPf += sebagaiAngka(item?.avgPf) ?? 0;
  }
  const n = items.length;
  return {
    count: n,
    totalPower,
    totalCurrent,
    avgPowerPerItem: totalPower / n,
    avgCurrentPerItem: totalCurrent / n,
    avgVoltage: sumVoltage / n,
    avgPf: sumPf / n,
  };
}
