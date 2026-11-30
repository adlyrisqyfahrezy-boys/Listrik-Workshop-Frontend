import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import * as mqttIot from "../lib/mqttIot.js";
import { konfirmasi } from "../lib/notifikasi.js";

export default function ModalMqtt({ iot, buka, onTutup }) {
  const [form, setForm] = useState(iot.konfigurasi);
  const [ingat, setIngat] = useState(() => mqttIot.konfigurasiTersimpan());
  const [lihatPass, setLihatPass] = useState(false);

  useEffect(() => {
    if (!buka) return;
    setForm(iot.konfigurasi);
    setIngat(mqttIot.konfigurasiTersimpan());
    setLihatPass(false);
  }, [buka, iot.konfigurasi]);

  if (!buka) return null;

  const ubah = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const simpan = (e) => {
    e.preventDefault();
    const cfg = {
      ...form,
      host: form.host.trim(),
      port: String(form.port).trim(),
      path: form.path.trim(),
      topic: form.topic.trim() || "kwh",
      username: form.username.trim(),
    };
    mqttIot.simpanKonfigurasi(cfg, ingat);
    iot.hubungkan(cfg);
    onTutup();
  };

  const hapusTersimpan = async () => {
    const ya = await konfirmasi({
      judul: "Hapus kredensial tersimpan?",
      teks: "Kredensial MQTT yang tersimpan di browser ini akan dihapus.",
      labelYa: "Ya, hapus",
    });
    if (!ya) return;
    mqttIot.hapusKonfigurasi();
    setForm(mqttIot.ambilKonfigurasi());
    setIngat(false);
  };

  const peringatanCampuran =
    typeof window !== "undefined" &&
    window.location.protocol === "https:" &&
    form.protocol === "ws";

  return createPortal(
    <div
      className="mon-modal-latar"
      onMouseDown={(e) => e.target === e.currentTarget && onTutup()}
    >
      <div className="mon-modal-kartu" role="dialog" aria-modal="true" aria-label="Konfigurasi MQTT">
        <div className="mon-modal-header">
          <h2>Konfigurasi Auth MQTT</h2>
          <button type="button" className="mon-tutup" onClick={onTutup}>
            Tutup
          </button>
        </div>
        <form className="mon-modal-isi" onSubmit={simpan}>
          {peringatanCampuran && (
            <p className="mon-alert warning" style={{ margin: 0, cursor: "default" }}>
              Halaman dibuka lewat HTTPS. Gunakan <strong>wss://</strong> atau buka lewat http:// / lokal.
            </p>
          )}

          <div className="mon-bentuk-tiga">
            <label>
              <span className="mon-label">Protokol</span>
              <select className="mon-input-lebar" name="protocol" value={form.protocol} onChange={ubah}>
                <option value="ws">ws://</option>
                <option value="wss">wss://</option>
              </select>
            </label>
            <label className="mon-span-dua">
              <span className="mon-label">Hostname</span>
              <input className="mon-input-lebar" name="host" required value={form.host} onChange={ubah} />
            </label>
          </div>

          <div className="mon-bentuk-tiga">
            <label>
              <span className="mon-label">Port WS</span>
              <input
                className="mon-input-lebar"
                name="port"
                type="number"
                required
                value={form.port}
                onChange={ubah}
              />
            </label>
            <label>
              <span className="mon-label">Path</span>
              <input
                className="mon-input-lebar"
                name="path"
                placeholder="/mqtt"
                value={form.path}
                onChange={ubah}
              />
            </label>
            <label>
              <span className="mon-label">Topic</span>
              <input className="mon-input-lebar" name="topic" required value={form.topic} onChange={ubah} />
            </label>
          </div>

          <label>
            <span className="mon-label">Username</span>
            <input
              className="mon-input-lebar"
              name="username"
              autoComplete="username"
              placeholder="Masukkan username"
              value={form.username}
              onChange={ubah}
            />
          </label>

          <label>
            <span className="mon-label">Password</span>
            <span className="mon-password">
              <input
                className="mon-input-lebar"
                name="password"
                type={lihatPass ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Masukkan password"
                value={form.password}
                onChange={ubah}
              />
              <button type="button" onClick={() => setLihatPass((nilai) => !nilai)}>
                {lihatPass ? "Tutup" : "Lihat"}
              </button>
            </span>
          </label>

          <div className="mon-ingat">
            <label className="mon-checkbox">
              <input
                type="checkbox"
                checked={ingat}
                onChange={(e) => setIngat(e.target.checked)}
              />
              <span>Remember credential</span>
            </label>
            {ingat && (
              <button type="button" className="mon-tautan bahaya" onClick={hapusTersimpan}>
                Hapus tersimpan
              </button>
            )}
          </div>

          <div className="mon-aksi-form">
            <button type="submit" className="mon-tombol-hitam">
              Connect
            </button>
            {iot.status !== "terputus" && (
              <button type="button" className="mon-tombol-pinggir" onClick={() => { iot.putus(); onTutup(); }}>
                Disconnect
              </button>
            )}
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
