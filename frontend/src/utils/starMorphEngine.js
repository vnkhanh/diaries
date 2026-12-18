import { SOLAR_PLANETS } from '../constants/cosmicPresets';
import {
  createRng,
  drawOrbitEllipse,
  drawSolarPlanet,
  drawSolarSystemSun,
  hexToRgba,
} from './nebulaRenderer';

// Samples evenly distributed star coordinates from offscreen drawing (text or shapes).
function sampleFromOffscreen(width, height, count, drawFn) {
  const off = document.createElement('canvas');
  off.width = Math.max(320, Math.min(960, Math.floor(width)));
  off.height = Math.max(200, Math.min(480, Math.floor(height)));
  const octx = off.getContext('2d');
  octx.clearRect(0, 0, off.width, off.height);
  drawFn(octx, off.width, off.height);

  const img = octx.getImageData(0, 0, off.width, off.height).data;
  const candidates = [];
  const step = 3;
  for (let y = 0; y < off.height; y += step) {
    for (let x = 0; x < off.width; x += step) {
      const alpha = img[(y * off.width + x) * 4 + 3];
      if (alpha > 110) {
        candidates.push({
          x: x - off.width / 2,
          y: y - off.height / 2,
        });
      }
    }
  }

  const rng = createRng(99173);
  if (candidates.length === 0) {
    return Array.from({ length: count }, () => ({
      x: (rng() - 0.5) * 200,
      y: (rng() - 0.5) * 100,
    }));
  }

  // Shuffle deterministically & pick `count` points
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  const out = [];
  for (let i = 0; i < count; i++) {
    const pt = candidates[i % candidates.length];
    out.push({
      x: pt.x + (rng() - 0.5) * 2.2,
      y: pt.y + (rng() - 0.5) * 2.2,
    });
  }
  return out;
}

export function buildFailureMorphTargets(viewportW, viewportH) {
  const count = 340;
  const boxW = Math.min(viewportW * 0.85, 760);
  const boxH = Math.min(viewportH * 0.55, 360);

  // 1. Smiley Face made of small stars
  const smiley = sampleFromOffscreen(boxW, boxH, count, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.min(w, h) * 0.34;
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#fff';
    ctx.lineWidth = Math.max(7, r * 0.11);
    ctx.lineCap = 'round';

    // Outer face circle
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Cute happy arched eyes
    ctx.lineWidth = Math.max(6, r * 0.095);
    ctx.beginPath();
    ctx.arc(cx - r * 0.36, cy - r * 0.14, r * 0.15, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + r * 0.36, cy - r * 0.14, r * 0.15, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Big cheerful smile
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.05, r * 0.52, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
  });

  // 2. Text: "THẤT BẠI"
  const failText = sampleFromOffscreen(boxW, boxH, count, (ctx, w, h) => {
    const fontSize = Math.min(92, Math.max(46, Math.floor(w * 0.13)));
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('THẤT BẠI', w / 2, h / 2);
  });

  // 3. Text: "CỤC DÀNG" + cute golden nugget icon below
  const cucDang = sampleFromOffscreen(boxW, boxH, count, (ctx, w, h) => {
    const fontSize = Math.min(88, Math.max(44, Math.floor(w * 0.125)));
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CỤC DÀNG', w / 2, h * 0.37);

    // Cute rounded golden nugget silhouette below text
    const nx = w / 2;
    const ny = h * 0.72;
    const nr = Math.min(34, h * 0.14);
    ctx.beginPath();
    ctx.moveTo(nx - nr * 1.2, ny + nr * 0.35);
    ctx.quadraticCurveTo(nx - nr * 1.3, ny - nr * 0.65, nx - nr * 0.25, ny - nr * 0.85);
    ctx.quadraticCurveTo(nx + nr * 0.75, ny - nr * 0.95, nx + nr * 1.25, ny - nr * 0.15);
    ctx.quadraticCurveTo(nx + nr * 1.35, ny + nr * 0.65, nx, ny + nr * 0.72);
    ctx.quadraticCurveTo(nx - nr * 0.95, ny + nr * 0.75, nx - nr * 1.2, ny + nr * 0.35);
    ctx.fill();
  });

  return { count, smiley, failText, cucDang };
}

export function createMorphStars(count, viewportW, viewportH) {
  const rng = createRng(48271);
  const colors = ['#fde047', '#fef08a', '#7dd3fc', '#f9a8d4', '#ffffff'];
  return Array.from({ length: count }, (_, i) => ({
    x: (rng() - 0.5) * viewportW * 0.9,
    y: (rng() - 0.5) * viewportH * 0.9,
    vx: 0,
    vy: 0,
    size: 1.5 + rng() * 2.1,
    phase: rng() * Math.PI * 2,
    color: colors[i % colors.length],
  }));
}

export function drawFourPointStar(ctx, x, y, r, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.75, 0, Math.PI * 2);
  ctx.fill();

  // Subtle cross sparkle on larger stars
  if (r > 1.7) {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(0.7, r * 0.35);
    ctx.beginPath();
    ctx.moveTo(x - r * 1.8, y);
    ctx.lineTo(x + r * 1.8, y);
    ctx.moveTo(x, y - r * 1.8);
    ctx.lineTo(x, y + r * 1.8);
    ctx.stroke();
  }
  ctx.restore();
}

