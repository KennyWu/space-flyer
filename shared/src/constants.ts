/** Server simulation rate (Hz) — used in Plan 2. */
export const TICK_RATE = 20;

/** Max forward speed at full throttle, units/s. */
export const MAX_SPEED = 120;

/** Forward acceleration at full throttle, units/s^2. */
export const THRUST_ACCEL = 60;

/** Fraction of velocity kept per second (arcade damping). */
export const VELOCITY_DAMPING = 0.6;

/** Extra damping factor per second while braking. */
export const BRAKE_DAMPING = 0.05;

/** Max rotation rates, radians/s. */
export const PITCH_RATE = 1.6;
export const YAW_RATE = 1.1;
export const ROLL_RATE = 2.4;

/** Half-extent of the playable cube around the origin. */
export const WORLD_RADIUS = 6000;
