import { useEffect, useRef } from 'react';

interface TrailPoint {
  x: number;
  y: number;
}

const STRIPE_COUNT = 8;
const SPOTLIGHT_PERIOD_MS = 3600;
const PLAYER_PERIOD_MS = 5200;
const BALL_PERIOD_MS = 4600;
const TRAIL_STEPS = 10;

interface PlayerOrbit {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  phase: number;
  freqX: number;
  freqY: number;
  color: string;
  glow: string;
}

const PLAYERS: PlayerOrbit[] = [
  // Home team (Electric Blue, left half)
  {
    cx: 0.21,
    cy: 0.3,
    rx: 0.055,
    ry: 0.09,
    phase: 0.2,
    freqX: 1,
    freqY: 1.5,
    color: '#1F9BFF',
    glow: 'rgba(31, 155, 255, 0.55)',
  },
  {
    cx: 0.31,
    cy: 0.52,
    rx: 0.065,
    ry: 0.13,
    phase: 2.1,
    freqX: 1,
    freqY: 1,
    color: '#1F9BFF',
    glow: 'rgba(31, 155, 255, 0.55)',
  },
  {
    cx: 0.23,
    cy: 0.72,
    rx: 0.06,
    ry: 0.09,
    phase: 4.0,
    freqX: 1.2,
    freqY: 1,
    color: '#1F9BFF',
    glow: 'rgba(31, 155, 255, 0.55)',
  },
  // Away team (Crimson Pink, right half)
  {
    cx: 0.79,
    cy: 0.29,
    rx: 0.055,
    ry: 0.09,
    phase: 1.0,
    freqX: 1,
    freqY: 1.4,
    color: '#FF2E6A',
    glow: 'rgba(255, 46, 106, 0.55)',
  },
  {
    cx: 0.69,
    cy: 0.51,
    rx: 0.065,
    ry: 0.13,
    phase: 3.1,
    freqX: 1,
    freqY: 1,
    color: '#FF2E6A',
    glow: 'rgba(255, 46, 106, 0.55)',
  },
  {
    cx: 0.77,
    cy: 0.73,
    rx: 0.06,
    ry: 0.09,
    phase: 5.0,
    freqX: 1.2,
    freqY: 1,
    color: '#FF2E6A',
    glow: 'rgba(255, 46, 106, 0.55)',
  },
];

function getBallPosition(phaseRad: number, w: number, h: number): TrailPoint {
  // Smooth figure-eight / infinity trajectory staying cleanly inside pitch lines.
  const padX = w * 0.14;
  const padY = h * 0.18;
  const usableW = w - padX * 2;
  const usableH = h - padY * 2;
  const t = phaseRad;
  const x = w * 0.5 + Math.sin(t) * usableW * 0.44;
  const y = h * 0.5 + (Math.sin(t * 2) * usableH * 0.36 + Math.cos(t * 3) * usableH * 0.06);
  return { x, y };
}

