import { emptyPayload, mergePayloads, payloadHash, type SyncPayload } from "@/lib/sync";
import type { SyncPeer } from "@/lib/types";

interface Device {
  id: string;
  name: string;
}

interface Room {
  code: string;
  version: number;
  payload: SyncPayload;
  peers: Map<string, SyncPeer>;
  clients: Set<ReadableStreamDefaultController<Uint8Array>>;
  createdAt: number;
  updatedAt: number;
}

const globalStore = globalThis as unknown as {
  __moenoteLanRooms?: Map<string, Room>;
};
const rooms = globalStore.__moenoteLanRooms || new Map<string, Room>();
globalStore.__moenoteLanRooms = rooms;
const encoder = new TextEncoder();

function sanitizeDevice(value: unknown): Device {
  const source = (value || {}) as Partial<Device>;
  const id = String(source.id || "").slice(0, 80) || `device-${Math.random().toString(36).slice(2, 10)}`;
  const name = String(source.name || "萌记设备").trim().slice(0, 40) || "萌记设备";
  return { id, name };
}

function newCode() {
  let code = "";
  do {
    code = String(Math.floor(100000 + Math.random() * 900000));
  } while (rooms.has(code));
  return code;
}

function peerList(room: Room): SyncPeer[] {
  return Array.from(room.peers.values()).sort((a, b) => a.name.localeCompare(b.name));
}

function addPeer(room: Room, device: Device) {
  room.peers.set(device.id, { id: device.id, name: device.name, lastSeen: new Date().toISOString() });
  room.updatedAt = Date.now();
}

function eventData(room: Room, type: "snapshot" | "update" | "peers") {
  return {
    type,
    code: room.code,
    version: room.version,
    payload: type === "peers" ? undefined : room.payload,
    peers: peerList(room),
    updatedAt: new Date(room.updatedAt).toISOString(),
  };
}

function pushTo(controller: ReadableStreamDefaultController<Uint8Array>, data: unknown) {
  controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
}

function broadcast(room: Room, type: "update" | "peers") {
  const data = eventData(room, type);
  room.clients.forEach((controller) => {
    try {
      pushTo(controller, data);
    } catch {
      room.clients.delete(controller);
    }
  });
}

export function createRoom(rawPayload: unknown, rawDevice: unknown) {
  const device = sanitizeDevice(rawDevice);
  const code = newCode();
  const room: Room = {
    code,
    version: 1,
    payload: mergePayloads(emptyPayload(), rawPayload),
    peers: new Map(),
    clients: new Set(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  addPeer(room, device);
  rooms.set(code, room);
  return { code, payload: room.payload, peers: peerList(room), version: room.version };
}

export function getRoom(code: string) {
  return rooms.get(String(code || "").trim()) || null;
}

export function joinRoom(code: string, rawPayload: unknown, rawDevice: unknown) {
  const room = getRoom(code);
  if (!room) return null;
  const device = sanitizeDevice(rawDevice);
  const before = payloadHash(room.payload);
  room.payload = mergePayloads(room.payload, rawPayload);
  if (payloadHash(room.payload) !== before) room.version += 1;
  addPeer(room, device);
  broadcast(room, "update");
  return { code: room.code, payload: room.payload, peers: peerList(room), version: room.version };
}

export function pushRoom(code: string, rawPayload: unknown, rawDevice: unknown) {
  const room = getRoom(code);
  if (!room) return null;
  const device = sanitizeDevice(rawDevice);
  const before = payloadHash(room.payload);
  room.payload = mergePayloads(room.payload, rawPayload);
  if (payloadHash(room.payload) !== before) {
    room.version += 1;
    room.updatedAt = Date.now();
  }
  addPeer(room, device);
  broadcast(room, "update");
  return { code: room.code, payload: room.payload, peers: peerList(room), version: room.version };
}

export function leaveRoom(code: string, deviceId: string) {
  const room = getRoom(code);
  if (!room) return false;
  room.peers.delete(String(deviceId || ""));
  room.updatedAt = Date.now();
  broadcast(room, "peers");
  return true;
}

export function subscribeRoom(
  room: Room,
  rawDevice: Device,
  controller: ReadableStreamDefaultController<Uint8Array>
) {
  const device = sanitizeDevice(rawDevice);
  addPeer(room, device);
  room.clients.add(controller);
  pushTo(controller, eventData(room, "snapshot"));
  broadcast(room, "peers");
  return () => {
    room.clients.delete(controller);
    room.peers.delete(device.id);
    room.updatedAt = Date.now();
    broadcast(room, "peers");
  };
}
