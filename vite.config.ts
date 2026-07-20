import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { createServer } from "./server";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const isMobile = mode === "mobile";

  return {
    server: {
      host: "::",
      port: 8080,
      fs: {
        allow: [".", "./client", "./shared", "./public", "./node_modules"],
        deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "server/**"],
      },
    },
    build: {
      outDir: "dist/spa",
      emptyOutDir: true,
      ...(isMobile
        ? {
            rollupOptions: {
              input: path.resolve(__dirname, "index.mobile.html"),
            },
          }
        : {}),
    },
    define: {
      __PLATFORM__: JSON.stringify(isMobile ? "mobile" : "web"),
    },
    plugins: [react(), expressPlugin(), isMobile ? mobileIndexPlugin() : undefined].filter(
      Boolean
    ) as Plugin[],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./client"),
        "@shared": path.resolve(__dirname, "./shared"),
      },
    },
  };
});

/** After mobile build, copy index.mobile.html output to index.html for Capacitor webDir */
function mobileIndexPlugin(): Plugin {
  return {
    name: "mobile-index-rename",
    closeBundle: async () => {
      const fs = await import("fs/promises");
      const outDir = path.resolve(__dirname, "dist/spa");
      const mobileIndex = path.join(outDir, "index.mobile.html");
      const indexHtml = path.join(outDir, "index.html");
      try {
        await fs.access(mobileIndex);
        await fs.copyFile(mobileIndex, indexHtml);
        console.log("[vite] Copied index.mobile.html → index.html for Capacitor");
      } catch {
        // web build or file already named index.html
      }
    },
  };
}

function expressPlugin(): Plugin {
  return {
    name: "express-plugin",
    apply: "serve",
    configureServer(server) {
      const app = createServer();
      server.middlewares.use(app);
    },
  };
}
