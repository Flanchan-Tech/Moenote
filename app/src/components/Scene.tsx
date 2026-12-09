"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { useThemeImages } from "@/lib/store";
import { PAGE_SLOT, pageFromPath } from "@/lib/utils";

export function Scene() {
  const pathname = usePathname() || "/";
  const page = pageFromPath(pathname);
  const slot = PAGE_SLOT[page];
  const images = useThemeImages();
  const src = slot ? images[slot] : "";
  return (
    <div className="scene" aria-hidden="true">
      <img className="scene__art scene__art--base" src="/assets/scene.svg" alt="" />
      {src ? <img className="scene__art scene__art--slot" src={src} alt="" /> : null}
      <div className="scene__custom" />
      <div className="scene__wash" />
      <div className="scene__grain" />
    </div>
  );
}
