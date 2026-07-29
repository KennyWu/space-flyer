import * as THREE from "three";
import type { PlayerState, Quat, Vec3 } from "@space/shared";
import { buildShipMesh } from "./ship";

/** How far behind "now" remote ships are rendered, buffering for smooth interpolation. */
const INTERP_DELAY_MS = 100;
const MAX_SAMPLES = 8;
const REMOTE_SHIP_COLOR = 0xffab40;

interface Sample {
  t: number;
  position: Vec3;
  orientation: Quat;
}

function makeNameSprite(name: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "32px system-ui, sans-serif";
  ctx.fillStyle = "#9fd4ff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(name, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(16, 4, 1);
  sprite.position.set(0, 6, 0);
  return sprite;
}

function lerpSample(a: Sample, b: Sample, alpha: number): Sample {
  const position: Vec3 = {
    x: a.position.x + (b.position.x - a.position.x) * alpha,
    y: a.position.y + (b.position.y - a.position.y) * alpha,
    z: a.position.z + (b.position.z - a.position.z) * alpha,
  };
  const qa = new THREE.Quaternion(a.orientation.x, a.orientation.y, a.orientation.z, a.orientation.w);
  const qb = new THREE.Quaternion(b.orientation.x, b.orientation.y, b.orientation.z, b.orientation.w);
  qa.slerp(qb, alpha);
  return { t: b.t, position, orientation: { x: qa.x, y: qa.y, z: qa.z, w: qa.w } };
}

class RemoteShip {
  readonly mesh: THREE.Group;
  private samples: Sample[] = [];

  constructor(scene: THREE.Scene, name: string) {
    this.mesh = buildShipMesh(REMOTE_SHIP_COLOR);
    this.mesh.add(makeNameSprite(name));
    scene.add(this.mesh);
  }

  pushSample(sample: Sample): void {
    this.samples.push(sample);
    if (this.samples.length > MAX_SAMPLES) this.samples.shift();
  }

  render(renderTime: number): void {
    const s = this.samples;
    if (s.length === 0) return;
    if (renderTime <= s[0].t || s.length === 1) {
      this.applyPose(s[0]);
      return;
    }
    const last = s[s.length - 1];
    if (renderTime >= last.t) {
      this.applyPose(last);
      return;
    }
    for (let i = 0; i < s.length - 1; i++) {
      if (s[i].t <= renderTime && renderTime <= s[i + 1].t) {
        const span = s[i + 1].t - s[i].t || 1;
        const alpha = (renderTime - s[i].t) / span;
        this.applyPose(lerpSample(s[i], s[i + 1], alpha));
        return;
      }
    }
  }

  private applyPose(sample: Sample): void {
    this.mesh.position.set(sample.position.x, sample.position.y, sample.position.z);
    this.mesh.quaternion.set(
      sample.orientation.x,
      sample.orientation.y,
      sample.orientation.z,
      sample.orientation.w,
    );
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.mesh);
    // Three.js never frees GPU resources on its own, and every ship owns its own
    // geometries, materials, and name-tag CanvasTexture.
    this.mesh.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        disposeMaterial(obj.material);
      } else if (obj instanceof THREE.Sprite) {
        // Sprite geometry is shared process-wide in three.js; only the material is ours.
        disposeMaterial(obj.material);
      }
    });
  }
}

function disposeMaterial(material: THREE.Material | THREE.Material[]): void {
  for (const m of Array.isArray(material) ? material : [material]) {
    (m as THREE.MeshStandardMaterial | THREE.SpriteMaterial).map?.dispose();
    m.dispose();
  }
}

/** Owns one mesh per remote player and interpolates them between server snapshots. */
export class RemoteManager {
  private ships = new Map<string, RemoteShip>();

  constructor(private readonly scene: THREE.Scene) {}

  applySnapshot(players: PlayerState[], selfId: string | null, receivedAt: number): void {
    const seen = new Set<string>();
    for (const p of players) {
      if (p.id === selfId) continue;
      seen.add(p.id);
      let ship = this.ships.get(p.id);
      if (!ship) {
        ship = new RemoteShip(this.scene, p.name);
        this.ships.set(p.id, ship);
      }
      ship.pushSample({ t: receivedAt, position: p.position, orientation: p.orientation });
    }
    // Safety net: drop any ship missing from a full snapshot even if playerLeft was missed.
    for (const [id, ship] of this.ships) {
      if (!seen.has(id)) {
        ship.dispose(this.scene);
        this.ships.delete(id);
      }
    }
  }

  remove(id: string): void {
    const ship = this.ships.get(id);
    if (!ship) return;
    ship.dispose(this.scene);
    this.ships.delete(id);
  }

  render(now: number): void {
    const renderTime = now - INTERP_DELAY_MS;
    for (const ship of this.ships.values()) ship.render(renderTime);
  }
}
