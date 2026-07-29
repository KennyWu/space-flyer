import type { Quat, ShipInput, Vec3 } from "./types";
import {
  BRAKE_DAMPING,
  MAX_SPEED,
  PITCH_RATE,
  ROLL_RATE,
  THRUST_ACCEL,
  VELOCITY_DAMPING,
  WORLD_RADIUS,
  YAW_RATE,
} from "./constants";

// Pure quaternion/vector math with no engine dependency, so the exact same
// integration runs on the client (Plan 1) and the authoritative server (Plan 2).

export interface ShipKinematics {
  position: Vec3;
  orientation: Quat;
  velocity: Vec3;
}

function quatMultiply(a: Quat, b: Quat): Quat {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

function quatNormalize(q: Quat): Quat {
  const len = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return { x: q.x / len, y: q.y / len, z: q.z / len, w: q.w / len };
}

function quatFromAxisAngle(axis: Vec3, angle: number): Quat {
  const half = angle / 2;
  const s = Math.sin(half);
  return { x: axis.x * s, y: axis.y * s, z: axis.z * s, w: Math.cos(half) };
}

/** Rotate a vector by a quaternion. */
export function rotateVec(v: Vec3, q: Quat): Vec3 {
  const { x, y, z, w } = q;
  // t = 2 * cross(q.xyz, v)
  const tx = 2 * (y * v.z - z * v.y);
  const ty = 2 * (z * v.x - x * v.z);
  const tz = 2 * (x * v.y - y * v.x);
  // v' = v + w*t + cross(q.xyz, t)
  return {
    x: v.x + w * tx + (y * tz - z * ty),
    y: v.y + w * ty + (z * tx - x * tz),
    z: v.z + w * tz + (x * ty - y * tx),
  };
}

const clampAxis = (v: number) => Math.max(-1, Math.min(1, v));

/** Advance a ship by dt seconds under the given input. Mutates nothing. */
export function stepShip(
  state: ShipKinematics,
  input: ShipInput,
  dt: number,
): ShipKinematics {
  // Body-local rotation from control axes.
  const pitchQ = quatFromAxisAngle(
    { x: 1, y: 0, z: 0 },
    clampAxis(input.pitch) * PITCH_RATE * dt,
  );
  const yawQ = quatFromAxisAngle(
    { x: 0, y: 1, z: 0 },
    clampAxis(input.yaw) * YAW_RATE * dt,
  );
  const rollQ = quatFromAxisAngle(
    { x: 0, y: 0, z: 1 },
    clampAxis(input.roll) * ROLL_RATE * dt,
  );
  const orientation = quatNormalize(
    quatMultiply(state.orientation, quatMultiply(yawQ, quatMultiply(pitchQ, rollQ))),
  );

  // Thrust along the ship's forward axis (-Z in three.js convention).
  const forward = rotateVec({ x: 0, y: 0, z: -1 }, orientation);
  const throttle = Math.max(0, Math.min(1, input.throttle));
  const damping = Math.pow(
    input.brake ? VELOCITY_DAMPING * BRAKE_DAMPING : VELOCITY_DAMPING,
    dt,
  );
  let vx = state.velocity.x * damping + forward.x * THRUST_ACCEL * throttle * dt;
  let vy = state.velocity.y * damping + forward.y * THRUST_ACCEL * throttle * dt;
  let vz = state.velocity.z * damping + forward.z * THRUST_ACCEL * throttle * dt;

  const speed = Math.hypot(vx, vy, vz);
  if (speed > MAX_SPEED) {
    const s = MAX_SPEED / speed;
    vx *= s;
    vy *= s;
    vz *= s;
  }

  const position = {
    x: state.position.x + vx * dt,
    y: state.position.y + vy * dt,
    z: state.position.z + vz * dt,
  };

  // Soft world boundary: clamp to the playable cube.
  position.x = Math.max(-WORLD_RADIUS, Math.min(WORLD_RADIUS, position.x));
  position.y = Math.max(-WORLD_RADIUS, Math.min(WORLD_RADIUS, position.y));
  position.z = Math.max(-WORLD_RADIUS, Math.min(WORLD_RADIUS, position.z));

  return { position, orientation, velocity: { x: vx, y: vy, z: vz } };
}

export function shipSpeed(state: ShipKinematics): number {
  return Math.hypot(state.velocity.x, state.velocity.y, state.velocity.z);
}
