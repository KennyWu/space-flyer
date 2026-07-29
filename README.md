# Space Flyer

A multiplayer 3D space flying sandbox. Three.js + Vite client, Node.js + WebSocket
server-authoritative multiplayer.

## Prerequisites

Node.js (managed via [nvm](https://github.com/nvm-sh/nvm)) and npm.

## Setup

```bash
npm install
```

## Running in development

Two servers run side by side: the game server (WebSocket + physics tick) and the
Vite dev server (client, with hot reload).

```bash
# Terminal 1 — game server (ws://localhost:8080)
npm run dev:server

# Terminal 2 — client dev server
npm run dev
```

Open **http://localhost:5173** in your browser, enter a callsign, and launch.

Open a second tab (or have a friend on the same network hit the same URL) to fly
together — the server is authoritative, so everyone sees the same world.

## Running a single shareable instance

The game server also serves the built client, so you (and friends on your LAN) can
connect through one port with no separate dev server:

```bash
npm run build       # builds the client into client/dist
npm run dev:server   # serves client/dist and the WebSocket API on :8080
```

Then open **http://localhost:8080** — or `http://<your-LAN-IP>:8080` from another
device on the same network.

## Controls

- **W / S** — throttle up / down
- **Arrow keys** or **I J K L** — pitch / yaw
- **Q / E** — roll
- **Space** — brake

## Project layout

- `shared/` — types, constants, world data, and the flight-physics integration used
  identically by both client (prediction) and server (authority)
- `client/` — Three.js scene, ship, camera, input, networking, HUD
- `server/` — WebSocket server, authoritative game tick, static hosting of the built client

## Typecheck

```bash
npm run typecheck
```
