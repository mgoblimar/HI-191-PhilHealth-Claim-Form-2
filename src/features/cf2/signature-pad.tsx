"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";

const WIDTH = 600;
const HEIGHT = 200;

/** Draw with a mouse, pen or finger. Gives a PNG data URL, or null when empty. */
export function SignaturePad({ onChange }: { onChange: (image: string | null) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);

  useEffect(() => {
    const context = canvasRef.current?.getContext("2d");
    if (!context) return;
    context.lineWidth = 3;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#14291a";
  }, []);

  /** The canvas is scaled by CSS, so pointer positions have to be scaled back. */
  function position(event: PointerEvent<HTMLCanvasElement>): [number, number] {
    const box = event.currentTarget.getBoundingClientRect();
    return [
      ((event.clientX - box.left) * WIDTH) / box.width,
      ((event.clientY - box.top) * HEIGHT) / box.height,
    ];
  }

  function start(event: PointerEvent<HTMLCanvasElement>) {
    const context = event.currentTarget.getContext("2d");
    if (!context) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    isDrawing.current = true;
    context.beginPath();
    context.moveTo(...position(event));
  }

  function draw(event: PointerEvent<HTMLCanvasElement>) {
    const context = event.currentTarget.getContext("2d");
    if (!context || !isDrawing.current) return;
    context.lineTo(...position(event));
    context.stroke();
    if (!hasInk) setHasInk(true);
  }

  function stop(event: PointerEvent<HTMLCanvasElement>) {
    if (!isDrawing.current) return;
    isDrawing.current = false;
    if (hasInk) onChange(event.currentTarget.toDataURL("image/png"));
  }

  function clear() {
    canvasRef.current?.getContext("2d")?.clearRect(0, 0, WIDTH, HEIGHT);
    setHasInk(false);
    onChange(null);
  }

  return (
    <div>
      <canvas
        ref={canvasRef}
        width={WIDTH}
        height={HEIGHT}
        role="img"
        aria-label={hasInk ? "Your drawn signature" : "Empty signature box"}
        className="w-full max-w-[600px] touch-none rounded border border-ink/40 bg-paper"
        onPointerDown={start}
        onPointerMove={draw}
        onPointerUp={stop}
        onPointerCancel={stop}
      />
      <button type="button" className="link mt-2 text-sm" onClick={clear}>
        Clear signature
      </button>
    </div>
  );
}
