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
