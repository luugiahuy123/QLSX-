import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { purgeLegacyAuthStorage } from "@/services/api/userApiClient";
import "./theme/global.css";

purgeLegacyAuthStorage();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
