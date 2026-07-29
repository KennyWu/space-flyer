import type {
  ClientMessage,
  PlanetDef,
  PlayerState,
  ServerMessage,
  ShipInput,
} from "@space/shared";

export interface SnapshotEntry {
  tick: number;
  receivedAt: number;
  /** Highest input sequence the server had applied for us when it built this snapshot. */
  lastAppliedSeq: number;
  players: PlayerState[];
}

interface Handlers {
  onWelcome: (id: string, planets: PlanetDef[]) => void;
  onSnapshot: (snap: SnapshotEntry) => void;
  onPlayerLeft: (id: string) => void;
}

function serverUrl(): string {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  // Dev: Vite serves the client on 5173, the game server runs separately on 8080.
  // Prod: the game server also serves the built client, so same origin works.
  const host = import.meta.env.DEV ? `${location.hostname}:8080` : location.host;
  return `${proto}://${host}`;
}

export class NetClient {
  private ws: WebSocket | null = null;
  private seq = 0;

  connect(name: string, handlers: Handlers): void {
    const ws = new WebSocket(serverUrl());
    this.ws = ws;

    ws.addEventListener("open", () => {
      const join: ClientMessage = { type: "join", name };
      ws.send(JSON.stringify(join));
    });

    ws.addEventListener("message", (event) => {
      const msg: ServerMessage = JSON.parse(event.data);
      if (msg.type === "welcome") {
        handlers.onWelcome(msg.id, msg.planets);
      } else if (msg.type === "snapshot") {
        handlers.onSnapshot({
          tick: msg.tick,
          receivedAt: performance.now(),
          lastAppliedSeq: msg.lastAppliedSeq,
          players: msg.players,
        });
      } else if (msg.type === "playerLeft") {
        handlers.onPlayerLeft(msg.id);
      }
    });
  }

  /** Returns the sequence number the input was sent under, or null if not connected. */
  sendInput(input: ShipInput): number | null {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return null;
    this.seq++;
    const msg: ClientMessage = { type: "input", seq: this.seq, input };
    this.ws.send(JSON.stringify(msg));
    return this.seq;
  }
}
