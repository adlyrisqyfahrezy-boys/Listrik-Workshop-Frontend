import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const TARGET_BAWAAN = "http://192.168.1.251:8000";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const target = (
    env.VITE_BACKEND_URL ||
    env.VITE_API_TARGET ||
    env.VITE_API_URL ||
    env.BACKEND_URL ||
    TARGET_BAWAAN
  ).replace(/\/+$/, "");

  const proxy = {
    "/api": {
      target,
      changeOrigin: true,
      proxyTimeout: 15000,
      rewrite: (path) => path.replace(/^\/api/, ""),
      configure: (proxyServer) => {
        proxyServer.on("error", (err, req, res) => {
          console.error(
            `[proxy] ${req.method} ${req.url} -> ${target} gagal: ${err.message}`,
          );
          if (res && !res.headersSent && !res.writableEnded && res.writeHead) {
            res.writeHead(502, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                message: `Backend tidak dapat dihubungi di ${target}. Periksa nilai VITE_BACKEND_URL dan pastikan server backend berjalan serta port-nya terbuka untuk jaringan ini.`,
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
