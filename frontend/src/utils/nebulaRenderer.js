// Deterministic pseudo-random generator & cosmic rendering helpers for GalaxyCanvas

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hexToRgba(hex, alpha) {
  if (!hex || hex[0] !== '#' || (hex.length !== 7 && hex.length !== 4)) {
    return `rgba(148, 163, 184, ${alpha})`;
  }
  let full = hex;
  if (hex.length === 4) {
    full = `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  }
  const r = parseInt(full.slice(1, 3), 16);
  const g = parseInt(full.slice(3, 5), 16);
  const b = parseInt(full.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Pre-generate deterministic star/gas particles for a diary nebula so rendering is smooth at 60fps.
export function buildNebulaParticles(diary) {
  const seed = hashString(diary.id || diary.title || 'nebula');
  const rng = createRng(seed);
  const particles = [];
  const type = diary.nebula_type || 'spiral';
  const count = type === 'cluster' ? 46 : 42;

  for (let i = 0; i < count; i++) {
    let x = 0;
    let y = 0;
    let radius = 1.2 + rng() * 2.2;
    let alpha = 0.35 + rng() * 0.6;
    const useSecondary = rng() > 0.45;

    if (type === 'spiral') {
      const arm = i % 2;
      const t = i / count;
      const angle = t * Math.PI * 3.1 + arm * Math.PI + (rng() - 0.5) * 0.45;
      const dist = 3 + t * 22;
      x = Math.cos(angle) * dist;
      y = Math.sin(angle) * dist * 0.65;
      radius = (1.1 - t * 0.4) * (1.2 + rng() * 1.5);
    } else if (type === 'ring') {
      const angle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const dist = 12 + (rng() - 0.5) * 6;
      x = Math.cos(angle) * dist;
      y = Math.sin(angle) * dist * 0.72;
      radius = 1.0 + rng() * 2.1;
    } else if (type === 'butterfly') {
      const side = i % 2 === 0 ? 1 : -1;
      const spread = (rng() - 0.5) * 1.15;
      const dist = 4 + rng() * 20;
      const angle = (side === 1 ? 0 : Math.PI) + spread;
      x = Math.cos(angle) * dist;
      y = Math.sin(angle) * dist * 0.9;
      radius = 1.1 + rng() * 2.2;
    } else if (type === 'supernova') {
      const angle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.2;
      const ray = i % 4 === 0 ? 14 + rng() * 12 : 4 + rng() * 14;
      x = Math.cos(angle) * ray;
      y = Math.sin(angle) * ray;
      radius = i % 4 === 0 ? 1.4 + rng() * 1.8 : 0.9 + rng() * 1.6;
    } else {
      // cluster
      const angle = rng() * Math.PI * 2;
      const dist = Math.pow(rng(), 0.7) * 20;
      x = Math.cos(angle) * dist;
      y = Math.sin(angle) * dist * 0.85;
      radius = 1.0 + rng() * 2.3;
    }

    particles.push({ x, y, radius, alpha, useSecondary, phase: rng() * Math.PI * 2 });
  }

  return {
    tilt: (rng() - 0.5) * 1.2,
    spinSpeed: (rng() > 0.5 ? 1 : -1) * (0.14 + rng() * 0.16),
    particles,
  };
}

export function drawSolarSystemSun(ctx, x, y, zoom, timeSec) {
  const pulse = 1 + Math.sin(timeSec * 2.1) * 0.04;
  const baseR = 20 * zoom * pulse;

  // Outer galactic solar halo
  const outerGrad = ctx.createRadialGradient(x, y, baseR * 0.2, x, y, baseR * 4.4);
  outerGrad.addColorStop(0, 'rgba(255, 248, 210, 0.95)');
  outerGrad.addColorStop(0.22, 'rgba(251, 191, 36, 0.65)');
  outerGrad.addColorStop(0.55, 'rgba(249, 115, 22, 0.18)');
  outerGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.arc(x, y, baseR * 4.4, 0, Math.PI * 2);
  ctx.fill();

  // Rotating subtle solar corona flares
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(timeSec * 0.15);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const len = baseR * (1.55 + Math.sin(timeSec * 2.5 + i) * 0.25);
    const flareGrad = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
    flareGrad.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
    flareGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.strokeStyle = flareGrad;
    ctx.lineWidth = Math.max(1.2, 2.6 * zoom);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();

  // Bright Sun sphere
  const coreGrad = ctx.createRadialGradient(x - baseR * 0.25, y - baseR * 0.25, baseR * 0.1, x, y, baseR);
  coreGrad.addColorStop(0, '#ffffff');
  coreGrad.addColorStop(0.35, '#fef08a');
  coreGrad.addColorStop(0.75, '#f59e0b');
  coreGrad.addColorStop(1, '#ea580c');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(x, y, baseR, 0, Math.PI * 2);
  ctx.fill();
}

export function drawOrbitEllipse(ctx, cx, cy, radius, incl, zoom, strokeStyle, lineWidth = 1, dashed = false) {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  if (dashed) {
    ctx.setLineDash([4, 6]);
  }
  ctx.beginPath();
  ctx.ellipse(cx, cy, radius * zoom, radius * incl * zoom, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawSolarPlanet(ctx, cx, cy, planet, zoom, timeSec, showLabels) {
  const angle = planet.angle + timeSec * planet.speed;
  const px = cx + Math.cos(angle) * planet.radius * zoom;
  const py = cy + Math.sin(angle) * planet.radius * planet.incl * zoom;
  const r = Math.max(1.8, planet.size * zoom);

  // Glow
  const g = ctx.createRadialGradient(px, py, 0, px, py, r * 2.4);
  g.addColorStop(0, hexToRgba(planet.color, 0.75));
  g.addColorStop(1, hexToRgba(planet.glow, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(px, py, r * 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Saturn Ring
  if (planet.hasRing) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.32);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.65)';
    ctx.lineWidth = Math.max(1, 1.8 * zoom);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.2, r * 0.68, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Planet body
  ctx.fillStyle = planet.color;
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.fill();

  // Earth's tiny Moon
  if (planet.hasMoon) {
    const moonA = timeSec * 2.2;
    const mx = px + Math.cos(moonA) * (r + 5 * zoom);
    const my = py + Math.sin(moonA) * (r + 5 * zoom) * 0.6;
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(1, 1.4 * zoom), 0, Math.PI * 2);
    ctx.fill();
  }

  if (showLabels && zoom >= 0.58) {
    ctx.font = `500 ${Math.max(9, Math.round(10 * Math.min(zoom, 1.2)))}px "Be Vietnam Pro", sans-serif`;
    ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.textAlign = 'center';
    ctx.fillText(planet.name, px, py + r + 12);
  }
}

export function drawDiaryNebula(ctx, x, y, diary, cacheEntry, zoom, timeSec, state) {
  const { isHovered, isSelected, showLabels, scaleMultiplier = 1 } = state;
  const scale = (diary.size || 1.0) * zoom * scaleMultiplier * (isHovered || isSelected ? 1.18 : 1.0);
  const pulse = 1 + Math.sin(timeSec * 1.8 + cacheEntry.tilt * 4) * 0.05;
  const auraR = 26 * scale * pulse;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Outer multi-stop nebula aura
  const auraGrad = ctx.createRadialGradient(x, y, 0, x, y, auraR);
  auraGrad.addColorStop(0, hexToRgba(diary.color_primary, isSelected ? 0.58 : 0.42));
  auraGrad.addColorStop(0.45, hexToRgba(diary.color_secondary, 0.22));
  auraGrad.addColorStop(1, hexToRgba(diary.color_secondary, 0));
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(x, y, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Particle cloud rotating gently around the nebula's own core
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(cacheEntry.tilt + timeSec * cacheEntry.spinSpeed);

  for (const p of cacheEntry.particles) {
    const twinkle = 0.72 + Math.sin(timeSec * 2.4 + p.phase) * 0.28;
    const px = p.x * scale;
    const py = p.y * scale;
    const pr = Math.max(0.7, p.radius * scale * 0.78);
    const col = p.useSecondary ? diary.color_secondary : diary.color_primary;

    ctx.fillStyle = hexToRgba(col, p.alpha * twinkle);
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Bright star core
  const coreR = Math.max(2.6, 5.2 * scale);
  const coreGrad = ctx.createRadialGradient(x, y, 0, x, y, coreR * 1.8);
  coreGrad.addColorStop(0, '#ffffff');
  coreGrad.addColorStop(0.35, hexToRgba(diary.color_primary, 0.95));
  coreGrad.addColorStop(1, hexToRgba(diary.color_secondary, 0));
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(x, y, coreR * 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Selection / Hover luminous target ring
  if (isSelected || isHovered) {
    ctx.save();
    ctx.strokeStyle = isSelected ? 'rgba(255, 255, 255, 0.85)' : hexToRgba(diary.color_primary, 0.7);
    ctx.lineWidth = isSelected ? 1.6 : 1.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(x, y, 24 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Favorite golden sparkle badge
  if (diary.is_favorite) {
    ctx.save();
    ctx.fillStyle = '#fde047';
    ctx.font = `${Math.max(10, Math.round(12 * Math.min(zoom, 1.2)))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('✦', x + 15 * scale, y - 13 * scale);
    ctx.restore();
  }

  // Nebula title label
  if (showLabels || isHovered || isSelected) {
    const label = diary.title.length > 26 ? `${diary.title.slice(0, 25)}…` : diary.title;
    ctx.save();
    ctx.font = `${isSelected || isHovered ? '600' : '500'} ${Math.max(10, Math.round(11.5 * Math.min(Math.max(zoom, 0.8), 1.2)))}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = isSelected || isHovered ? '#f8fafc' : 'rgba(226, 232, 240, 0.82)';
    ctx.shadowColor = 'rgba(2, 6, 23, 0.95)';
    ctx.shadowBlur = 8;
    ctx.fillText(label, x, y + 23 * scale + 12);
    ctx.restore();
  }
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function quadBezierPoint(p0, p1, p2, t) {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

// Draws an incoming satellite/probe launching from deep space along a curved trajectory onto its solar orbit.
export function drawLaunchingNebula(ctx, centerX, centerY, targetWx, targetWy, diary, cacheEntry, zoom, timeSec, progress) {
  const targetAngle = Math.atan2(targetWy / (diary.orbit_inclination || 0.35), targetWx);
  const startRadius = diary.orbit_radius + 460;
  const startAngle = targetAngle - 0.95;
  const incl = diary.orbit_inclination || 0.35;

  const startWorld = {
    x: Math.cos(startAngle) * startRadius,
    y: Math.sin(startAngle) * startRadius * incl,
  };
  const ctrlWorld = {
    x: Math.cos(targetAngle - 0.35) * (diary.orbit_radius + 170),
    y: Math.sin(targetAngle - 0.35) * (diary.orbit_radius + 170) * incl,
  };
  const endWorld = { x: targetWx, y: targetWy };

  const flightEnd = 0.66;

  if (progress < flightEnd) {
    const t = easeOutCubic(Math.min(1, progress / flightEnd));
    const cur = quadBezierPoint(startWorld, ctrlWorld, endWorld, t);
    const prev = quadBezierPoint(startWorld, ctrlWorld, endWorld, Math.max(0, t - 0.025));

    const sx = centerX + cur.x * zoom;
    const sy = centerY + cur.y * zoom;
    const dirAngle = Math.atan2(cur.y - prev.y, cur.x - prev.x);

    // Target orbit landing beacon
    const tx = centerX + targetWx * zoom;
    const ty = centerY + targetWy * zoom;
    ctx.save();
    ctx.strokeStyle = hexToRgba(diary.color_primary, 0.38 * (1 - t * 0.4));
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(tx, ty, (18 - t * 8) * zoom, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Glowing plasma flight trail
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const trailSteps = 18;
    for (let i = 0; i < trailSteps; i++) {
      const segT = Math.max(0, t - (i / trailSteps) * 0.24);
      const pt = quadBezierPoint(startWorld, ctrlWorld, endWorld, segT);
      const pScreenX = centerX + pt.x * zoom;
      const pScreenY = centerY + pt.y * zoom;
      const fade = 1 - i / trailSteps;
      const r = Math.max(1.2, (5.5 * fade + 1) * zoom);
      ctx.fillStyle = hexToRgba(i % 2 === 0 ? diary.color_primary : diary.color_secondary, fade * 0.55);
      ctx.beginPath();
      ctx.arc(pScreenX, pScreenY, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Thruster flame cone + satellite craft
    ctx.translate(sx, sy);
    ctx.rotate(dirAngle);

    const flameLen = (24 + Math.sin(timeSec * 36) * 5) * zoom;
    const flameGrad = ctx.createLinearGradient(0, 0, -flameLen, 0);
    flameGrad.addColorStop(0, '#ffffff');
    flameGrad.addColorStop(0.35, hexToRgba(diary.color_primary, 0.9));
    flameGrad.addColorStop(1, hexToRgba(diary.color_secondary, 0));
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(2 * zoom, -3.5 * zoom);
    ctx.lineTo(-flameLen, 0);
    ctx.lineTo(2 * zoom, 3.5 * zoom);
    ctx.closePath();
    ctx.fill();

    // Solar-sail wings on launching satellite
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
    ctx.lineWidth = Math.max(1.2, 2 * zoom);
    ctx.beginPath();
    ctx.moveTo(-2 * zoom, -10 * zoom);
    ctx.lineTo(-2 * zoom, 10 * zoom);
    ctx.stroke();

    // Bright satellite capsule nose
    const noseGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 12 * zoom);
    noseGrad.addColorStop(0, '#ffffff');
    noseGrad.addColorStop(0.4, hexToRgba(diary.color_primary, 0.95));
    noseGrad.addColorStop(1, hexToRgba(diary.color_secondary, 0));
    ctx.fillStyle = noseGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 12 * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    return { wx: cur.x, wy: cur.y };
  }

  // Phase 2: Orbital lock shockwave + nebula blooming onto orbit
  const bloomT = Math.min(1, (progress - flightEnd) / (1 - flightEnd));
  const sx = centerX + targetWx * zoom;
  const sy = centerY + targetWy * zoom;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const waveRadius = (10 + easeOutCubic(bloomT) * 56) * zoom;
  const waveAlpha = (1 - bloomT) * 0.85;
  ctx.strokeStyle = hexToRgba(diary.color_primary, waveAlpha);
  ctx.lineWidth = Math.max(1.2, 2.6 * (1 - bloomT * 0.6) * zoom);
  ctx.beginPath();
  ctx.arc(sx, sy, waveRadius, 0, Math.PI * 2);
  ctx.stroke();

  const innerWaveR = (6 + easeOutCubic(bloomT) * 34) * zoom;
  ctx.strokeStyle = hexToRgba(diary.color_secondary, waveAlpha * 0.7);
  ctx.lineWidth = Math.max(1, 1.5 * zoom);
  ctx.beginPath();
  ctx.arc(sx, sy, innerWaveR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const bloomScale = Math.max(0.25, easeOutBack(bloomT));
  drawDiaryNebula(ctx, sx, sy, diary, cacheEntry, zoom, timeSec, {
    isHovered: false,
    isSelected: true,
    showLabels: bloomT > 0.45,
    scaleMultiplier: bloomScale,
  });

  return { wx: targetWx, wy: targetWy };
}

// Precomputes radial & swirling stardust velocities for a dissolving deleted diary nebula.
export function buildDissolveState(diary, wx, wy, startTime) {
  const base = buildNebulaParticles(diary);
  const rng = createRng(hashString((diary.id || diary.title || 'dissolve') + String(startTime)));
  const particles = base.particles.map((p) => {
    const angle = Math.atan2(p.y, p.x) + (rng() - 0.5) * 0.9;
    const speed = 26 + rng() * 58;
    return {
      x: p.x,
      y: p.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: p.radius,
      alpha: p.alpha,
      useSecondary: p.useSecondary,
      phase: p.phase,
    };
  });

  // Extra fine stardust sparks for a richer disintegration cloud
  for (let i = 0; i < 28; i++) {
    const angle = rng() * Math.PI * 2;
    const speed = 18 + rng() * 76;
    particles.push({
      x: Math.cos(angle) * (2 + rng() * 10),
      y: Math.sin(angle) * (2 + rng() * 10),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 0.9 + rng() * 2.1,
      alpha: 0.7 + rng() * 0.3,
      useSecondary: i % 2 === 0,
      phase: rng() * Math.PI * 2,
    });
  }

  return {
    diary,
    wx,
    wy,
    tilt: base.tilt,
    startTime,
    duration: 1650,
    particles,
  };
}

// Draws the nebula breaking apart into fading cosmic dust.
export function drawDissolvingNebula(ctx, centerX, centerY, anim, zoom, progress) {
  const sx = centerX + anim.wx * zoom;
  const sy = centerY + anim.wy * zoom;
  const fade = Math.max(0, 1 - progress);
  const scale = (anim.diary.size || 1.0) * zoom;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Fading central flash & dissipating halo
  const haloR = (26 + progress * 34) * scale;
  const haloGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, haloR);
  haloGrad.addColorStop(0, hexToRgba('#ffffff', fade * fade * 0.65));
  haloGrad.addColorStop(0.35, hexToRgba(anim.diary.color_primary, fade * 0.4));
  haloGrad.addColorStop(1, hexToRgba(anim.diary.color_secondary, 0));
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
  ctx.fill();

  // Expanding dissolution ring
  if (progress < 0.75) {
    const ringT = progress / 0.75;
    ctx.strokeStyle = hexToRgba(anim.diary.color_primary, (1 - ringT) * 0.55);
    ctx.lineWidth = Math.max(1, 1.8 * zoom);
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.arc(sx, sy, (14 + ringT * 52) * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Drifting dispersing stardust particles
  const driftT = easeOutCubic(progress);
  ctx.translate(sx, sy);
  ctx.rotate(anim.tilt + progress * 0.9);
  for (const p of anim.particles) {
    const px = (p.x + p.vx * driftT) * scale;
    const py = (p.y + p.vy * driftT) * scale;
    const pr = Math.max(0.4, p.radius * scale * (1 - progress * 0.65));
    const twinkle = 0.7 + Math.sin(progress * 14 + p.phase) * 0.3;
    const col = p.useSecondary ? anim.diary.color_secondary : anim.diary.color_primary;
    ctx.fillStyle = hexToRgba(col, p.alpha * fade * twinkle);
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
