import React, { useEffect } from "react";
import { App as AntdApp, ConfigProvider } from "antd";
import viVN from "antd/locale/vi_VN";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import dayjs from "dayjs";
import "dayjs/locale/vi";
import { antdTheme } from "@/theme/antdTheme";
import { router } from "@/app/router";
import { registerHardLogoutHandler } from "@/services/api/userApiClient";
import { useAuthStore } from "@/stores/authStore";

dayjs.locale("vi");

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export const App: React.FC = () => {
  useEffect(() => {
    registerHardLogoutHandler(() => {
      useAuthStore.getState().logout();
      if (window.location.pathname !== "/login") {
        const redirect = encodeURIComponent(
          window.location.pathname + window.location.search,
        );
        window.location.replace(`/login?redirect=${redirect}`);
      }
    });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ConfigProvider locale={viVN} theme={antdTheme}>
        <AntdApp>
          <RouterProvider router={router} />
          <ToastContainer
            position="top-right"
            autoClose={3500}
            hideProgressBar={false}
            newestOnTop
            closeOnClick
            pauseOnHover
            theme="light"
          />
        </AntdApp>
      </ConfigProvider>
    </QueryClientProvider>
  );
};

export default App;