function drawPitchFrame(ctx: CanvasRenderingContext2D, w: number, h: number, elapsedMs: number) {
  ctx.clearRect(0, 0, w, h);

  // 1) 8 alternating vertical mowed-grass stripes
  const stripeW = w / STRIPE_COUNT;
  for (let i = 0; i < STRIPE_COUNT; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#0A4D2A' : '#106839';
    ctx.fillRect(i * stripeW, 0, stripeW + 0.5, h);
  }

  // 2) Sweeping horizontal radial spotlight glow (3600ms reversing)
  const spotRaw = (elapsedMs % (SPOTLIGHT_PERIOD_MS * 2)) / SPOTLIGHT_PERIOD_MS;
  const spotT = spotRaw <= 1 ? spotRaw : 2 - spotRaw;
  const spotEase = 0.5 - 0.5 * Math.cos(Math.PI * spotT);
  const spotX = w * (0.18 + spotEase * 0.64);
  const spotGrad = ctx.createRadialGradient(spotX, h * 0.5, w * 0.03, spotX, h * 0.5, w * 0.46);
  spotGrad.addColorStop(0, 'rgba(114, 255, 58, 0.22)');
  spotGrad.addColorStop(0.55, 'rgba(57, 217, 59, 0.08)');
  spotGrad.addColorStop(1, 'rgba(4, 17, 34, 0)');
  ctx.fillStyle = spotGrad;
  ctx.fillRect(0, 0, w, h);

  // 3) Subtle top/bottom dark vignette
  const vig = ctx.createLinearGradient(0, 0, 0, h);
  vig.addColorStop(0, 'rgba(2, 10, 18, 0.36)');
  vig.addColorStop(0.25, 'rgba(2, 10, 18, 0.04)');
  vig.addColorStop(0.75, 'rgba(2, 10, 18, 0.04)');
  vig.addColorStop(1, 'rgba(2, 10, 18, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 4) Crisp white broadcast pitch markings
  const mx = w * 0.065;
  const my = h * 0.1;
  const pw = w - mx * 2;
  const ph = h - my * 2;
  const midX = w * 0.5;
  const midY = h * 0.5;
  const lw = Math.max(0.8, Math.min(1.4, w / 120));

  ctx.save();
  ctx.strokeStyle = 'rgba(241, 255, 245, 0.78)';
  ctx.fillStyle = 'rgba(241, 255, 245, 0.85)';
  ctx.lineWidth = lw;

  // Outer pitch boundary
  ctx.strokeRect(mx, my, pw, ph);

  // Corner arcs
  const cr = Math.min(pw, ph) * 0.06;
  ctx.beginPath();
  ctx.arc(mx, my, cr, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mx + pw, my, cr, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mx + pw, my + ph, cr, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mx, my + ph, cr, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(midX, my);
  ctx.lineTo(midX, my + ph);
  ctx.stroke();

  // Center circle & spot
  const cRadius = ph * 0.19;
  ctx.beginPath();
  ctx.arc(midX, midY, cRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, midY, lw * 1.4, 0, Math.PI * 2);
  ctx.fill();

  // 18-yard boxes
  const box18W = pw * 0.16;
  const box18H = ph * 0.56;
  ctx.strokeRect(mx, midY - box18H / 2, box18W, box18H);
  ctx.strokeRect(mx + pw - box18W, midY - box18H / 2, box18W, box18H);

  // 6-yard boxes
  const box6W = pw * 0.06;
  const box6H = ph * 0.28;
  ctx.strokeRect(mx, midY - box6H / 2, box6W, box6H);
  ctx.strokeRect(mx + pw - box6W, midY - box6H / 2, box6W, box6H);

  // Penalty spots
  const penXOffset = pw * 0.11;
  ctx.beginPath();
  ctx.arc(mx + penXOffset, midY, lw * 1.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mx + pw - penXOffset, midY, lw * 1.15, 0, Math.PI * 2);
  ctx.fill();

  // Penalty D-arcs
  const dRad = ph * 0.135;
  ctx.beginPath();
  ctx.arc(mx + penXOffset, midY, dRad, -0.78, 0.78);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mx + pw - penXOffset, midY, dRad, Math.PI - 0.78, Math.PI + 0.78);
  ctx.stroke();

  // Mini goal mouths extending slightly outside end lines
  const goalW = mx * 0.48;
  const goalH = ph * 0.22;
  ctx.strokeRect(mx - goalW, midY - goalH / 2, goalW, goalH);
  ctx.strokeRect(mx + pw, midY - goalH / 2, goalW, goalH);
  ctx.restore();

  // 5) 6 animated patrol players (3 home blue, 3 away crimson)
  const pAngle = (elapsedMs / PLAYER_PERIOD_MS) * Math.PI * 2;
  const pRadius = Math.max(2.6, Math.min(4.6, w / 34));
  for (const p of PLAYERS) {
    const px = (p.cx + Math.cos(pAngle * p.freqX + p.phase) * p.rx) * w;
    const py = (p.cy + Math.sin(pAngle * p.freqY + p.phase * 1.3) * p.ry) * h;

    // Outer aura
    const aura = ctx.createRadialGradient(px, py, pRadius * 0.4, px, py, pRadius * 2.5);
    aura.addColorStop(0, p.glow);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(px, py, pRadius * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Colored core + thin white border
    ctx.beginPath();
    ctx.arc(px, py, pRadius, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
    ctx.lineWidth = Math.max(0.8, pRadius * 0.28);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.stroke();
  }

  // 6) Passing ball & 10-step fading lime/cyan meteor trail
  const ballPhase = (elapsedMs / BALL_PERIOD_MS) * Math.PI * 2;
  const trailPoints: TrailPoint[] = [];
  for (let i = TRAIL_STEPS; i >= 0; i--) {
    const stepPhase = ballPhase - i * 0.105;
    trailPoints.push(getBallPosition(stepPhase, w, h));
  }

  // Glowing curved stroke trail
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < trailPoints.length - 1; i++) {
    const ratio = (i + 1) / trailPoints.length;
    ctx.beginPath();
    ctx.moveTo(trailPoints[i].x, trailPoints[i].y);
    ctx.lineTo(trailPoints[i + 1].x, trailPoints[i + 1].y);
    ctx.lineWidth = Math.max(1, ratio * pRadius * 1.15);
    ctx.strokeStyle =
      i % 2 === 0 ? `rgba(114, 255, 58, ${ratio * 0.48})` : `rgba(75, 226, 255, ${ratio * 0.4})`;
    ctx.stroke();
  }
  // Trail dots
  for (let i = 0; i < trailPoints.length - 1; i++) {
    const ratio = (i + 1) / trailPoints.length;
    ctx.beginPath();
    ctx.arc(trailPoints[i].x, trailPoints[i].y, ratio * pRadius * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(114, 255, 58, ${ratio * 0.5})`;
    ctx.fill();
  }
  ctx.restore();

  // Ball with subtle bounce radius (1 ± 0.14)
  const current = trailPoints[trailPoints.length - 1];
  const bounce = 1 + 0.14 * Math.abs(Math.sin(ballPhase * 3));
  const bRad = Math.max(2.6, Math.min(4.8, w / 33)) * bounce;

  const ballGlow = ctx.createRadialGradient(
    current.x,
    current.y,
    bRad * 0.5,
    current.x,
    current.y,
    bRad * 2.4,
  );
  ballGlow.addColorStop(0, 'rgba(114, 255, 58, 0.55)');
  ballGlow.addColorStop(1, 'rgba(114, 255, 58, 0)');
  ctx.fillStyle = ballGlow;
  ctx.beginPath();
  ctx.arc(current.x, current.y, bRad * 2.4, 0, Math.PI * 2);
  ctx.fill();

  // White ball + outline
  ctx.beginPath();
  ctx.arc(current.x, current.y, bRad, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = Math.max(0.7, bRad * 0.22);
  ctx.strokeStyle = '#0F172A';
  ctx.stroke();

  // Center pentagon dot
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const vx = current.x + Math.cos(a) * bRad * 0.42;
    const vy = current.y + Math.sin(a) * bRad * 0.42;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.fillStyle = '#0F172A';
  ctx.fill();
}

export default function LivePitchCanvas({ label }: { label: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let rafId: number | null = null;
    let startTs: number | null = null;
    let visible = true;
    let tabActive = !document.hidden;
    let cssW = 140;
    let cssH = 54;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssW = rect.width;
      cssH = rect.height;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reducedMotion || !visible || !tabActive) {
        drawPitchFrame(ctx, cssW, cssH, 800);
      }
    };

    const tick = (ts: number) => {
      if (startTs === null) startTs = ts;
      drawPitchFrame(ctx, cssW, cssH, ts - startTs);
      rafId = window.requestAnimationFrame(tick);
    };

    const syncLoop = () => {
      const shouldRun = visible && tabActive && !reducedMotion;
      if (shouldRun && rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      } else if (!shouldRun && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              visible = entries.some((entry) => entry.isIntersecting);
              syncLoop();
            },
            { threshold: 0.05 },
          )
        : null;
    io?.observe(wrap);

    const onVisibility = () => {
      tabActive = !document.hidden;
      syncLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    syncLoop();

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div ref={wrapRef} className="fb-live-pitch-shell" role="img" aria-label={label}>
      <canvas ref={canvasRef} className="fb-live-pitch-canvas" />
    </div>
  );
}
