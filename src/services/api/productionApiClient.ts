import axios from "axios";
import { PRODUCTION_API_URL } from "@/config/env";
import { attachQlsxInterceptors } from "./qlsxApiClient";

export const productionApiClient = axios.create({
  baseURL: PRODUCTION_API_URL,
  withCredentials: true,
  timeout: 15000,
});

attachQlsxInterceptors(productionApiClient);

export default productionApiClient;
