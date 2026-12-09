"use client";

import React, { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { pageFromPath, PAGE_SLOT, themeImageMap } from "@/lib/utils";
import { Topbar } from "./Topbar";
import { Drawer } from "./Drawer";
import { Scene } from "./Scene";
import { ToastStack } from "./ToastStack";
import { LanSyncProvider } from "./LanSyncProvider";

export function AppShell({ children }: { children: React.ReactNode }) {
  const standalone = process.env.NEXT_PUBLIC_STANDALONE === "true";
  const pathname = usePathname() || "/";
  const router = useRouter();
  const page = pageFromPath(pathname);
  const { state, drawerOpen, overviewOpen, setDrawerOpen, setOverviewOpen } = useStore();
  const images = useMemo(() => themeImageMap(state.settings), [state.settings]);
  const slot = PAGE_SLOT[page];
  const hasSlot = Boolean(slot && images[slot]);

  useEffect(() => {
    if (standalone) {
      document.documentElement.classList.add("is-android");
    }
    const body = document.body;
    body.dataset.page = page;
    body.classList.add("is-ready");
    ["notes", "editor", "note", "favorites", "reminders", "schedule", "files", "sync", "settings"].forEach((name) => {
      body.classList.toggle(`page-${name}`, name === page);
    });
    body.classList.toggle("has-slot-bg", hasSlot);
    return () => {
      body.classList.remove("has-slot-bg");
    };
  }, [page, hasSlot]);

  useEffect(() => {
    document.body.classList.toggle("no-scroll", drawerOpen || overviewOpen);
    const nativeBridge = (window as unknown as {
      MoenoteNative?: { setDrawerOpen?: (open: boolean) => void };
    }).MoenoteNative;
    nativeBridge?.setDrawerOpen?.(drawerOpen);
    return () => {
      document.body.classList.remove("no-scroll");
    };
  }, [drawerOpen, overviewOpen]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname, setDrawerOpen]);

  useEffect(() => {
    const normalized = pathname.replace(/^\/+|\/+$/g, "");
    const isHome = normalized === "" || normalized === "index.html" || normalized === "index";

    const handleBack = () => {
      if (drawerOpen) {
        setDrawerOpen(false);
        return true;
      }
      if (overviewOpen) {
        setOverviewOpen(false);
        return true;
      }
      const sheetScrim = document.querySelector<HTMLElement>(".sheet-layer.is-open .dialog-scrim");
      if (sheetScrim) {
        sheetScrim.click();
        return true;
      }
      const sheetClose = document.querySelector<HTMLElement>(".sheet-layer.is-open .dialog__close");
      if (sheetClose) {
        sheetClose.click();
        return true;
      }
      const previewClose = document.querySelector<HTMLElement>(".file-preview .file-preview__close");
      if (previewClose) {
        previewClose.click();
        return true;
      }
      if (!isHome) {
        if (window.history.length > 1) window.history.back();
        else router.push("/");
        return true;
      }
      return "exit";
    };

    const bridge = window as unknown as { MoenoteBack?: () => boolean | "exit" };
    bridge.MoenoteBack = handleBack;
    return () => {
      if (bridge.MoenoteBack === handleBack) delete bridge.MoenoteBack;
    };
  }, [drawerOpen, overviewOpen, pathname, router, setDrawerOpen, setOverviewOpen]);

  return (
    <>
      <Scene />
      <Topbar />
      <Drawer />
      <LanSyncProvider />
      {children}
      <ToastStack />
    </>
  );
}
