"use client";
import React, { useEffect, useRef, useState } from "react";

type Vec = { x: number; y: number };

type Bird = {
  position: Vec;
  velocity: Vec;
  radius: number;
  inFlight: boolean;
  launched: boolean;
};

type Pig = {
  id: number;
  position: Vec;
  radius: number;
  alive: boolean;
};

type Block = {
  position: Vec;
  size: { w: number; h: number };
};

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

const distance = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

const deviceRatio = () => (typeof window !== "undefined" ? Math.max(1, Math.min(2, window.devicePixelRatio || 1)) : 1);

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [win, setWin] = useState(false);
  const levelRef = useRef(1);

  const world = useRef({
    width: 900,
    height: 520,
    gravity: 1600, // px/s^2
    groundY: 460,
    wind: 0,
  });

  const slingshot = useRef({
    anchor: { x: 120, y: 380 },
    bandMax: 110,
  });

  const birdRef = useRef<Bird>({
    position: { x: 120, y: 380 },
    velocity: { x: 0, y: 0 },
    radius: 16,
    inFlight: false,
    launched: false,
  });

  const pigsRef = useRef<Pig[]>([]);
  const blocksRef = useRef<Block[]>([]);
  const dragging = useRef(false);
  const dragPoint = useRef<Vec | null>(null);

  const resetLevel = (level = levelRef.current) => {
    const pigs: Pig[] = [];
    const blocks: Block[] = [];

    // Simple handcrafted levels
    if (level % 3 === 1) {
      // Pyramid of blocks with pigs
      const baseX = 600;
      const baseY = world.current.groundY;
      const bw = 60, bh = 20;
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 6 - i; j++) {
          blocks.push({ position: { x: baseX + j * (bw + 4) + i * 30, y: baseY - i * (bh + 6) }, size: { w: bw, h: bh } });
        }
      }
      pigs.push({ id: 1, position: { x: baseX + 90, y: baseY - 5 * (bh + 6) - 30 }, radius: 16, alive: true });
      pigs.push({ id: 2, position: { x: baseX + 220, y: baseY - 3 * (bh + 6) - 30 }, radius: 16, alive: true });
      pigs.push({ id: 3, position: { x: baseX + 310, y: baseY - 2 * (bh + 6) - 26 }, radius: 16, alive: true });
    } else if (level % 3 === 2) {
      // Fortress
      const x = 650; const y = world.current.groundY;
      const bw = 40, bh = 24;
      for (let i = 0; i < 5; i++) blocks.push({ position: { x: x + i * (bw + 3), y }, size: { w: bw, h: bh } });
      for (let i = 0; i < 4; i++) blocks.push({ position: { x: x + i * (bw + 3) + 20, y: y - (bh + 6) }, size: { w: bw, h: bh } });
      pigs.push({ id: 1, position: { x: x + 60, y: y - 2 * (bh + 6) - 20 }, radius: 18, alive: true });
      pigs.push({ id: 2, position: { x: x + 140, y: y - 2 * (bh + 6) - 20 }, radius: 18, alive: true });
    } else {
      // Scattered targets
      const y = world.current.groundY;
      pigs.push({ id: 1, position: { x: 560, y: y - 30 }, radius: 16, alive: true });
      pigs.push({ id: 2, position: { x: 650, y: y - 30 }, radius: 16, alive: true });
      pigs.push({ id: 3, position: { x: 760, y: y - 30 }, radius: 16, alive: true });
      blocks.push({ position: { x: 720, y }, size: { w: 160, h: 22 } });
    }

    pigsRef.current = pigs;
    blocksRef.current = blocks;
    birdRef.current = {
      position: { ...slingshot.current.anchor },
      velocity: { x: 0, y: 0 },
      radius: 16,
      inFlight: false,
      launched: false,
    };
    setScore(0);
    setWin(false);
  };

  useEffect(() => { resetLevel(1); }, []);

  // Input handlers
  useEffect(() => {
    const canvas = canvasRef.current!;
    const rectForEvent = (e: MouseEvent | TouchEvent) => canvas.getBoundingClientRect();

    const getPointer = (e: MouseEvent | TouchEvent): Vec => {
      if (e instanceof TouchEvent) {
        const t = e.touches[0] || e.changedTouches[0];
        return { x: t.clientX, y: t.clientY };
      }
      const m = e as MouseEvent;
      return { x: m.clientX, y: m.clientY };
    };

    const onDown = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      const rect = rectForEvent(e);
      const p = getPointer(e);
      const local = { x: p.x - rect.left, y: p.y - rect.top };
      const anchor = slingshot.current.anchor;
      if (distance(local, anchor) < 60 && !birdRef.current.inFlight) {
        dragging.current = true;
        dragPoint.current = local;
      }
    };

    const onMove = (e: MouseEvent | TouchEvent) => {
      if (!dragging.current) return;
      const rect = rectForEvent(e);
      const p = getPointer(e);
      const local = { x: p.x - rect.left, y: p.y - rect.top };
      const anchor = slingshot.current.anchor;
      const dir = { x: local.x - anchor.x, y: local.y - anchor.y };
      const mag = Math.hypot(dir.x, dir.y);
      const max = slingshot.current.bandMax;
      const scale = mag > max ? max / mag : 1;
      dragPoint.current = { x: anchor.x + dir.x * scale, y: anchor.y + dir.y * scale };
      birdRef.current.position = dragPoint.current;
    };

    const onUp = (e: MouseEvent | TouchEvent) => {
      if (!dragging.current) return;
      dragging.current = false;
      const anchor = slingshot.current.anchor;
      const pulled = dragPoint.current || anchor;
      const dx = pulled.x - anchor.x;
      const dy = pulled.y - anchor.y;
      const power = Math.min(slingshot.current.bandMax, Math.hypot(dx, dy));
      const angle = Math.atan2(dy, dx);
      const speed = power * 7; // tuning factor
      birdRef.current.velocity = { x: -Math.cos(angle) * speed, y: -Math.sin(angle) * speed };
      birdRef.current.inFlight = true;
      birdRef.current.launched = true;
      dragPoint.current = null;
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "r") resetLevel();
      if (e.key.toLowerCase() === "n") { levelRef.current += 1; resetLevel(levelRef.current); }
    };

    canvas.addEventListener("mousedown", onDown);
    canvas.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);

    canvas.addEventListener("touchstart", onDown, { passive: false });
    canvas.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onUp);

    window.addEventListener("keydown", onKey);

    return () => {
      canvas.removeEventListener("mousedown", onDown);
      canvas.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);

      canvas.removeEventListener("touchstart", onDown);
      canvas.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onUp);

      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // Simulation & rendering
  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;

    let raf = 0;
    let last = performance.now();

    const resize = () => {
      const ratio = deviceRatio();
      const { width, height } = world.current;
      canvas.width = Math.floor(width * ratio);
      canvas.height = Math.floor(height * ratio);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    resize();
    const onResize = () => resize();
    window.addEventListener("resize", onResize);

    const tick = (now: number) => {
      const dt = clamp((now - last) / 1000, 0, 1 / 20); // cap delta
      last = now;
      step(dt);
      draw();
      raf = requestAnimationFrame(tick);
    };

    const step = (dt: number) => {
      const bird = birdRef.current;
      const g = world.current.gravity;

      if (bird.inFlight) {
        bird.velocity.x += world.current.wind * dt;
        bird.velocity.y += g * dt;
        bird.position.x += bird.velocity.x * dt;
        bird.position.y += bird.velocity.y * dt;

        // Collide with ground
        if (bird.position.y + bird.radius > world.current.groundY) {
          bird.position.y = world.current.groundY - bird.radius;
          bird.velocity.y *= -0.45; // bounce
          bird.velocity.x *= 0.65; // friction
          if (Math.hypot(bird.velocity.x, bird.velocity.y) < 60) {
            bird.inFlight = false;
          }
        }

        // Collide with pigs
        pigsRef.current.forEach((pig) => {
          if (!pig.alive) return;
          const d = distance(bird.position, pig.position);
          if (d < bird.radius + pig.radius) {
            const impact = Math.hypot(bird.velocity.x, bird.velocity.y);
            if (impact > 280) {
              pig.alive = false;
              setScore((s) => s + 100);
            } else {
              // simple push effect
              const nx = (pig.position.x - bird.position.x) / d;
              const ny = (pig.position.y - bird.position.y) / d;
              bird.velocity.x += -nx * 120;
              bird.velocity.y += -ny * 120;
            }
          }
        });

        // Collide with blocks (AABB vs circle)
        blocksRef.current.forEach((b) => {
          const closestX = clamp(bird.position.x, b.position.x, b.position.x + b.size.w);
          const closestY = clamp(bird.position.y, b.position.y - b.size.h, b.position.y);
          const dx = bird.position.x - closestX;
          const dy = bird.position.y - closestY;
          const dist2 = dx * dx + dy * dy;
          if (dist2 < bird.radius * bird.radius) {
            const d = Math.sqrt(dist2) || 0.0001;
            const nx = dx / d; const ny = dy / d;
            // push out
            bird.position.x = closestX + nx * (bird.radius + 0.1);
            bird.position.y = closestY + ny * (bird.radius + 0.1);
            // reflect velocity
            const dot = bird.velocity.x * nx + bird.velocity.y * ny;
            bird.velocity.x -= 1.8 * dot * nx;
            bird.velocity.y -= 1.8 * dot * ny;
            bird.velocity.x *= 0.85; bird.velocity.y *= 0.85;
          }
        });

        // Out of bounds
        if (bird.position.x > world.current.width + 200 || bird.position.x < -200 || bird.position.y > world.current.height + 200) {
          bird.inFlight = false;
        }
      } else {
        // If not in flight and launched, auto reset after a short time
        if (bird.launched) {
          idleTime += dt;
          if (idleTime > 1.0) {
            bird.launched = false;
            bird.position = { ...slingshot.current.anchor };
            bird.velocity = { x: 0, y: 0 };
            idleTime = 0;
          }
        }
      }

      // Win detection
      if (!win && pigsRef.current.every((p) => !p.alive)) {
        setWin(true);
      }
    };

    let idleTime = 0;

    const draw = () => {
      const { width, height, groundY } = world.current;
      ctx.clearRect(0, 0, width, height);

      // Background sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, "#0c1331");
      sky.addColorStop(1, "#1a1f42");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Ground
      ctx.fillStyle = "#2b6e3f";
      ctx.fillRect(0, groundY, width, height - groundY);
      ctx.fillStyle = "#224c2f";
      for (let x = 0; x < width; x += 24) ctx.fillRect(x, groundY - 6, 16, 6);

      // Blocks
      blocksRef.current.forEach((b) => {
        ctx.fillStyle = "#8a7a5c";
        ctx.fillRect(b.position.x, b.position.y - b.size.h, b.size.w, b.size.h);
        ctx.strokeStyle = "#4e4637";
        ctx.lineWidth = 2;
        ctx.strokeRect(b.position.x, b.position.y - b.size.h, b.size.w, b.size.h);
      });

      // Pigs
      pigsRef.current.forEach((p) => {
        if (!p.alive) return;
        ctx.beginPath();
        ctx.arc(p.position.x, p.position.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#7ed957";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#3a6f28";
        ctx.stroke();
        // eyes
        ctx.fillStyle = "#173818";
        ctx.beginPath(); ctx.arc(p.position.x - 5, p.position.y - 3, 2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(p.position.x + 5, p.position.y - 3, 2, 0, Math.PI * 2); ctx.fill();
        // snout
        ctx.fillStyle = "#9eea76";
        ctx.beginPath(); ctx.arc(p.position.x, p.position.y + 4, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#4a9642";
        ctx.beginPath(); ctx.arc(p.position.x - 2, p.position.y + 4, 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(p.position.x + 2, p.position.y + 4, 1.5, 0, Math.PI * 2); ctx.fill();
      });

      // Slingshot posts
      const anchor = slingshot.current.anchor;
      ctx.lineWidth = 10;
      ctx.strokeStyle = "#4a2e1b";
      ctx.beginPath();
      ctx.moveTo(anchor.x - 18, anchor.y + 60);
      ctx.lineTo(anchor.x - 18, anchor.y - 30);
      ctx.moveTo(anchor.x + 18, anchor.y + 60);
      ctx.lineTo(anchor.x + 18, anchor.y - 30);
      ctx.stroke();

      // Band
      if (dragPoint.current && !birdRef.current.inFlight) {
        ctx.lineWidth = 6;
        ctx.strokeStyle = "#9f5a2a";
        ctx.beginPath();
        ctx.moveTo(anchor.x - 18, anchor.y - 24);
        ctx.lineTo(dragPoint.current.x, dragPoint.current.y);
        ctx.lineTo(anchor.x + 18, anchor.y - 24);
        ctx.stroke();
      }

      // Bird
      const bird = birdRef.current;
      ctx.beginPath();
      ctx.arc(bird.position.x, bird.position.y, bird.radius, 0, Math.PI * 2);
      ctx.fillStyle = "#ff5252";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#8a1e1e";
      ctx.stroke();

      // Aim guide
      if (!bird.inFlight && dragPoint.current) {
        const dx = anchor.x - dragPoint.current.x;
        const dy = anchor.y - dragPoint.current.y;
        const angle = Math.atan2(dy, dx);
        const len = Math.min(110, Math.hypot(dx, dy));
        ctx.setLineDash([6, 8]);
        ctx.strokeStyle = "rgba(255,255,255,0.5)";
        ctx.beginPath();
        ctx.moveTo(anchor.x, anchor.y);
        for (let i = 1; i <= 6; i++) {
          const t = i / 6;
          const px = anchor.x + Math.cos(angle) * len * t * 1.2;
          const py = anchor.y + Math.sin(angle) * len * t * 1.2;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [win]);

  return (
    <div className="canvas-wrap" style={{ width: 900, height: 520, position: "relative" }}>
      <canvas ref={canvasRef} />
      <div className="badge">Level {levelRef.current}</div>
      <div className="score">Score: {score}</div>
      <div className="hud">
        <button onClick={() => resetLevel()}>Reset (R)</button>
        <button onClick={() => { levelRef.current += 1; resetLevel(levelRef.current); }}>Next Level (N)</button>
      </div>
      {win && (
        <div className="overlay">
          <div className="win">You win! All pigs eliminated 🎉</div>
        </div>
      )}
    </div>
  );
}
