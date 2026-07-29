import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import WebSocket, { WebSocketServer } from "ws";
import { PLANETS, TICK_RATE, parseClientMessage, type ServerMessage } from "@space/shared";
import { Game } from "./game";

const PORT = Number(process.env.PORT) || 8080;

const serverDir = fileURLToPath(new URL(".", import.meta.url));
const CLIENT_DIST = join(serverDir, "../../client/dist");

const MIME: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

/** Serves the built client (client/dist) so friends can open http://<host>:PORT directly. */
const httpServer = createServer(async (req, res) => {
  const urlPath = (req.url ?? "/").split("?")[0];
  const requested = join(CLIENT_DIST, urlPath === "/" ? "/index.html" : urlPath);
  if (!requested.startsWith(CLIENT_DIST)) {
    res.writeHead(403);
    res.end();
    return;
  }
  try {
    const data = await readFile(requested);
    res.writeHead(200, { "Content-Type": MIME[extname(requested)] ?? "application/octet-stream" });
    res.end(data);
  } catch {
    try {
      const fallback = await readFile(join(CLIENT_DIST, "index.html"));
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(fallback);
    } catch {
      res.writeHead(404);
      res.end(
        "space-flyer server (client not built yet — run `npm run build -w client`)\n",
      );
    }
  }
});

const wss = new WebSocketServer({ server: httpServer });
const game = new Game();
const sockets = new Map<string, WebSocket>();

function send(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

wss.on("connection", (ws) => {
  let playerId: string | null = null;

  ws.on("message", (raw) => {
    const msg = parseClientMessage(raw.toString());
    if (!msg) return;

    if (msg.type === "join" && !playerId) {
      const player = game.addPlayer(msg.name.trim().slice(0, 24) || "pilot");
      playerId = player.id;
      sockets.set(player.id, ws);
      send(ws, { type: "welcome", id: player.id, planets: PLANETS });
    } else if (msg.type === "input" && playerId) {
      game.applyInput(playerId, msg.input, msg.seq);
    }
  });

  // Without a listener, ws re-emits receiver/protocol failures as an unhandled
  // 'error' event, which would take down the whole server. close still cleans up.
  ws.on("error", (err) => {
    console.error(`socket error${playerId ? ` (player ${playerId})` : ""}:`, err.message);
  });

  ws.on("close", () => {
    if (!playerId) return;
    game.removePlayer(playerId);
    sockets.delete(playerId);
    const leftMsg: ServerMessage = { type: "playerLeft", id: playerId };
    for (const socket of sockets.values()) send(socket, leftMsg);
  });
});

let tick = 0;
setInterval(() => {
  game.tick();
  tick++;
  const players = game.snapshot();
  for (const [id, ws] of sockets) {
    send(ws, { type: "snapshot", tick, lastAppliedSeq: game.lastSeqFor(id), players });
  }
}, 1000 / TICK_RATE);

httpServer.listen(PORT, () => {
  console.log(`space-flyer server listening on :${PORT}`);
});
