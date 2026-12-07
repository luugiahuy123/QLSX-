import axios, { type InternalAxiosRequestConfig } from "axios";
import { HR_API_URL } from "@/config/env";
import { refreshAuthSession } from "./userApiClient";

interface RetryableConfig extends InternalAxiosRequestConfig {
  __isRetry?: boolean;
}

export const hrApiClient = axios.create({
  baseURL: HR_API_URL,
  withCredentials: true,
  timeout: 15000,
});

hrApiClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    const status = error?.response?.status;
    const original = error?.config as RetryableConfig | undefined;
    if (!error?.response || !original || status !== 401 || original.__isRetry) {
      return Promise.reject(error);
    }

    original.__isRetry = true;
    const refreshed = await refreshAuthSession();
    if (refreshed) {
      return hrApiClient(original);
    }

    return Promise.reject(error);
  },
);

export default hrApiClient;
