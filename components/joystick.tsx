import type { PointerEvent } from "react";

const radius = 32;

export function Joystick({ move }: { move: (x: number, y: number) => void }) {
  function steer(event: PointerEvent<HTMLDivElement>) {
    const pad = event.currentTarget;
    if (!pad.hasPointerCapture(event.pointerId)) return;
    const rect = pad.getBoundingClientRect();
    const dx = event.clientX - rect.left - rect.width / 2;
    const dy = event.clientY - rect.top - rect.height / 2;
    const factor = Math.max(radius, Math.hypot(dx, dy));
    pad.style.setProperty("--pad", `translate(${(dx * radius) / factor}px,${(dy * radius) / factor}px)`);
    move(dx / factor, dy / factor);
  }

  return (
    <div
      className="pad"
      aria-label="移动摇杆"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        steer(event);
      }}
      onPointerMove={steer}
      onLostPointerCapture={(event) => {
        event.currentTarget.style.removeProperty("--pad");
        move(0, 0);
      }}
    >
      <span className="pad-cross" aria-hidden="true" />
      <i />
    </div>
  );
}
