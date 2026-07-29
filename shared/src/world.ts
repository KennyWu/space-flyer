import type { Vec3 } from "./types";

export interface PlanetDef {
  name: string;
  position: Vec3;
  radius: number;
  /** Base surface color, hex. */
  color: number;
  /** Optional ring system (Plan 3 draws these; defined now for data stability). */
  rings?: { innerRadius: number; outerRadius: number; color: number };
}

export const SUN = {
  name: "Sol",
  position: { x: 0, y: 0, z: 0 } as Vec3,
  radius: 400,
  color: 0xffc040,
};

export const PLANETS: PlanetDef[] = [
  {
    name: "Ember",
    position: { x: 1400, y: 60, z: -300 },
    radius: 90,
    color: 0xc96a3b,
  },
  {
    name: "Verdia",
    position: { x: -2200, y: -120, z: 1500 },
    radius: 160,
    color: 0x4c9e5f,
  },
  {
    name: "Thal",
    position: { x: 900, y: 250, z: 3100 },
    radius: 210,
    color: 0x5a7fd4,
  },
  {
    name: "Maren",
    position: { x: -3400, y: 400, z: -2600 },
    radius: 260,
    color: 0x8d6cc4,
    rings: { innerRadius: 340, outerRadius: 520, color: 0xbfa88a },
  },
  {
    name: "Grit",
    position: { x: 3800, y: -300, z: 1900 },
    radius: 70,
    color: 0x9b9b8f,
  },
];

/** Where new ships appear: offset from the sun, outside every planet. */
export const SPAWN_POSITION: Vec3 = { x: 0, y: 100, z: 1000 };
