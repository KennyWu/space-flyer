import * as THREE from "three";
import { WORLD_RADIUS } from "@space/shared";
import { buildEnvironment } from "./scene/environment";
import { sampleInput } from "./input";
import { ChaseCamera, LocalShip } from "./ship";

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

const speedEl = document.getElementById("speed")!;

let last = performance.now();
renderer.setAnimationLoop((now) => {
  // Clamp dt so a backgrounded tab doesn't produce a huge jump.
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;

  const input = sampleInput(dt);
  ship.update(input, dt);
  chaseCam.update(ship, dt);

  speedEl.textContent = `${ship.speed.toFixed(0)} u/s · thr ${(input.throttle * 100).toFixed(0)}%`;

  renderer.render(scene, camera);
});
