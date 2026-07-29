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

export class LocalShip {
  state: ShipKinematics = {
    position: { ...SPAWN_POSITION },
    orientation: { x: 0, y: 0, z: 0, w: 1 },
    velocity: { x: 0, y: 0, z: 0 },
  };
  readonly mesh: THREE.Group;

  constructor(scene: THREE.Scene) {
    this.mesh = buildShipMesh();
    scene.add(this.mesh);
  }

  update(input: ShipInput, dt: number): void {
    this.state = stepShip(this.state, input, dt);
    const { position, orientation } = this.state;
    this.mesh.position.set(position.x, position.y, position.z);
    this.mesh.quaternion.set(orientation.x, orientation.y, orientation.z, orientation.w);

    const glow = this.mesh.getObjectByName("engineGlow");
    if (glow) glow.scale.setScalar(0.5 + input.throttle * 1.2);
  }

  /**
   * Nudge locally-predicted state toward the server's authoritative snapshot.
   * A gentle blend (not a snap) since with a friendly server the two rarely
   * diverge much; a hard correction would show as a visible pop.
   */
  reconcile(server: ShipKinematics): void {
    const blend = 0.15;
    this.state.position.x += (server.position.x - this.state.position.x) * blend;
    this.state.position.y += (server.position.y - this.state.position.y) * blend;
    this.state.position.z += (server.position.z - this.state.position.z) * blend;
    this.state.velocity.x += (server.velocity.x - this.state.velocity.x) * blend;
    this.state.velocity.y += (server.velocity.y - this.state.velocity.y) * blend;
    this.state.velocity.z += (server.velocity.z - this.state.velocity.z) * blend;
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
