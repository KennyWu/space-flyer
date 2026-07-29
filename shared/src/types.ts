export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

/** Normalized control axes, each in [-1, 1] except throttle in [0, 1]. */
export interface ShipInput {
  throttle: number;
  pitch: number;
  yaw: number;
  roll: number;
  /** Brake flag: bleeds off velocity faster than natural damping. */
  brake: boolean;
}

export interface PlayerState {
  id: string;
  name: string;
  position: Vec3;
  orientation: Quat;
  velocity: Vec3;
  /** Current forward speed, for HUD display. */
  speed: number;
}
