export function sebagaiAngka(nilai) {
  const angka = typeof nilai === "number" ? nilai : Number(nilai);
  return Number.isFinite(angka) ? angka : null;
}

export function telemetriValid(data) {
  if (!data || data.pzem !== true) return false;
  return sebagaiAngka(data.power) !== null;
}

export function rentangDayaIoT(perangkat) {
  if (!perangkat) return { min: 0, maks: 0 };
  const daya = sebagaiAngka(perangkat.daya) ?? 0;
  const min = sebagaiAngka(perangkat.daya_min);
  const maks = sebagaiAngka(perangkat.daya_max);
  if (min === null || maks === null || maks < min) {
    return { min: daya, maks: daya };
  }
  return { min, maks };
}

export function ringkasanSampel(sampel) {
  const bersih = (sampel || [])
    .map((s) => ({
      power: sebagaiAngka(s?.power),
      current: sebagaiAngka(s?.current) ?? 0,
      voltage: sebagaiAngka(s?.voltage) ?? 0,
      pf: sebagaiAngka(s?.pf) ?? 0,
    }))
    .filter((s) => s.power !== null);
  if (!bersih.length) return null;
  const angka = (kunci) => bersih.map((s) => s[kunci]);
  const rata = (nilai) => nilai.reduce((a, b) => a + b, 0) / nilai.length;
  const daya = angka("power");
  return {
    minPower: Math.min(...daya),
    maxPower: Math.max(...daya),
    avgPower: rata(daya),
    minCurrent: Math.min(...angka("current")),
    maxCurrent: Math.max(...angka("current")),
    avgVoltage: rata(angka("voltage")),
    avgPf: rata(angka("pf")),
    sampleCount: bersih.length,
    powerSeries: daya,
  };
}
