"use client";

import React from "react";
import { useStore } from "@/lib/store";
import { Icon } from "./Icon";

export function ToastStack() {
  const { toasts } = useStore();
  if (!toasts.length) return null;
  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div className={`toast toast--${toast.tone || "info"}`} key={toast.id}>
          <Icon name={toast.tone === "danger" ? "alert" : toast.tone === "success" ? "check" : "sparkles"} />
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
}
