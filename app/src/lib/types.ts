export type ThemePreset = "moe" | "night" | "mist" | "custom";
export type ThemeMode = "light" | "dark";
export type Accent = "teal" | "sakura" | "sky" | "matcha" | "yuzu" | "lavender" | "custom";
export type Scene = "dawn" | "dusk" | "night" | "sea";
export type ThemeSlot = "drawer" | "writing" | "main" | "utility";
export type Locale = "zh" | "en" | "ja";
export type WeatherProvider = "open-meteo" | "wttr" | "openweather" | "qweather";

export interface Note {
  id: string;
  title: string;
  content: string;
  date: string;
  updated: string;
  pinned: boolean;
  favoriteIds: string[];
}

export interface Collection {
  id: string;
  title: string;
  color: string;
  isDefault?: boolean;
}

export interface Reminder {
  id: string;
  title: string;
  content: string;
  time: string;
  muted: boolean;
  color: string;
}

export type SchedulePeriod = "morning" | "afternoon" | "evening" | "night";

export interface ScheduleItem {
  id: string;
  day: number;
  period: SchedulePeriod;
  text: string;
  repeat: boolean;
}

export type FileKind = "md" | "txt" | "pdf" | "image" | "doc" | "epub" | "other";

export interface FileItem {
  id: string;
  name: string;
  type: FileKind;
  size: string;
  sizeBytes?: number;
  date: string;
  dataUrl?: string;
}

export interface SyncDevice {
  id: string;
  name: string;
  kind: "phone" | "web" | "tablet";
  current?: boolean;
}

export interface SyncPeer {
  id: string;
  name: string;
  lastSeen: string;
}

export interface SyncLan {
  enabled: boolean;
  roomCode: string;
  deviceId: string;
  deviceName: string;
  connected: boolean;
  lastSync: string;
  peers: SyncPeer[];
  error: string;
}

export interface SyncState {
  enabled: boolean;
  lastSync: string;
  devices: SyncDevice[];
  lan: SyncLan;
  tombstones: Record<string, string>;
}

export interface CustomImages {
  drawer: string;
  writing: string;
  main: string;
  utility: string;
}

export interface Settings {
  name: string;
  signature: string;
  avatar: string;
  locale: Locale;
  accent: Accent;
  customAccent: string;
  themeVersion: number;
  themePreset: ThemePreset;
  theme: ThemeMode;
  scene: Scene;
  customImages: CustomImages;
  customFirstImage: string;
  blur: number;
  exportLocation: "downloads" | "documents";
  city: string;
  tempUnit: "c" | "f";
  weatherProvider: WeatherProvider;
  weatherApiKey: string;
  firstUse: string;
}

export interface AppState {
  settings: Settings;
  notes: Note[];
  collections: Collection[];
  reminders: Reminder[];
  schedule: ScheduleItem[];
  files: FileItem[];
  sync: SyncState;
}

export interface ToastItem {
  id: string;
  message: string;
  tone?: "info" | "success" | "danger";
}
