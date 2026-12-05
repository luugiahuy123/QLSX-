import axios from "axios";
import { PRODUCTION_API_URL } from "@/config/env";
import { triggerHardLogout } from "./userApiClient";

export const productionApiClient = axios.create({
  baseURL: PRODUCTION_API_URL,
  timeout: 10000,
});

productionApiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("auth_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

productionApiClient.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error?.response?.status;
    if (status === 401) {
      triggerHardLogout();
    }
    return Promise.reject(error);
  },
);

export default productionApiClient;
