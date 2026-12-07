import React from "react";
import { toast, type ToastOptions } from "react-toastify";

export interface ToastInput {
  message: string;
  description?: string;
}

const defaultOpts: ToastOptions = {
  position: "top-right",
  autoClose: 3500,
};

function renderContent({ message, description }: ToastInput): React.ReactNode {
  if (!description) return message;
  return React.createElement(
    "div",
    null,
    React.createElement(
      "div",
      { style: { fontWeight: 600, marginBottom: 2 } },
      message,
    ),
    React.createElement(
      "div",
      { style: { fontSize: 12.5, opacity: 0.9 } },
      description,
    ),
  );
}

export const showToast = {
  success(input: ToastInput | string, opts?: ToastOptions) {
    const payload = typeof input === "string" ? { message: input } : input;
    return toast.success(renderContent(payload), { ...defaultOpts, ...opts });
  },
  error(input: ToastInput | string, opts?: ToastOptions) {
    const payload = typeof input === "string" ? { message: input } : input;
    return toast.error(renderContent(payload), { ...defaultOpts, ...opts });
  },
  warning(input: ToastInput | string, opts?: ToastOptions) {
    const payload = typeof input === "string" ? { message: input } : input;
    return toast.warning(renderContent(payload), { ...defaultOpts, ...opts });
  },
  info(input: ToastInput | string, opts?: ToastOptions) {
    const payload = typeof input === "string" ? { message: input } : input;
    return toast.info(renderContent(payload), { ...defaultOpts, ...opts });
  },
};