export function createBigBangParticles() {
  const rng = createRng(20261215);
  const palette = ['#ffffff', '#fef08a', '#fbbf24', '#38bdf8', '#818cf8', '#f472b6', '#34d399'];
  return Array.from({ length: 340 }, (_, i) => {
    const angle = rng() * Math.PI * 2;
    const speed = 120 + Math.pow(rng(), 0.7) * 760;
    return {
      angle,
      speed,
      size: 1.2 + rng() * 2.8,
      color: palette[i % palette.length],
      phase: rng() * Math.PI * 2,
      swirl: (rng() - 0.5) * 0.8,
    };
  });
}

// Renders the 3-second Big Bang explosion that condenses into the Solar System.
export function drawBigBangSequence(ctx, width, height, progress, particles, timeSec) {
  const cx = width / 2;
  const cy = height / 2;

  ctx.fillStyle = '#03050d';
  ctx.fillRect(0, 0, width, height);

  // Phase 1 (0..0.22): Singularity compression
  if (progress < 0.22) {
    const t = progress / 0.22;
    const implosionR = (1 - t) * Math.min(width, height) * 0.45 + 6;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 + t * 2.6;
      const d = implosionR * (0.3 + ((i * 17) % 10) / 10);
      const sx = cx + Math.cos(a) * d;
      const sy = cy + Math.sin(a) * d;
      drawFourPointStar(ctx, sx, sy, 1.8 + t * 1.5, i % 2 === 0 ? '#fde047' : '#7dd3fc', 0.85);
    }

    const coreR = 10 + t * 26;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 3);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, 'rgba(254, 240, 138, 0.95)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Phase 2 (0.22..1.0): Big Bang expansion & Solar System genesis
  const bangT = (progress - 0.22) / 0.78;
  const flashAlpha = Math.max(0, 1 - bangT * 2.4);

  // Cosmic nebula background glow fading in
  const bgGlow = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(width, height) * 0.75);
  bgGlow.addColorStop(0, `rgba(29, 39, 92, ${Math.min(0.9, bangT * 1.4)})`);
  bgGlow.addColorStop(0.55, `rgba(11, 16, 40, ${Math.min(0.85, bangT * 1.2)})`);
  bgGlow.addColorStop(1, 'rgba(3, 5, 13, 0)');
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Expanding primordial shockwave rings
  for (let rIdx = 0; rIdx < 3; rIdx++) {
    const waveP = Math.max(0, bangT - rIdx * 0.06);
    if (waveP <= 0 || waveP >= 1) continue;
    const radius = waveP * Math.max(width, height) * 0.85;
    const alpha = (1 - waveP) * (0.7 - rIdx * 0.16);
    const ringCol = rIdx === 0 ? '#ffffff' : rIdx === 1 ? '#fde047' : '#38bdf8';
    ctx.strokeStyle = hexToRgba(ringCol, alpha);
    ctx.lineWidth = Math.max(1.5, (7 - rIdx * 2) * (1 - waveP * 0.6));
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Blasting star & plasma debris
  const ease = 1 - Math.pow(1 - bangT, 2.4);
  for (const p of particles) {
    const dist = ease * p.speed * 1.1;
    const angle = p.angle + p.swirl * ease;
    const px = cx + Math.cos(angle) * dist;
    const py = cy + Math.sin(angle) * dist * 0.78;
    const pAlpha = Math.max(0, 1 - bangT * 0.72);
    drawFourPointStar(ctx, px, py, p.size * (1.2 - bangT * 0.4), p.color, pAlpha);
  }

  // Initial blinding white-gold flash
  if (flashAlpha > 0) {
    const flashGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * 0.5);
    flashGrad.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha})`);
    flashGrad.addColorStop(0.35, `rgba(254, 240, 138, ${flashAlpha * 0.7})`);
    flashGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = flashGrad;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();

  // Phase 3 (0.45..1.0 of bangT): Solar System Sun & 8 Planets accrete onto orbits!
  if (bangT > 0.25) {
    const solarT = Math.min(1, (bangT - 0.25) / 0.65);
    const zoom = 0.72 + solarT * 0.2;

    for (let i = 0; i < SOLAR_PLANETS.length; i++) {
      const planet = SOLAR_PLANETS[i];
      const reveal = Math.max(0, Math.min(1, (solarT - i * 0.06) * 2.2));
      if (reveal <= 0) continue;
      drawOrbitEllipse(
        ctx,
        cx,
        cy,
        planet.radius * reveal,
        planet.incl,
        zoom,
        `rgba(148, 163, 184, ${0.14 * reveal})`,
        1,
        false
      );
      if (reveal > 0.45) {
        drawSolarPlanet(ctx, cx, cy, { ...planet, radius: planet.radius * reveal }, zoom, timeSec, reveal > 0.85);
      }
    }

    drawSolarSystemSun(ctx, cx, cy, zoom * (0.65 + solarT * 0.35), timeSec);
  }
}
