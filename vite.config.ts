import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

function rewriteCookieForLocalProxy(proxyRes: {
  headers: Record<string, string | string[] | undefined>;
}) {
  const sc = proxyRes.headers["set-cookie"];
  if (!sc) return;

  const clean = (cookie: string) => {
    const updated = cookie
      .replace(/;\s*domain=[^;]+/gi, "")
      .replace(/;\s*secure/gi, "")
      .replace(/;\s*samesite=none/gi, "; SameSite=Lax")
      .replace(/;\s*path=[^;]*/gi, "");
    return `${updated}; Path=/`;
  };

  if (Array.isArray(sc)) {
    proxyRes.headers["set-cookie"] = sc.map(clean);
  } else if (typeof sc === "string") {
    proxyRes.headers["set-cookie"] = [clean(sc)];
  }
}

const apiProxy = {
  "/gateway/user": {
    target: "http://172.23.13.54:5133",
    changeOrigin: true,
    secure: false,
    xfwd: true,
    cookieDomainRewrite: "",
    rewrite: (path: string) => path.replace(/^\/gateway\/user/, ""),
    configure: (proxy: {
      on: (
        event: string,
        handler: (proxyRes: {
          headers: Record<string, string | string[] | undefined>;
        }) => void,
      ) => void;
    }) => {
      proxy.on("proxyRes", rewriteCookieForLocalProxy);
    },
  },
  "/gateway/hr": {
    target: "http://172.23.13.54:5111",
    changeOrigin: true,
    secure: false,
    xfwd: true,
    cookieDomainRewrite: "",
    rewrite: (path: string) => path.replace(/^\/gateway\/hr/, ""),
    configure: (proxy: {
      on: (
        event: string,
        handler: (proxyRes: {
          headers: Record<string, string | string[] | undefined>;
        }) => void,
      ) => void;
    }) => {
      proxy.on("proxyRes", rewriteCookieForLocalProxy);
    },
  },
  "/api": {
    target: "http://172.23.13.54:8181",
    changeOrigin: true,
    secure: false,
    xfwd: true,
    cookieDomainRewrite: "",
    configure: (proxy: {
      on: (
        event: string,
        handler: (proxyRes: {
          headers: Record<string, string | string[] | undefined>;
        }) => void,
      ) => void;
    }) => {
      proxy.on("proxyRes", rewriteCookieForLocalProxy);
    },
  },
  "/_proxy_prod": {
    target: "http://172.23.13.54:8181",
    changeOrigin: true,
    secure: false,
    xfwd: true,
    cookieDomainRewrite: "",
    rewrite: (path: string) => path.replace(/^\/_proxy_prod/, ""),
    configure: (proxy: {
      on: (
        event: string,
        handler: (proxyRes: {
          headers: Record<string, string | string[] | undefined>;
        }) => void,
      ) => void;
    }) => {
      proxy.on("proxyRes", rewriteCookieForLocalProxy);
    },
  },
};

export default defineConfig({
  base: "/",
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    host: "172.23.13.226",
    port: 5176,
    strictPort: true,
    proxy: apiProxy,
  },
  preview: {
    host: "172.23.13.226",
    port: 5176,
    strictPort: true,
    proxy: apiProxy,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "vendor-react": ["react", "react-dom", "react-router-dom"],
          "vendor-antd": ["antd", "@ant-design/icons"],
          "vendor-recharts": ["recharts"],
          "vendor-xlsx": ["xlsx"],
        },
      },
    },
  },
});
