import { useCallback, useEffect, useRef, useState } from "react";
import * as mqttIot from "../lib/mqttIot.js";

export function useIoT(aktif = true) {
  const [konfigurasi, setKonfigurasi] = useState(() => mqttIot.ambilKonfigurasi());
  const [status, setStatus] = useState("terputus");
  const [statusAlat, setStatusAlat] = useState("");
  const [error, setError] = useState("");
  const [telemetri, setTelemetri] = useState(null);
  const [dataTerakhir, setDataTerakhir] = useState(null);
  const [relay, setRelay] = useState(null);
  const klienRef = useRef(null);
  const sesiRef = useRef(0);
  const gagalRef = useRef(false);

  const putus = useCallback(() => {
    sesiRef.current += 1;
    if (klienRef.current) {
      klienRef.current.end(true);
      klienRef.current = null;
    }
    setStatus("terputus");
    setStatusAlat("");
    setTelemetri(null);
    setDataTerakhir(null);
    setRelay(null);
    setError("");
  }, []);

  const hubungkan = useCallback(
    (cfg) => {
      putus();
      const idSesi = sesiRef.current;
      gagalRef.current = false;
      const bersih = { ...cfg };
      setKonfigurasi(bersih);
      setStatus("menghubungkan");
      klienRef.current = mqttIot.hubungkanIoT(bersih, {
        padaData: (data) => {
          if (sesiRef.current !== idSesi) return;
          setTelemetri(data);
          setDataTerakhir(data);
          if (typeof data?.relay === "boolean") setRelay(data.relay);
        },
        padaStatus: (nilai, info) => {
          if (sesiRef.current !== idSesi) return;
          if (nilai === "alat") {
            setStatusAlat(info);
            return;
          }
          if (nilai === "terhubung") {
            gagalRef.current = false;
            setStatus("terhubung");
            setError("");
            return;
          }
          if (nilai === "error") {
            gagalRef.current = true;
            setStatus("error");
            setError(info || "Koneksi MQTT gagal.");
            return;
          }
          if (gagalRef.current) return;
          setStatus(nilai === "menghubungkan" ? "menghubungkan" : "terputus");
        },
      });
    },
    [putus],
  );

  const kirimPerintah = useCallback(
    (perintah) => mqttIot.kirimPerintah(klienRef.current, konfigurasi, perintah),
    [konfigurasi],
  );

  const hapus = useCallback(() => {
    mqttIot.hapusKonfigurasi();
    setKonfigurasi(mqttIot.ambilKonfigurasi());
    putus();
  }, [putus]);

  useEffect(() => {
    if (!aktif) return;
    hubungkan(mqttIot.ambilKonfigurasi());
    return () => putus();
  }, [aktif, hubungkan, putus]);

  return {
    konfigurasi,
    status,
    statusAlat,
    error,
    telemetri,
    dataTerakhir,
    relay,
    terhubung: status === "terhubung",
    hubungkan,
    kirimPerintah,
    putus,
    hapus,
  };
}
