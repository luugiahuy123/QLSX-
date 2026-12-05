import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { useAuthStore } from "@/stores/authStore";
import "./theme/global.css";

useAuthStore.getState().loadAuthFromLocalStorage();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
