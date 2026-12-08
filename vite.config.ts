import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv } from "vite";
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

interface ProxyTargets {
  gateway?: string;
  user: string;
  hr: string;
  qlsx: string;
}

function buildApiProxy(
  allowInsecureCookieRewrite: boolean,
  targets: ProxyTargets,
) {
  const attachCookieRewrite = allowInsecureCookieRewrite
    ? {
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
      }
    : {};

  const useGateway = Boolean(targets.gateway);
  const userTarget = targets.gateway || targets.user;
  const hrTarget = targets.gateway || targets.hr;
  const qlsxTarget = targets.gateway || targets.qlsx;

  return {
    "/gateway/user": {
      target: userTarget,
      changeOrigin: true,
      secure: !allowInsecureCookieRewrite,
      xfwd: true,
      ...(useGateway
        ? {}
        : { rewrite: (path: string) => path.replace(/^\/gateway\/user/, "") }),
      ...attachCookieRewrite,
    },
    "/gateway/hr": {
      target: hrTarget,
      changeOrigin: true,
      secure: !allowInsecureCookieRewrite,
      xfwd: true,
      ...(useGateway
        ? {}
        : { rewrite: (path: string) => path.replace(/^\/gateway\/hr/, "") }),
      ...attachCookieRewrite,
    },
    "/api": {
      target: qlsxTarget,
      changeOrigin: true,
      secure: !allowInsecureCookieRewrite,
      xfwd: true,
      ...attachCookieRewrite,
    },
    "/_proxy_prod": {
      target: qlsxTarget,
      changeOrigin: true,
      secure: !allowInsecureCookieRewrite,
      xfwd: true,
      rewrite: (path: string) => path.replace(/^\/_proxy_prod/, ""),
      ...attachCookieRewrite,
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const devHost = env.VITE_DEV_HOST || process.env.VITE_DEV_HOST || "127.0.0.1";
  const gatewayTarget =
    env.VITE_PROXY_GATEWAY_TARGET ||
    process.env.VITE_PROXY_GATEWAY_TARGET ||
    "";
  const targets: ProxyTargets = {
    gateway: gatewayTarget || undefined,
    user:
      env.VITE_PROXY_USER_TARGET ||
      process.env.VITE_PROXY_USER_TARGET ||
      "http://localhost:5133",
    hr:
      env.VITE_PROXY_HR_TARGET ||
      process.env.VITE_PROXY_HR_TARGET ||
      "http://localhost:5111",
    qlsx:
      env.VITE_PROXY_QLSX_TARGET ||
      process.env.VITE_PROXY_QLSX_TARGET ||
      "http://localhost:8181",
  };

  return {
    base: "/",
    plugins: [react()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      host: devHost,
      port: 5176,
      strictPort: true,
      proxy: buildApiProxy(true, targets),
    },
    preview: {
      host: devHost,
      port: 5176,
      strictPort: true,
      proxy: buildApiProxy(false, targets),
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
  };
});
