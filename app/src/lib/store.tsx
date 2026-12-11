"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { cloneDefaults } from "./defaults";
import type {
  AppState,
  Collection,
  FileItem,
  Note,
  Reminder,
  ScheduleItem,
  Settings,
  SyncLan,
  ThemePreset,
  ToastItem,
} from "./types";
import { makeSyncPayload, mergePayloads } from "./sync";
import { translate } from "./i18n";
import {
  STORAGE_KEY,
  applyCustomAccent,
  normalizeCity,
  normalizeScene,
  themeImageMap,
  uid,
} from "./utils";

interface StoreValue {
  state: AppState;
  hydrated: boolean;
  toasts: ToastItem[];
  drawerOpen: boolean;
  overviewOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  setOverviewOpen: (open: boolean) => void;
  toast: (message: string, tone?: ToastItem["tone"]) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  applyPreset: (preset: ThemePreset) => void;
  saveNote: (input: { id?: string; title: string; content: string; pinned?: boolean; favoriteIds?: string[] }) => string;
  deleteNote: (id: string) => void;
  togglePin: (id: string) => void;
  toggleNoteFavorite: (id: string, collectionId?: string) => void;
  toggleNoteInCollection: (noteId: string, collectionId: string) => void;
  addCollection: (title: string, color: string) => string;
  updateCollection: (id: string, patch: Partial<Collection>) => void;
  deleteCollection: (id: string) => void;
  addReminder: (input: Omit<Reminder, "id">) => void;
  updateReminder: (id: string, patch: Partial<Reminder>) => void;
  deleteReminder: (id: string) => void;
  toggleMuted: (id: string) => void;
  addSchedule: (input: Omit<ScheduleItem, "id">) => void;
  updateSchedule: (id: string, patch: Partial<ScheduleItem>) => void;
  deleteSchedule: (id: string) => void;
  toggleRepeat: (id: string) => void;
  addFile: (input: Omit<FileItem, "id">) => string;
  deleteFile: (id: string) => void;
  syncNow: () => void;
  setSyncEnabled: (enabled: boolean) => void;
  removeDevice: (id: string) => void;
  updateSyncLan: (patch: Partial<SyncLan>) => void;
  mergeRemotePayload: (payload: unknown) => void;
  importAppState: (next: Partial<AppState>) => void;
  resetDemo: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);
let storageWarningShown = false;

function warnStorage(error: unknown) {
  if (storageWarningShown) return;
  storageWarningShown = true;
  console.warn("[moenote] browser storage is unavailable; using in-memory state for this preview.", error);
}

const LEGACY_FIRST_USE = "2026-08-01T10:00:00+08:00";

function normalizeFirstUse(value: unknown, notes: Note[]): string {
  const raw = typeof value === "string" ? value.trim() : "";
  if (raw && raw !== LEGACY_FIRST_USE) {
    const time = Date.parse(raw);
    if (Number.isFinite(time)) return new Date(Math.min(time, Date.now())).toISOString();
  }
  const noteTimes = notes
    .map((note) => Date.parse(note.date))
    .filter((time) => Number.isFinite(time));
  const earliest = noteTimes.length ? Math.min(...noteTimes) : Date.now();
  return new Date(Math.min(earliest, Date.now())).toISOString();
}

