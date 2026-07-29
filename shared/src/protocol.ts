import type { PlanetDef } from "./world";
import type { PlayerState, ShipInput } from "./types";

// Client -> Server

export interface JoinMessage {
  type: "join";
  name: string;
}

export interface InputMessage {
  type: "input";
  seq: number;
  input: ShipInput;
}

export type ClientMessage = JoinMessage | InputMessage;

// Server -> Client

export interface WelcomeMessage {
  type: "welcome";
  id: string;
  /** Sent once so the client doesn't need its own copy hardcoded (kept in shared/world.ts anyway, but this future-proofs server-side world changes). */
  planets: PlanetDef[];
}

export interface SnapshotMessage {
  type: "snapshot";
  tick: number;
  /** Highest input seq the server has applied for the receiving client, for reconciliation. */
  lastAppliedSeq: number;
  players: PlayerState[];
}

export interface PlayerLeftMessage {
  type: "playerLeft";
  id: string;
}

export type ServerMessage = WelcomeMessage | SnapshotMessage | PlayerLeftMessage;

// Validation
//
// Frames arrive from unauthenticated clients, so nothing may be trusted until
// checked. A non-finite axis propagates through stepShip into NaN coordinates,
// which JSON.stringify then serializes as null for every player in the snapshot.

const isFiniteNumber = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

const clampAxis = (n: number) => Math.max(-1, Math.min(1, n));

function parseShipInput(value: unknown): ShipInput | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (
    !isFiniteNumber(v.throttle) ||
    !isFiniteNumber(v.pitch) ||
    !isFiniteNumber(v.yaw) ||
    !isFiniteNumber(v.roll) ||
    typeof v.brake !== "boolean"
  ) {
    return null;
  }
  return {
    throttle: Math.max(0, Math.min(1, v.throttle)),
    pitch: clampAxis(v.pitch),
    yaw: clampAxis(v.yaw),
    roll: clampAxis(v.roll),
    brake: v.brake,
  };
}

/** Parse an untrusted frame. Returns null for anything malformed. */
export function parseClientMessage(raw: string): ClientMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const msg = value as Record<string, unknown>;

  if (msg.type === "join") {
    if (typeof msg.name !== "string") return null;
    return { type: "join", name: msg.name };
  }
  if (msg.type === "input") {
    if (!isFiniteNumber(msg.seq) || !Number.isInteger(msg.seq) || msg.seq < 0) return null;
    const input = parseShipInput(msg.input);
    if (!input) return null;
    return { type: "input", seq: msg.seq, input };
  }
  return null;
}
