import * as THREE from "three";
import { WORLD_RADIUS } from "@space/shared";
import { buildEnvironment } from "./scene/environment";
import { sampleInput } from "./input";
import { ChaseCamera, LocalShip } from "./ship";
import { NetClient } from "./net";
import { RemoteManager } from "./remote";

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x02030a);

const camera = new THREE.PerspectiveCamera(
  70,
  window.innerWidth / window.innerHeight,
  0.5,
  WORLD_RADIUS * 6,
);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

buildEnvironment(scene);

const ship = new LocalShip(scene);
const chaseCam = new ChaseCamera(camera);
chaseCam.snapTo(ship);

const remotes = new RemoteManager(scene);
const net = new NetClient();
let selfId: string | null = null;

const speedEl = document.getElementById("speed")!;
const playersEl = document.getElementById("players")!;
const joinScreen = document.getElementById("join-screen")!;
const joinNameInput = document.getElementById("join-name") as HTMLInputElement;
const joinBtn = document.getElementById("join-btn") as HTMLButtonElement;

let playerCount = 1;

function launch(): void {
  const name = joinNameInput.value.trim().slice(0, 16) || `Pilot${Math.floor(Math.random() * 900 + 100)}`;
  joinScreen.classList.add("hidden");

  net.connect(name, {
    onWelcome: (id) => {
      selfId = id;
    },
    onSnapshot: (snap) => {
      remotes.applySnapshot(snap.players, selfId, snap.receivedAt);
      playerCount = snap.players.length;

      const self = snap.players.find((p) => p.id === selfId);
      if (self) {
        ship.reconcile(
          { position: self.position, orientation: self.orientation, velocity: self.velocity },
          snap.lastAppliedSeq,
        );
      }
    },
    onPlayerLeft: (id) => remotes.remove(id),
  });
}

joinBtn.addEventListener("click", launch);
joinNameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") launch();
});
joinNameInput.focus();

const SEND_RATE = 30;
let sendAccum = 0;

let last = performance.now();
renderer.setAnimationLoop((now) => {
  // Clamp dt so a backgrounded tab doesn't produce a huge jump.
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;

  const input = sampleInput(dt);
  ship.update(input, dt);
  chaseCam.update(ship, dt);
  remotes.render(now);

  sendAccum += dt;
  if (sendAccum >= 1 / SEND_RATE) {
    sendAccum = 0;
    const seq = net.sendInput(input);
    if (seq !== null) ship.recordSent(seq, input);
  }

  speedEl.textContent = `${ship.speed.toFixed(0)} u/s · thr ${(input.throttle * 100).toFixed(0)}%`;
  playersEl.textContent = `${playerCount} pilot${playerCount === 1 ? "" : "s"} in system`;

  renderer.render(scene, camera);
});
