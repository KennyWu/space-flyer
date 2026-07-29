import * as THREE from "three";
import { PLANETS, SUN, WORLD_RADIUS } from "@space/shared";

function makeStarfield(): THREE.Points {
  const count = 4000;
  const positions = new Float32Array(count * 3);
  const radius = WORLD_RADIUS * 2.2;
  for (let i = 0; i < count; i++) {
    // Random direction on the sphere so stars surround the whole world.
    const u = Math.random() * 2 - 1;
    const theta = Math.random() * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    positions[i * 3] = r * Math.cos(theta) * radius;
    positions[i * 3 + 1] = u * radius;
    positions[i * 3 + 2] = r * Math.sin(theta) * radius;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 14,
    sizeAttenuation: true,
    fog: false,
  });
  return new THREE.Points(geometry, material);
}

function makeSun(): THREE.Group {
  const group = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(SUN.radius, 48, 32),
    new THREE.MeshBasicMaterial({ color: SUN.color }),
  );
  // Additive glow shell around the core.
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(SUN.radius * 1.35, 48, 32),
    new THREE.MeshBasicMaterial({
      color: SUN.color,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  group.add(core, glow);
  group.position.set(SUN.position.x, SUN.position.y, SUN.position.z);

  const light = new THREE.PointLight(0xfff2d5, 3, 0, 0.15);
  group.add(light);
  return group;
}

function makePlanets(): THREE.Group {
  const group = new THREE.Group();
  for (const def of PLANETS) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(def.radius, 40, 28),
      new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.9 }),
    );
    mesh.position.set(def.position.x, def.position.y, def.position.z);
    mesh.name = def.name;
    group.add(mesh);
  }
  return group;
}

export function buildEnvironment(scene: THREE.Scene): void {
  scene.add(makeStarfield());
  scene.add(makeSun());
  scene.add(makePlanets());
  scene.add(new THREE.AmbientLight(0x404060, 0.5));
}
