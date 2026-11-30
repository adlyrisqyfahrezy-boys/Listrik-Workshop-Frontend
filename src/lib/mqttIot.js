import mqtt from "mqtt";

const KUNCI = "listrik_workshop_mqtt_v1";

const BAWAAN = {
  protocol: typeof window !== "undefined" && window.location.protocol === "https:" ? "wss" : "ws",
  host: import.meta.env.VITE_MQTT_HOST || "103.197.188.199",
  port: import.meta.env.VITE_MQTT_WS_PORT || "9001",
  path: import.meta.env.VITE_MQTT_PATH || "",
  topic: import.meta.env.VITE_MQTT_TOPIC || "kwh",
  username: import.meta.env.VITE_MQTT_USER || "",
  password: import.meta.env.VITE_MQTT_PASS || "",
};

export function ambilKonfigurasi() {
  try {
    const tersimpan = localStorage.getItem(KUNCI);
    return tersimpan ? { ...BAWAAN, ...JSON.parse(tersimpan) } : { ...BAWAAN };
  } catch {
    return { ...BAWAAN };
  }
}

export function konfigurasiTersimpan() {
  try {
    return Boolean(localStorage.getItem(KUNCI));
  } catch {
    return false;
  }
}

export function simpanKonfigurasi(konfigurasi, ingat = true) {
  try {
    if (ingat) localStorage.setItem(KUNCI, JSON.stringify(konfigurasi));
    else localStorage.removeItem(KUNCI);
  } catch {
    return;
  }
}

export function hapusKonfigurasi() {
  localStorage.removeItem(KUNCI);
}

export function kirimPerintah(klien, konfigurasi, perintah) {
  if (!klien || !klien.connected) return false;
  const topik = `${String(konfigurasi.topic || "kwh").replace(/\/+$/, "")}/cmd`;
  klien.publish(topik, perintah);
  return true;
}

export function urlBroker(konfigurasi) {
  const path = String(konfigurasi.path || "").trim().replace(/^\/?/, "/").replace(/\/$/, "");
  return `${konfigurasi.protocol || "ws"}://${konfigurasi.host}:${konfigurasi.port}${path === "/" ? "" : path}`;
}

export function hubungkanIoT(konfigurasi, { padaData, padaStatus }) {
  const topik = String(konfigurasi.topic || "kwh").replace(/\/+$/, "");
  const klien = mqtt.connect(urlBroker(konfigurasi), {
    clientId: `listrik-workshop-${Math.random().toString(16).slice(2, 10)}`,
    username: konfigurasi.username || undefined,
    password: konfigurasi.password || undefined,
    clean: true,
    connectTimeout: 8000,
    reconnectPeriod: 4000,
  });

  klien.on("connect", () => {
    padaStatus("terhubung");
    klien.subscribe([topik, `${topik}/status`]);
  });
  klien.on("reconnect", () => padaStatus("menghubungkan"));
  klien.on("close", () => padaStatus("terputus"));
  klien.on("error", (err) => padaStatus("error", err?.message || "Koneksi MQTT gagal."));
  klien.on("message", (topikPesan, pesan) => {
    if (topikPesan === `${topik}/status`) {
      padaStatus("alat", pesan.toString().trim().toLowerCase() === "online" ? "Online" : "Offline");
      return;
    }
    if (topikPesan !== topik) return;
    try {
      padaData(JSON.parse(pesan.toString()));
    } catch {
      return;
    }
  });

  return klien;
}
