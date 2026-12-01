import os from "node:os";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const PORTA_BACKEND = 8000;

function ipLaptop() {
  const alamat = Object.entries(os.networkInterfaces())
    .filter(([nama]) => !/docker|veth|br-|virbr|vmware|virtualbox|tailscale|wireguard|wsl|hyper-v/i.test(nama))
    .flatMap(([, daftar]) => daftar || [])
    .filter((item) => item.family === "IPv4" && !item.internal)
    .map((item) => item.address);

  const jaringan = alamat.find((item) =>
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(item),
  );
  return jaringan || alamat[0] || "127.0.0.1";
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const ip = ipLaptop();
  const target = (
    env.VITE_BACKEND_URL ||
    env.VITE_API_TARGET ||
    env.BACKEND_URL ||
    `http://${ip}:${PORTA_BACKEND}`
  ).replace(/\/+$/, "");

  console.log(`[backend] target otomatis: ${target}`);

  const proxy = {
    "/api": {
      target,
      changeOrigin: true,
      proxyTimeout: 15000,
      configure: (proxyServer) => {
        proxyServer.on("error", (err, req, res) => {
          console.error(
            `[proxy] ${req.method} ${req.url} -> ${target} gagal: ${err.message}`,
          );
          if (res && !res.headersSent && !res.writableEnded && res.writeHead) {
            res.writeHead(502, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                message: `Backend tidak dapat dihubungi di ${target}. IP laptop terdeteksi: ${ip}. Pastikan server backend berjalan di port ${PORTA_BACKEND} dan terbuka untuk jaringan ini.`,
              }),
            );
          }
        });
      },
    },
  };

  return {
    plugins: [react()],
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      proxy,
    },
    preview: { proxy },
  };
});
