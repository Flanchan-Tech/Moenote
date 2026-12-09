import type { AppState, Collection, Note } from "./types";

export interface SyncPayload {
  notes: Note[];
  collections: Collection[];
  tombstones: Record<string, string>;
}

export function emptyPayload(): SyncPayload {
  return { notes: [], collections: [], tombstones: {} };
}

function validPayload(value: unknown): value is SyncPayload {
  if (!value || typeof value !== "object") return false;
  const payload = value as Partial<SyncPayload>;
  return Array.isArray(payload.notes) && Array.isArray(payload.collections);
}

export function normalizePayload(value: unknown): SyncPayload {
  if (!validPayload(value)) return emptyPayload();
  return {
    notes: value.notes.filter((note): note is Note => Boolean(note && typeof note.id === "string" && typeof note.title === "string")),
    collections: value.collections.filter((collection): collection is Collection => Boolean(collection && typeof collection.id === "string" && typeof collection.title === "string")),
    tombstones: value.tombstones && typeof value.tombstones === "object" ? { ...value.tombstones } : {},
  };
}

export function makeSyncPayload(state: Pick<AppState, "notes" | "collections" | "sync">): SyncPayload {
  return {
    notes: state.notes,
    collections: state.collections,
    tombstones: state.sync.tombstones || {},
  };
}

export function mergePayloads(local: SyncPayload, remoteValue: unknown): SyncPayload {
  const remote = normalizePayload(remoteValue);
  const tombstones: Record<string, string> = { ...local.tombstones };
  Object.entries(remote.tombstones).forEach(([id, timestamp]) => {
    if (!tombstones[id] || new Date(timestamp).getTime() > new Date(tombstones[id]).getTime()) {
      tombstones[id] = timestamp;
    }
  });

  const noteMap = new Map<string, Note>();
  local.notes.forEach((note) => noteMap.set(note.id, note));
  remote.notes.forEach((note) => {
    const current = noteMap.get(note.id);
    if (!current || new Date(note.updated).getTime() >= new Date(current.updated).getTime()) {
      noteMap.set(note.id, note);
    }
  });

  const notes = Array.from(noteMap.values())
    .filter((note) => {
      const deletedAt = tombstones[note.id];
      return !deletedAt || new Date(deletedAt).getTime() <= new Date(note.updated).getTime();
    })
    .sort((a, b) => a.id.localeCompare(b.id));

  const collectionMap = new Map<string, Collection>();
  local.collections.forEach((collection) => collectionMap.set(collection.id, collection));
  remote.collections.forEach((collection) => {
    if (!collectionMap.has(collection.id)) collectionMap.set(collection.id, collection);
  });
  const collections = Array.from(collectionMap.values()).sort((a, b) => a.id.localeCompare(b.id));

  return { notes, collections, tombstones };
}

export function payloadHash(payload: SyncPayload): string {
  const stable = {
    notes: [...payload.notes]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((note) => ({
        id: note.id,
        title: note.title,
        content: note.content,
        updated: note.updated,
        pinned: note.pinned,
        favoriteIds: [...(note.favoriteIds || [])].sort(),
      })),
    collections: [...payload.collections]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((collection) => ({ id: collection.id, title: collection.title, color: collection.color })),
    tombstones: Object.fromEntries(Object.entries(payload.tombstones).sort(([a], [b]) => a.localeCompare(b))),
  };
  return JSON.stringify(stable);
}

export function mergeStateWithPayload(
  state: Pick<AppState, "notes" | "collections" | "sync">,
  remote: unknown
): { notes: Note[]; collections: Collection[]; tombstones: Record<string, string> } {
  const merged = mergePayloads(makeSyncPayload(state), remote);
  return {
    notes: merged.notes,
    collections: merged.collections,
    tombstones: merged.tombstones,
  };
}
