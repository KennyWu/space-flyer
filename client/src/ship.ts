import * as THREE from "three";
import {
  SPAWN_POSITION,
  shipSpeed,
  stepShip,
  type ShipInput,
  type ShipKinematics,
} from "@space/shared";

/** Ship mesh built from primitives, nose pointing down -Z. */
export function buildShipMesh(color = 0xd8dde8): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.4 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x3d8bff,
    roughness: 0.3,
    metalness: 0.2,
  });

  const fuselage = new THREE.Mesh(new THREE.ConeGeometry(2, 10, 12), bodyMat);
  fuselage.rotation.x = -Math.PI / 2;
  group.add(fuselage);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), accentMat);
  canopy.position.set(0, 1, 1);
  group.add(canopy);

  const wingGeo = new THREE.BoxGeometry(9, 0.3, 3);
  const wings = new THREE.Mesh(wingGeo, bodyMat);
  wings.position.set(0, 0, 2.5);
  group.add(wings);

  const engineGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x66ccff }),
  );
  engineGlow.position.set(0, 0, 5.2);
  engineGlow.name = "engineGlow";
  group.add(engineGlow);

  return group;
}

interface PendingInput {
  seq: number;
  input: ShipInput;
  /** Frame time this input covered locally, replayed verbatim during reconciliation. */
  dt: number;
}

const ZERO_INPUT: ShipInput = { throttle: 0, pitch: 0, yaw: 0, roll: 0, brake: false };

/** Cap on unacknowledged inputs, so a silent server can't grow the queue forever. */
const MAX_PENDING = 120;

/** Positional error beyond which easing is abandoned in favour of a hard snap. */
const SNAP_DISTANCE = 50;

const CORRECTION_BLEND = 0.35;

export class LocalShip {
  state: ShipKinematics = {
    position: { ...SPAWN_POSITION },
    orientation: { x: 0, y: 0, z: 0, w: 1 },
    velocity: { x: 0, y: 0, z: 0 },
  };
  readonly mesh: THREE.Group;

  private pending: PendingInput[] = [];
  private unsentTime = 0;
  private lastInput: ShipInput = ZERO_INPUT;

  constructor(scene: THREE.Scene) {
    this.mesh = buildShipMesh();
    scene.add(this.mesh);
  }

  update(input: ShipInput, dt: number): void {
    this.state = stepShip(this.state, input, dt);
    this.unsentTime += dt;
    this.lastInput = input;
    this.applyToMesh();

    const glow = this.mesh.getObjectByName("engineGlow");
    if (glow) glow.scale.setScalar(0.5 + input.throttle * 1.2);
  }

  /** Record an input that went to the server, so it can be replayed until acknowledged. */
  recordSent(seq: number, input: ShipInput): void {
    this.pending.push({ seq, input, dt: this.unsentTime });
    this.unsentTime = 0;
    if (this.pending.length > MAX_PENDING) this.pending.shift();
  }

  /**
   * Re-anchor prediction to the server: drop acknowledged inputs, then replay the
   * rest (plus any frames sampled since the last send) from the authoritative
   * state. Replaying forward means the result represents *now*, not the moment the
   * snapshot was built, so unlike a blend toward the raw snapshot this does not
   * drag the ship backward under latency. The final ease absorbs the small
   * differences between the server's fixed tick and our variable frame times.
   */
  reconcile(server: ShipKinematics, lastAppliedSeq: number): void {
    this.pending = this.pending.filter((p) => p.seq > lastAppliedSeq);

    let corrected: ShipKinematics = {
      position: { ...server.position },
      orientation: { ...server.orientation },
      velocity: { ...server.velocity },
    };
    for (const p of this.pending) corrected = stepShip(corrected, p.input, p.dt);
    if (this.unsentTime > 0) {
      corrected = stepShip(corrected, this.lastInput, this.unsentTime);
    }

    const error = Math.hypot(
      corrected.position.x - this.state.position.x,
      corrected.position.y - this.state.position.y,
      corrected.position.z - this.state.position.z,
    );
    const blend = error > SNAP_DISTANCE ? 1 : CORRECTION_BLEND;

    const lerp = (from: number, to: number) => from + (to - from) * blend;
    this.state.position = {
      x: lerp(this.state.position.x, corrected.position.x),
      y: lerp(this.state.position.y, corrected.position.y),
      z: lerp(this.state.position.z, corrected.position.z),
    };
    this.state.velocity = {
      x: lerp(this.state.velocity.x, corrected.velocity.x),
      y: lerp(this.state.velocity.y, corrected.velocity.y),
      z: lerp(this.state.velocity.z, corrected.velocity.z),
    };

    const current = new THREE.Quaternion(
      this.state.orientation.x,
      this.state.orientation.y,
      this.state.orientation.z,
      this.state.orientation.w,
    );
    current.slerp(
      new THREE.Quaternion(
        corrected.orientation.x,
        corrected.orientation.y,
        corrected.orientation.z,
        corrected.orientation.w,
      ),
      blend,
    );
    this.state.orientation = { x: current.x, y: current.y, z: current.z, w: current.w };

    this.applyToMesh();
  }

  private applyToMesh(): void {
    const { position, orientation } = this.state;
    this.mesh.position.set(position.x, position.y, position.z);
    this.mesh.quaternion.set(orientation.x, orientation.y, orientation.z, orientation.w);
  }

  get speed(): number {
    return shipSpeed(this.state);
  }
}

/** Chase camera that eases toward a pose behind and above the ship. */
export class ChaseCamera {
  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  private readonly offset = new THREE.Vector3(0, 6, 22);
  private readonly tmp = new THREE.Vector3();

  snapTo(ship: LocalShip): void {
    this.tmp.copy(this.offset).applyQuaternion(ship.mesh.quaternion).add(ship.mesh.position);
    this.camera.position.copy(this.tmp);
    this.camera.quaternion.copy(ship.mesh.quaternion);
  }

  update(ship: LocalShip, dt: number): void {
    this.tmp.copy(this.offset).applyQuaternion(ship.mesh.quaternion).add(ship.mesh.position);
    const posLerp = 1 - Math.pow(0.0001, dt);
    this.camera.position.lerp(this.tmp, posLerp);
    const rotLerp = 1 - Math.pow(0.00005, dt);
    this.camera.quaternion.slerp(ship.mesh.quaternion, rotLerp);
  }
}
