import { useCallback, useEffect, useRef, useState } from "react";
import * as api from "../lib/api.js";
import { sukses, gagal } from "../lib/notifikasi.js";
import { rentangDayaIoT } from "../lib/iot.js";

const KOSONG = { lokasi: [], meteran: [], ruang: [], perangkat: [] };

export function useInventory(aktif = true, onSesiHabis = () => {}) {
  const [data, setData] = useState(KOSONG);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [aksiError, setAksiError] = useState(null);
  const sesiHabisRef = useRef(onSesiHabis);
  const sudahMuatRef = useRef(false);

  useEffect(() => {
    sesiHabisRef.current = onSesiHabis;
  }, [onSesiHabis]);

  const muatUlang = useCallback(async (tampilLoading = false) => {
    if (!api.ambilToken()) return;
    if (tampilLoading) setLoading(true);
    setError(null);
    try {
      const isi = await api.ambilInventaris();
      setData({
        ...isi,
        perangkat: isi.perangkat.map((p) => {
          const { min, maks } = rentangDayaIoT(p);
          const jumlah = Number(p.jumlah ?? 1) || 1;
          return {
            ...p,
            daya_min: min,
            daya_max: maks,
            total_min: jumlah * min,
            total_max: jumlah * maks,
          };
        }),
      });
    } catch (e) {
      if (e instanceof api.SesiHabisError) {
        setData(KOSONG);
        sesiHabisRef.current();
        return;
      }
      setError(e.message || "Gagal memuat data dari backend.");
    } finally {
      if (tampilLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!aktif) {
      sudahMuatRef.current = false;
      setData(KOSONG);
      setError(null);
      setAksiError(null);
      return;
    }
    if (!api.ambilToken()) {
      sudahMuatRef.current = false;
      return;
    }
    if (sudahMuatRef.current) return;
    sudahMuatRef.current = true;
    muatUlang(true);
  }, [aktif, muatUlang]);

  const jalankan = useCallback(
    async (operasi, pesanSukses) => {
      setAksiError(null);
      try {
        const hasil = await operasi();
        await muatUlang();
        if (pesanSukses) sukses(pesanSukses);
        return { ok: true, data: hasil };
      } catch (e) {
        if (e instanceof api.SesiHabisError) {
          sesiHabisRef.current();
          return null;
        }
        const pesan = e.message || "Gagal menyimpan perubahan ke backend.";
        setAksiError(pesan);
        gagal(pesan);
        return null;
      }
    },
    [muatUlang]
  );

  const tambahLokasi = (form) =>
    jalankan(() => api.tambahLokasi(form), "Lokasi berhasil ditambahkan.");
  const ubahBatasDaya = (id, batas) =>
    jalankan(() => api.ubahBatasDaya(id, batas), "Batas daya berhasil diperbarui.");
  const hapusLokasi = (id) =>
    jalankan(() => api.hapusLokasi(id), "Lokasi berhasil dihapus.");
  const tambahRuang = (nama_ruang, id_lokasi) =>
    jalankan(() => api.tambahRuang({ nama_ruang, id_lokasi }), "Ruang berhasil ditambahkan.");
  const hapusRuang = (id) =>
    jalankan(() => api.hapusRuang(id), "Ruang berhasil dihapus.");
  const tambahPerangkat = (form) =>
    jalankan(() => api.tambahPerangkat(form), "Perangkat berhasil ditambahkan.");
  const ubahPerangkat = (id, form) =>
    jalankan(() => api.ubahPerangkat(id, form), "Perangkat berhasil diperbarui.");
  const hapusPerangkat = (id) =>
    jalankan(() => api.hapusPerangkat(id), "Perangkat berhasil dihapus.");

  return {
    ...data,
    loading,
    error,
    aksiError,
    muatUlang,
    tambahLokasi,
    ubahBatasDaya,
    hapusLokasi,
    tambahRuang,
    hapusRuang,
    tambahPerangkat,
    ubahPerangkat,
    hapusPerangkat,
  };
}