function hydrateState(raw: string): AppState {
  const defaults = cloneDefaults();
  const parsed = JSON.parse(raw) as Partial<AppState>;
  const notes = Array.isArray(parsed.notes) ? parsed.notes : defaults.notes;
  const merged: AppState = {
    ...defaults,
    ...parsed,
    settings: {
      ...defaults.settings,
      ...(parsed.settings || {}),
      customImages: {
        ...defaults.settings.customImages,
        ...(parsed.settings?.customImages || {}),
      },
      city: normalizeCity(parsed.settings?.city ?? defaults.settings.city),
      firstUse: normalizeFirstUse(parsed.settings?.firstUse, notes),
    },
    notes,
    collections: Array.isArray(parsed.collections) ? parsed.collections : defaults.collections,
    reminders: Array.isArray(parsed.reminders) ? parsed.reminders : defaults.reminders,
    schedule: Array.isArray(parsed.schedule)
      ? parsed.schedule.map((item) => ({ ...item, day: typeof item.day === "number" ? item.day : 0 }))
      : defaults.schedule,
    files: Array.isArray(parsed.files) ? parsed.files : defaults.files,
    sync: {
      ...defaults.sync,
      ...(parsed.sync || {}),
      lan: { ...defaults.sync.lan, ...(parsed.sync?.lan || {}) },
      tombstones: { ...defaults.sync.tombstones, ...(parsed.sync?.tombstones || {}) },
    },
  };
  if (!merged.settings.themePreset) merged.settings.themePreset = "moe";
  merged.settings.scene = normalizeScene(merged.settings.scene);
  if (!merged.settings.customFirstImage) {
    merged.settings.customFirstImage =
      merged.settings.customImages.drawer ||
      merged.settings.customImages.writing ||
      merged.settings.customImages.main ||
      merged.settings.customImages.utility ||
      "";
  }
  return merged;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => cloneDefaults());
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const timers = useRef<number[]>([]);
  const localeRef = useRef(state.settings.locale);

  useEffect(() => {
    localeRef.current = state.settings.locale;
  }, [state.settings.locale]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        setState(hydrateState(raw));
      } else {
        setState((current) => ({
          ...current,
          settings: { ...current.settings, firstUse: new Date().toISOString() },
        }));
      }
    } catch (error) {
      warnStorage(error);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      warnStorage(error);
    }
  }, [state, hydrated]);

  useEffect(() => {
    const root = document.documentElement;
    const s = state.settings;
    const dark = s.theme === "dark";
    root.dataset.theme = dark ? "dark" : "light";
    root.dataset.accent = s.accent;
    root.dataset.preset = s.themePreset;
    root.dataset.scene = normalizeScene(s.scene);
    root.style.setProperty("--glass-blur", `${Math.max(0, Number(s.blur) || 0)}px`);
    if (s.accent === "custom") {
      applyCustomAccent(root, s.customAccent, dark);
    } else {
      ["--primary", "--primary-deep", "--primary-soft", "--primary-softer", "--shadow-primary"].forEach((name) =>
        root.style.removeProperty(name)
      );
    }
    root.lang = s.locale === "en" ? "en" : s.locale === "ja" ? "ja" : "zh-CN";
    document.body.dataset.theme = dark ? "dark" : "light";
    const nativeBridge = (window as unknown as {
      MoenoteNative?: { setDarkMode?: (dark: boolean) => void };
    }).MoenoteNative;
    nativeBridge?.setDarkMode?.(dark);
  }, [state.settings]);

  useEffect(() => {
    return () => {
      timers.current.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  const toast = useCallback((message: string, tone: ToastItem["tone"] = "info") => {
    const id = uid("toast-");
    const localized = translate(localeRef.current, message);
    setToasts((current) => [...current, { id, message: localized, tone }]);
    const timer = window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
      timers.current = timers.current.filter((item) => item !== timer);
    }, 2800);
    timers.current.push(timer);
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((current) => ({
      ...current,
      settings: {
        ...current.settings,
        ...patch,
        customImages: patch.customImages
          ? { ...current.settings.customImages, ...patch.customImages }
          : current.settings.customImages,
      },
    }));
  }, []);

  const applyPreset = useCallback(
    (preset: ThemePreset) => {
      setState((current) => {
        const settings = { ...current.settings, themePreset: preset };
        if (preset === "moe") {
          settings.theme = "light";
          settings.accent = "teal";
          settings.scene = "dawn";
        } else if (preset === "night") {
          settings.theme = "dark";
          settings.accent = "lavender";
          settings.scene = "night";
        } else if (preset === "mist") {
          settings.theme = "light";
          settings.accent = "sakura";
          settings.scene = "dawn";
        } else {
          settings.theme = "light";
          settings.accent = "custom";
          settings.customAccent = "#FFFFFF";
          settings.scene = "dawn";
        }
        return { ...current, settings };
      });
      const labels: Record<ThemePreset, string> = {
        moe: "已切换到看板娘主题",
        night: "已切换到夜樱主题",
        mist: "已切换到晨雾主题",
        custom: "已启用自定义主题",
      };
      toast(labels[preset], "success");
    },
    [toast]
  );

  const saveNote = useCallback<StoreValue["saveNote"]>((input) => {
    const now = new Date().toISOString();
    const id = input.id || uid("note-");
    setState((current) => {
      const existing = current.notes.find((note) => note.id === id);
      const next: Note = {
        id,
        title: input.title.trim() || "无题",
        content: input.content,
        date: existing?.date || now,
        updated: now,
        pinned: input.pinned ?? existing?.pinned ?? false,
        favoriteIds: input.favoriteIds ?? existing?.favoriteIds ?? [],
      };
      const tombstones = { ...current.sync.tombstones };
      delete tombstones[id];
      return {
        ...current,
        notes: existing
          ? current.notes.map((note) => (note.id === id ? next : note))
          : [next, ...current.notes],
        sync: { ...current.sync, tombstones },
      };
    });
    return id;
  }, []);

  const deleteNote = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      notes: current.notes.filter((note) => note.id !== id),
      sync: {
        ...current.sync,
        tombstones: { ...current.sync.tombstones, [id]: new Date().toISOString() },
      },
    }));
  }, []);

  const togglePin = useCallback((id: string) => {
    const now = new Date().toISOString();
    setState((current) => ({
      ...current,
      notes: current.notes.map((note) => (note.id === id ? { ...note, pinned: !note.pinned, updated: now } : note)),
    }));
  }, []);

  const toggleNoteFavorite = useCallback(
    (id: string, collectionId?: string) => {
      const now = new Date().toISOString();
      setState((current) => {
        const target = collectionId || current.collections[0]?.id || "col-1";
        return {
          ...current,
          notes: current.notes.map((note) => {
            if (note.id !== id) return note;
            const hasAny = note.favoriteIds.length > 0;
            if (!collectionId && hasAny) return { ...note, favoriteIds: [], updated: now };
            const exists = note.favoriteIds.includes(target);
            return {
              ...note,
              updated: now,
              favoriteIds: exists
                ? note.favoriteIds.filter((favoriteId) => favoriteId !== target)
                : [...note.favoriteIds, target],
            };
          }),
        };
      });
    },
    []
  );

  const toggleNoteInCollection = useCallback((noteId: string, collectionId: string) => {
    const now = new Date().toISOString();
    setState((current) => ({
      ...current,
      notes: current.notes.map((note) => {
        if (note.id !== noteId) return note;
        const exists = note.favoriteIds.includes(collectionId);
        return {
          ...note,
          updated: now,
          favoriteIds: exists
            ? note.favoriteIds.filter((id) => id !== collectionId)
            : [...note.favoriteIds, collectionId],
        };
      }),
    }));
  }, []);

  const addCollection = useCallback((title: string, color: string) => {
    const id = uid("col-");
    setState((current) => ({
      ...current,
      collections: [...current.collections, { id, title, color }],
    }));
    return id;
  }, []);

  const updateCollection = useCallback((id: string, patch: Partial<Collection>) => {
    setState((current) => ({
      ...current,
      collections: current.collections.map((collection) =>
        collection.id === id ? { ...collection, ...patch } : collection
      ),
    }));
  }, []);

  const deleteCollection = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      collections: current.collections.filter((collection) => collection.id !== id || collection.isDefault),
      notes: current.notes.map((note) => ({
        ...note,
        favoriteIds: note.favoriteIds.filter((favoriteId) => favoriteId !== id),
      })),
    }));
  }, []);

  const addReminder = useCallback((input: Omit<Reminder, "id">) => {
    setState((current) => ({ ...current, reminders: [{ ...input, id: uid("rem-") }, ...current.reminders] }));
  }, []);

  const updateReminder = useCallback((id: string, patch: Partial<Reminder>) => {
    setState((current) => ({
      ...current,
      reminders: current.reminders.map((reminder) =>
        reminder.id === id ? { ...reminder, ...patch } : reminder
      ),
    }));
  }, []);

  const deleteReminder = useCallback((id: string) => {
    setState((current) => ({ ...current, reminders: current.reminders.filter((reminder) => reminder.id !== id) }));
  }, []);

  const toggleMuted = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      reminders: current.reminders.map((reminder) =>
        reminder.id === id ? { ...reminder, muted: !reminder.muted } : reminder
      ),
    }));
  }, []);

  const addSchedule = useCallback((input: Omit<ScheduleItem, "id">) => {
    setState((current) => ({ ...current, schedule: [...current.schedule, { ...input, id: uid("sch-") }] }));
  }, []);

  const updateSchedule = useCallback((id: string, patch: Partial<ScheduleItem>) => {
    setState((current) => ({
      ...current,
      schedule: current.schedule.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }, []);

  const deleteSchedule = useCallback((id: string) => {
    setState((current) => ({ ...current, schedule: current.schedule.filter((item) => item.id !== id) }));
  }, []);

  const toggleRepeat = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      schedule: current.schedule.map((item) => (item.id === id ? { ...item, repeat: !item.repeat } : item)),
    }));
  }, []);

  const addFile = useCallback((input: Omit<FileItem, "id">) => {
    const id = uid("file-");
    setState((current) => ({ ...current, files: [{ ...input, id }, ...current.files] }));
    return id;
  }, []);

  const deleteFile = useCallback((id: string) => {
    setState((current) => ({ ...current, files: current.files.filter((file) => file.id !== id) }));
  }, []);

  const syncNow = useCallback(() => {
    setState((current) => ({ ...current, sync: { ...current.sync, lastSync: new Date().toISOString() } }));
    toast("所有笔记都已同步", "success");
  }, [toast]);

  const setSyncEnabled = useCallback((enabled: boolean) => {
    setState((current) => ({ ...current, sync: { ...current.sync, enabled } }));
  }, []);

  const removeDevice = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      sync: { ...current.sync, devices: current.sync.devices.filter((device) => device.id !== id) },
    }));
  }, []);

  const updateSyncLan = useCallback((patch: Partial<SyncLan>) => {
    setState((current) => ({
      ...current,
      sync: { ...current.sync, lan: { ...current.sync.lan, ...patch } },
    }));
  }, []);

  const mergeRemotePayload = useCallback((remote: unknown) => {
    setState((current) => {
      const merged = mergePayloads(makeSyncPayload(current), remote);
      const now = new Date().toISOString();
      return {
        ...current,
        notes: merged.notes,
        collections: merged.collections,
        sync: {
          ...current.sync,
          lastSync: now,
          lan: { ...current.sync.lan, lastSync: now },
          tombstones: merged.tombstones,
        },
      };
    });
  }, []);

  const importAppState = useCallback((next: Partial<AppState>) => {
    const imported = hydrateState(JSON.stringify({ ...next, sync: undefined }));
    setState(imported);
  }, []);

  const resetDemo = useCallback(() => {
    const next = cloneDefaults();
    next.settings.firstUse = new Date().toISOString();
    setState(next);
    localStorage.removeItem(STORAGE_KEY);
    toast("演示数据已恢复", "success");
  }, [toast]);

  const value = useMemo<StoreValue>(
    () => ({
      state,
      hydrated,
      toasts,
      drawerOpen,
      overviewOpen,
      setDrawerOpen,
      setOverviewOpen,
      toast,
      updateSettings,
      applyPreset,
      saveNote,
      deleteNote,
      togglePin,
      toggleNoteFavorite,
      toggleNoteInCollection,
      addCollection,
      updateCollection,
      deleteCollection,
      addReminder,
      updateReminder,
      deleteReminder,
      toggleMuted,
      addSchedule,
      updateSchedule,
      deleteSchedule,
      toggleRepeat,
      addFile,
      deleteFile,
      syncNow,
      setSyncEnabled,
      removeDevice,
      updateSyncLan,
      mergeRemotePayload,
      importAppState,
      resetDemo,
    }),
    [
      state,
      hydrated,
      toasts,
      drawerOpen,
      overviewOpen,
      toast,
      updateSettings,
      applyPreset,
      saveNote,
      deleteNote,
      togglePin,
      toggleNoteFavorite,
      toggleNoteInCollection,
      addCollection,
      updateCollection,
      deleteCollection,
      addReminder,
      updateReminder,
      deleteReminder,
      toggleMuted,
      addSchedule,
      updateSchedule,
      deleteSchedule,
      toggleRepeat,
      addFile,
      deleteFile,
      syncNow,
      setSyncEnabled,
      removeDevice,
      updateSyncLan,
      mergeRemotePayload,
      importAppState,
      resetDemo,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStore must be used inside StoreProvider");
  return value;
}

export function useThemeImages() {
  const { state } = useStore();
  return useMemo(() => themeImageMap(state.settings), [state.settings]);
}
