import { randomUUID } from "node:crypto";
import {
  SPAWN_POSITION,
  TICK_RATE,
  shipSpeed,
  stepShip,
  type PlayerState,
  type ShipInput,
  type ShipKinematics,
} from "@space/shared";

const ZERO_INPUT: ShipInput = { throttle: 0, pitch: 0, yaw: 0, roll: 0, brake: false };

interface Player {
  id: string;
  name: string;
  state: ShipKinematics;
  lastInput: ShipInput;
  lastSeq: number;
}

/** Authoritative simulation. Runs the same stepShip() the client predicts with. */
export class Game {
  private readonly players = new Map<string, Player>();
  private readonly dt = 1 / TICK_RATE;

  addPlayer(name: string): Player {
    const jitter = () => (Math.random() - 0.5) * 160;
    const player: Player = {
      id: randomUUID(),
      name,
      state: {
        position: {
          x: SPAWN_POSITION.x + jitter(),
          y: SPAWN_POSITION.y + jitter(),
          z: SPAWN_POSITION.z + jitter(),
        },
        orientation: { x: 0, y: 0, z: 0, w: 1 },
        velocity: { x: 0, y: 0, z: 0 },
      },
      lastInput: ZERO_INPUT,
      lastSeq: 0,
    };
    this.players.set(player.id, player);
    return player;
  }

  removePlayer(id: string): void {
    this.players.delete(id);
  }

  applyInput(id: string, input: ShipInput, seq: number): void {
    const player = this.players.get(id);
    if (!player || seq <= player.lastSeq) return;
    player.lastInput = input;
    player.lastSeq = seq;
  }

  tick(): void {
    for (const player of this.players.values()) {
      player.state = stepShip(player.state, player.lastInput, this.dt);
    }
  }

  snapshot(): PlayerState[] {
    return Array.from(this.players.values(), (p) => ({
      id: p.id,
      name: p.name,
      position: p.state.position,
      orientation: p.state.orientation,
      velocity: p.state.velocity,
      speed: shipSpeed(p.state),
    }));
  }

  lastSeqFor(id: string): number {
    return this.players.get(id)?.lastSeq ?? 0;
  }
}
