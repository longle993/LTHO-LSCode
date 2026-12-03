import { useEffect, useRef } from "react";

export function WelcomeFlow({ theme, accent, startup = false }: { theme?: string; accent?: string | null; startup?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const surface = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !surface || !ctx || theme === "High Contrast") return;

    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let color = "";
    const trail: { x: number; y: number; time: number }[] = [];
    let width = 0, height = 0, frame = 0, previousTime = 0;
    let cursor: { x: number; y: number } | undefined;
    let target: { x: number; y: number } | undefined;
    let points: { x: number; y: number; phase: number }[] = [];

    function draw(time: number) {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      while (trail.length && time - trail[0].time > 840) trail.shift();
      ctx.strokeStyle = color;
      ctx.lineCap = "round";
      for (const point of points) {
        let dx = Math.cos(point.phase) * 1.1, dy = Math.sin(point.phase) * 1.1;
        let flowX = 0, flowY = 0, weight = 0;
        for (const sample of trail) {
          const vx = point.x - sample.x, vy = point.y - sample.y;
          const distanceSquared = vx * vx + vy * vy;
          if (distanceSquared >= 180 * 180) continue;
          const distance = Math.sqrt(distanceSquared);
          const edge = Math.max(0, 1 - Math.abs(distance - 66) / 114);
          const life = Math.min(1, 1 - (time - sample.time) / 840);
          const wave = edge * edge * (3 - 2 * edge) * life * life;
          const scale = wave / Math.max(18, distance);
          flowX += (vx * .84 - vy * .54) * scale;
          flowY += (vy * .84 + vx * .54) * scale;
          weight += wave;
        }
        const strength = 1 - Math.exp(-weight * .8);
        const x = point.x + flowX * 9 / (1 + weight);
        const y = point.y + flowY * 9 / (1 + weight);
        dx += flowX * 13 / (1 + weight);
        dy += flowY * 13 / (1 + weight);
        ctx.globalAlpha = 0.13 + strength * 0.7;
        ctx.lineWidth = 1 + strength * 0.7;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + dx, y + dy);
        ctx.stroke();
      }
    }

    function tick(time: number) {
      const elapsed = previousTime ? Math.min(48, time - previousTime) : 16;
      previousTime = time;
      if (cursor && target) {
        const follow = 1 - Math.exp(-elapsed / 34);
        cursor.x += (target.x - cursor.x) * follow;
        cursor.y += (target.y - cursor.y) * follow;
        if (!trail.length || Math.hypot(cursor.x - trail[trail.length - 1].x, cursor.y - trail[trail.length - 1].y) >= 9) {
          trail.push({ ...cursor, time });
          if (trail.length > 12) trail.shift();
        }
        if (Math.hypot(cursor.x - target.x, cursor.y - target.y) < .75) target = undefined;
      }
      draw(time);
      frame = trail.length || target ? requestAnimationFrame(tick) : 0;
      if (!frame) previousTime = 0;
    }

    function resize() {
      if (!surface || !canvas || !ctx) return;
      width = surface.clientWidth;
      height = surface.clientHeight;
      color = accent || getComputedStyle(surface).getPropertyValue(startup ? "--splash-flow" : "--primary").trim();
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      points = [];
      const spacing = Math.max(23, Math.sqrt(width * height / 1000));
      for (let y = spacing / 2; y < height; y += spacing) {
        for (let x = spacing / 2; x < width; x += spacing) {
          const phase = x * 4.73 + y * 8.31;
          points.push({ x: x + Math.sin(phase) * 5, y: y + Math.cos(phase) * 5, phase });
        }
      }
      draw(performance.now());
    }

    function move(event: PointerEvent) {
      if (motion.matches || event.pointerType === "touch" || !surface) return;
      const bounds = surface.getBoundingClientRect();
      target = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
      cursor ??= { ...target };
      if (!frame) frame = requestAnimationFrame(tick);
    }

    function reset() {
      trail.length = 0;
      cursor = target = undefined;
      previousTime = 0;
      cancelAnimationFrame(frame);
      frame = 0;
      draw(performance.now());
    }

    const observer = new ResizeObserver(resize);
    observer.observe(surface);
    resize();
    surface.addEventListener("pointermove", move, { passive: true });
    motion.addEventListener("change", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      surface.removeEventListener("pointermove", move);
      motion.removeEventListener("change", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [theme, accent, startup]);

  return theme === "High Contrast" ? null : <canvas className="welcome-flow" ref={ref} aria-hidden="true" />;
}
