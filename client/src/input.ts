import type { ShipInput } from "@space/shared";

const pressed = new Set<string>();

window.addEventListener("keydown", (e) => {
  pressed.add(e.code);
  if (e.code === "Space") e.preventDefault();
});
window.addEventListener("keyup", (e) => pressed.delete(e.code));
window.addEventListener("blur", () => pressed.clear());

let throttle = 0;

const axis = (neg: boolean, pos: boolean) => (pos ? 1 : 0) - (neg ? 1 : 0);

/** Sample current keyboard state into a ShipInput. Throttle is sticky: W/S adjust it. */
export function sampleInput(dt: number): ShipInput {
  const throttleDelta = axis(pressed.has("KeyS"), pressed.has("KeyW"));
  throttle = Math.max(0, Math.min(1, throttle + throttleDelta * dt * 0.8));

  return {
    throttle,
    // Pull back (Down/K) pitches nose up, flight-sim style.
    pitch: axis(
      pressed.has("ArrowDown") || pressed.has("KeyK"),
      pressed.has("ArrowUp") || pressed.has("KeyI"),
    ),
    yaw: axis(
      pressed.has("ArrowRight") || pressed.has("KeyL"),
      pressed.has("ArrowLeft") || pressed.has("KeyJ"),
    ),
    roll: axis(pressed.has("KeyE"), pressed.has("KeyQ")),
    brake: pressed.has("Space"),
  };
}

export function currentThrottle(): number {
  return throttle;
}
