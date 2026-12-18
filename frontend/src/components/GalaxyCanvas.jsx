import React, { useEffect, useRef, useState } from 'react';
import { MOODS, SOLAR_PLANETS } from '../constants/cosmicPresets';
import {
  buildDissolveState,
  buildNebulaParticles,
  createRng,
  drawDiaryNebula,
  drawDissolvingNebula,
  drawLaunchingNebula,
  drawOrbitEllipse,
  drawSolarPlanet,
  drawSolarSystemSun,
  hexToRgba,
} from '../utils/nebulaRenderer';

function getDefaultZoom() {
  if (typeof window === 'undefined') return 0.92;
  if (window.innerWidth < 480) return 0.52;
  if (window.innerWidth < 768) return 0.65;
  return 0.92;
}

export default function GalaxyCanvas({
  diaries,
  selectedId,
  onSelectDiary,
  isPlaying,
  speedMultiplier,
  showOrbits,
  showLabels,
  followSelected,
  resetSignal,
  launchEvent,
  dissolveEvent,
}) {
  const canvasRef = useRef(null);
  const nebulaCacheRef = useRef(new Map());
  const starfieldRef = useRef(null);
  const shootingStarsRef = useRef([]);
  const launchAnimsRef = useRef(new Map());
  const dissolveAnimsRef = useRef([]);

  const initialZoom = getDefaultZoom();

  // Camera state stored in ref for 60fps fluid animation
  const cameraRef = useRef({
    x: 0,
    y: 0,
    zoom: initialZoom,
    targetX: 0,
    targetY: 0,
    targetZoom: initialZoom,
  });

  const simTimeRef = useRef(0);
  const lastFrameRef = useRef(performance.now());
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, camX: 0, camY: 0 });
  const pointersRef = useRef(new Map());
  const pinchRef = useRef({ active: false, startDist: 0, startZoom: initialZoom });
  const hoveredIdRef = useRef(null);
  const diaryPositionsRef = useRef([]);

  const [tooltip, setTooltip] = useState(null);

  // Sync camera reset
  useEffect(() => {
    const z = getDefaultZoom();
    cameraRef.current.targetX = 0;
    cameraRef.current.targetY = 0;
    cameraRef.current.targetZoom = z;
  }, [resetSignal]);

  // Register satellite/nebula launch animations
  useEffect(() => {
    if (!launchEvent) return;
    const list = launchEvent.diaries || (launchEvent.diary ? [launchEvent.diary] : []);
    if (list.length === 0) return;

    const now = performance.now();
    list.forEach((d, idx) => {
      if (!nebulaCacheRef.current.has(d.id)) {
        const built = buildNebulaParticles(d);
        built.nebulaType = d.nebula_type;
        nebulaCacheRef.current.set(d.id, built);
      }
      launchAnimsRef.current.set(d.id, {
        diary: d,
        startTime: now + idx * 140,
        duration: 2150,
      });
    });

    if (list.length === 1) {
      cameraRef.current.targetZoom = Math.min(cameraRef.current.targetZoom, 0.92);
    } else {
      cameraRef.current.targetX = 0;
      cameraRef.current.targetY = 0;
      cameraRef.current.targetZoom = 0.78;
    }
  }, [launchEvent]);

  // Register nebula dissolve animations when a diary is deleted
  useEffect(() => {
    if (!dissolveEvent?.diary) return;
    const d = dissolveEvent.diary;
    const now = performance.now();
    const hit = diaryPositionsRef.current.find((p) => p.diary.id === d.id);
    let wx = hit?.wx;
    let wy = hit?.wy;
    if (wx === undefined || wy === undefined) {
      const angle = (d.orbit_angle || 0) + simTimeRef.current * (d.orbit_speed || 0.02);
      const incl = d.orbit_inclination || 0.35;
      wx = Math.cos(angle) * d.orbit_radius;
      wy = Math.sin(angle) * d.orbit_radius * incl;
    }
    dissolveAnimsRef.current.push(buildDissolveState(d, wx, wy, now));
  }, [dissolveEvent]);

  // Build deterministic particle caches when diaries list changes
  useEffect(() => {
    const cache = nebulaCacheRef.current;
    const activeIds = new Set();
    for (const d of diaries) {
      activeIds.add(d.id);
      if (!cache.has(d.id)) {
        cache.set(d.id, buildNebulaParticles(d));
      } else {
        // Rebuild if nebula_type changed on edit
        const prev = cache.get(d.id);
        if (prev.nebulaType !== d.nebula_type) {
          const built = buildNebulaParticles(d);
          built.nebulaType = d.nebula_type;
          cache.set(d.id, built);
        }
      }
      const entry = cache.get(d.id);
      entry.nebulaType = d.nebula_type;
    }
    for (const key of cache.keys()) {
      if (!activeIds.has(key)) {
        cache.delete(key);
      }
    }
  }, [diaries]);

  // Initialize Milky Way starfield once
  useEffect(() => {
    const rng = createRng(20261213);
    const stars = [];
    for (let i = 0; i < 420; i++) {
      // Concentrate more stars along a diagonal galactic plane
      const onBand = i < 190;
      let nx = rng() * 2 - 1;
      let ny = rng() * 2 - 1;
      if (onBand) {
        const t = rng() * 2 - 1;
        const spread = (rng() - 0.5) * 0.42;
        nx = t;
        ny = -t * 0.45 + spread;
      }
      stars.push({
        nx,
        ny,
        size: onBand ? 0.6 + rng() * 1.6 : 0.5 + rng() * 1.4,
        alpha: 0.2 + rng() * 0.75,
        phase: rng() * Math.PI * 2,
        tint: rng() > 0.85 ? '#bae6fd' : rng() > 0.7 ? '#fde68a' : '#f8fafc',
      });
    }
    starfieldRef.current = stars;
  }, []);

  // Main 60fps animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId = 0;

    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    const render = (now) => {
      const dt = Math.min((now - lastFrameRef.current) / 1000, 0.05);
      lastFrameRef.current = now;

      if (isPlaying) {
        simTimeRef.current += dt * speedMultiplier;
      }
      const timeSec = simTimeRef.current;

      const width = canvas.clientWidth || window.innerWidth;
      const height = canvas.clientHeight || window.innerHeight;

      // Compute current world positions of all diary nebulae
      const computedPositions = diaries.map((d) => {
        const angle = (d.orbit_angle || 0) + timeSec * (d.orbit_speed || 0.02);
        const incl = d.orbit_inclination || 0.35;
        const wx = Math.cos(angle) * d.orbit_radius;
        const wy = Math.sin(angle) * d.orbit_radius * incl;
        return { diary: d, wx, wy, incl };
      });

      // Follow selected nebula if lock-on is active (frame trajectory during launch)
      if (followSelected && selectedId) {
        const target = computedPositions.find((p) => p.diary.id === selectedId);
        if (target) {
          const activeLaunch = launchAnimsRef.current.get(selectedId);
          if (activeLaunch) {
            const p = Math.max(0, Math.min(1, (now - activeLaunch.startTime) / activeLaunch.duration));
            if (p < 0.66) {
              cameraRef.current.targetX = target.wx * 0.72;
              cameraRef.current.targetY = target.wy * 0.72;
            } else {
              cameraRef.current.targetX = target.wx;
              cameraRef.current.targetY = target.wy;
            }
          } else {
            cameraRef.current.targetX = target.wx;
            cameraRef.current.targetY = target.wy;
          }
        }
      }

      // Smooth camera interpolation
      const cam = cameraRef.current;
      cam.x += (cam.targetX - cam.x) * 0.1;
      cam.y += (cam.targetY - cam.y) * 0.1;
      cam.zoom += (cam.targetZoom - cam.zoom) * 0.12;

      const centerX = width / 2 - cam.x * cam.zoom;
      const centerY = height / 2 - cam.y * cam.zoom;

      // 1. Deep space gradient backdrop
      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.48,
        40,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.85
      );
      bgGrad.addColorStop(0, '#0d1430');
      bgGrad.addColorStop(0.45, '#070b1c');
      bgGrad.addColorStop(1, '#03050d');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Milky Way galactic dust band
      ctx.save();
      ctx.translate(width * 0.5 - cam.x * 0.06, height * 0.5 - cam.y * 0.06);
      ctx.rotate(-0.42);
      const bandGrad = ctx.createLinearGradient(0, -height * 0.38, 0, height * 0.38);
      bandGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      bandGrad.addColorStop(0.32, 'rgba(99, 102, 241, 0.06)');
      bandGrad.addColorStop(0.5, 'rgba(168, 85, 247, 0.09)');
      bandGrad.addColorStop(0.68, 'rgba(56, 189, 248, 0.05)');
      bandGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = bandGrad;
      ctx.fillRect(-width, -height * 0.4, width * 2, height * 0.8);
      ctx.restore();

      // 3. Background twinkling starfield with subtle parallax
      const stars = starfieldRef.current || [];
      for (const s of stars) {
        const sx = ((s.nx * 0.55 + 0.5) * width - cam.x * 0.04 + width * 2) % width;
        const sy = ((s.ny * 0.55 + 0.5) * height - cam.y * 0.04 + height * 2) % height;
        const twinkle = 0.55 + Math.sin(now * 0.002 + s.phase) * 0.45;
        ctx.fillStyle = hexToRgba(s.tint, s.alpha * twinkle);
        ctx.beginPath();
        ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Occasional shooting stars
      if (Math.random() < 0.008 && shootingStarsRef.current.length < 2) {
        shootingStarsRef.current.push({
          x: Math.random() * width * 0.8,
          y: Math.random() * height * 0.4,
          vx: 420 + Math.random() * 240,
          vy: 140 + Math.random() * 110,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.35,
        });
      }
      shootingStarsRef.current = shootingStarsRef.current.filter((st) => {
        st.life += dt;
        if (st.life >= st.maxLife) return false;
        const progress = st.life / st.maxLife;
        const alpha = Math.sin(progress * Math.PI) * 0.85;
        const x2 = st.x + st.vx * st.life;
        const y2 = st.y + st.vy * st.life;
        const x1 = x2 - st.vx * 0.11;
        const y1 = y2 - st.vy * 0.11;
        const grad = ctx.createLinearGradient(x1, y1, x2, y2);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(1, `rgba(224,242,254,${alpha})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        return true;
      });

      // 5. Solar System planetary orbits + Diary nebula orbits
      if (showOrbits) {
        for (const planet of SOLAR_PLANETS) {
          drawOrbitEllipse(
            ctx,
            centerX,
            centerY,
            planet.radius,
            planet.incl,
            cam.zoom,
            'rgba(148, 163, 184, 0.12)',
            1,
            false
          );
        }
      }

      for (const item of computedPositions) {
        const isHovered = hoveredIdRef.current === item.diary.id;
        const isSelected = selectedId === item.diary.id;
        const launchAnim = launchAnimsRef.current.get(item.diary.id);
        const isLaunching = Boolean(launchAnim && now >= launchAnim.startTime);

        if (showOrbits || isHovered || isSelected || isLaunching) {
          const stroke = isLaunching
            ? hexToRgba(item.diary.color_primary, 0.52)
            : isSelected
            ? hexToRgba(item.diary.color_primary, 0.58)
            : isHovered
            ? hexToRgba(item.diary.color_primary, 0.42)
            : hexToRgba(item.diary.color_primary, 0.13);
          drawOrbitEllipse(
            ctx,
            centerX,
            centerY,
            item.diary.orbit_radius,
            item.incl,
            cam.zoom,
            stroke,
            isSelected || isHovered || isLaunching ? 1.5 : 1,
            !isSelected && !isHovered && !isLaunching
          );
        }
      }

      // Prune completed dissolve animations and draw fading orbit tracks
      dissolveAnimsRef.current = dissolveAnimsRef.current.filter((anim) => {
        const progress = (now - anim.startTime) / anim.duration;
        if (progress >= 1) return false;
        const incl = anim.diary.orbit_inclination || 0.35;
        drawOrbitEllipse(
          ctx,
          centerX,
          centerY,
          anim.diary.orbit_radius,
          incl,
          cam.zoom,
          hexToRgba(anim.diary.color_primary, (1 - progress) * 0.42),
          1.4,
          true
        );
        return true;
      });

      // 6. Depth-sorted Solar System + Diary Nebulae rendering
      // Sort entities by screen Y so back-orbit objects appear behind the Sun and front-orbit objects pass in front!
      const renderables = [];

      renderables.push({
        sortY: centerY,
        draw: () => drawSolarSystemSun(ctx, centerX, centerY, cam.zoom, timeSec),
      });

      for (const planet of SOLAR_PLANETS) {
        const pAngle = planet.angle + timeSec * planet.speed;
        const py = centerY + Math.sin(pAngle) * planet.radius * planet.incl * cam.zoom;
        renderables.push({
          sortY: py,
          draw: () => drawSolarPlanet(ctx, centerX, centerY, planet, cam.zoom, timeSec, showLabels),
        });
      }

      const screenHits = [];
      for (const item of computedPositions) {
        const sx = centerX + item.wx * cam.zoom;
        const sy = centerY + item.wy * cam.zoom;
        const hitRadius = Math.max(22, 26 * (item.diary.size || 1) * cam.zoom);
        screenHits.push({ diary: item.diary, sx, sy, hitRadius, wx: item.wx, wy: item.wy });

        const cacheEntry = nebulaCacheRef.current.get(item.diary.id);
        if (!cacheEntry) continue;

        const launchAnim = launchAnimsRef.current.get(item.diary.id);
        if (launchAnim) {
          const elapsed = now - launchAnim.startTime;
          if (elapsed < 0) {
            continue; // Waiting for staggered launch
          }
          const progress = elapsed / launchAnim.duration;
          if (progress < 1) {
            renderables.push({
              sortY: sy,
              draw: () =>
                drawLaunchingNebula(
                  ctx,
                  centerX,
                  centerY,
                  item.wx,
                  item.wy,
                  item.diary,
                  cacheEntry,
                  cam.zoom,
                  timeSec,
                  progress
                ),
            });
            continue;
          }
          launchAnimsRef.current.delete(item.diary.id);
        }

        renderables.push({
          sortY: sy,
          draw: () =>
            drawDiaryNebula(ctx, sx, sy, item.diary, cacheEntry, cam.zoom, timeSec, {
              isHovered: hoveredIdRef.current === item.diary.id,
              isSelected: selectedId === item.diary.id,
              showLabels,
            }),
        });
      }

      for (const anim of dissolveAnimsRef.current) {
        const progress = Math.max(0, Math.min(1, (now - anim.startTime) / anim.duration));
        const animSy = centerY + anim.wy * cam.zoom;
        renderables.push({
          sortY: animSy,
          draw: () => drawDissolvingNebula(ctx, centerX, centerY, anim, cam.zoom, progress),
        });
      }

      diaryPositionsRef.current = screenHits;
      renderables.sort((a, b) => a.sortY - b.sortY);
      for (const r of renderables) {
        r.draw();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [diaries, selectedId, isPlaying, speedMultiplier, showOrbits, showLabels, followSelected]);

  // Hit-test helper (generous tap radius on touch devices)
  const findDiaryAt = (clientX, clientY, isTouch = false) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    let closest = null;
    let minDist = Infinity;
    for (const hit of diaryPositionsRef.current) {
      const dx = x - hit.sx;
      const dy = y - hit.sy;
      const dist = Math.hypot(dx, dy);
      const effectiveRadius = isTouch ? Math.max(34, hit.hitRadius * 1.35) : hit.hitRadius;
      if (dist <= effectiveRadius && dist < minDist) {
        minDist = dist;
        closest = hit;
      }
    }
    return closest;
  };

  const handlePointerDown = (e) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.currentTarget.setPointerCapture) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
    }

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchRef.current = {
        active: true,
        startDist: Math.max(10, dist),
        startZoom: cameraRef.current.targetZoom,
      };
      dragRef.current.active = false;
      dragRef.current.moved = true;
      setTooltip(null);
      return;
    }

    if (pointersRef.current.size === 1) {
      pinchRef.current.active = false;
      dragRef.current = {
        active: true,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
        camX: cameraRef.current.targetX,
        camY: cameraRef.current.targetY,
      };
    }
  };

  const handlePointerMove = (e) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger pinch-to-zoom
    if (pinchRef.current.active && pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const scale = dist / pinchRef.current.startDist;
      const nextZoom = Math.min(2.6, Math.max(0.32, pinchRef.current.startZoom * scale));
      cameraRef.current.targetZoom = nextZoom;
      return;
    }

    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      const moveThreshold = e.pointerType === 'touch' ? 8 : 4;
      if (Math.hypot(dx, dy) > moveThreshold) {
        dragRef.current.moved = true;
      }
      if (dragRef.current.moved) {
        const zoom = cameraRef.current.zoom;
        cameraRef.current.targetX = dragRef.current.camX - dx / zoom;
        cameraRef.current.targetY = dragRef.current.camY - dy / zoom;
      }
    }

    // Only show hover tooltip for mouse/pen pointers; touch taps open the drawer directly
    if (e.pointerType !== 'touch') {
      const hit = findDiaryAt(e.clientX, e.clientY, false);
      hoveredIdRef.current = hit ? hit.diary.id : null;
      if (hit && !dragRef.current.moved) {
        setTooltip({
          diary: hit.diary,
          x: e.clientX,
          y: e.clientY,
        });
      } else {
        setTooltip(null);
      }
    }
  };

  const handlePointerUp = (e) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current.active = false;
    }

    const wasMoved = dragRef.current.moved;
    const wasPinching = pointersRef.current.size > 0;
    dragRef.current.active = false;

    if (!wasMoved && !wasPinching) {
      const isTouch = e.pointerType === 'touch';
      const hit = findDiaryAt(e.clientX, e.clientY, isTouch);
      if (hit) {
        cameraRef.current.targetX = hit.wx;
        cameraRef.current.targetY = hit.wy;
        const focusZoom = isTouch ? 0.95 : 1.15;
        if (cameraRef.current.targetZoom < focusZoom) {
          cameraRef.current.targetZoom = focusZoom;
        }
        onSelectDiary(hit.diary);
      }
    }
  };

  const handlePointerCancel = (e) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current.active = false;
    }
    dragRef.current.active = false;
    hoveredIdRef.current = null;
    setTooltip(null);
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextZoom = Math.min(2.6, Math.max(0.32, cameraRef.current.targetZoom * factor));
    cameraRef.current.targetZoom = nextZoom;
  };

  const moodMeta = tooltip ? MOODS[tooltip.diary.mood] || MOODS.peaceful : null;

  return (
    <div className="galaxy-stage">
      <canvas
        ref={canvasRef}
        className={`galaxy-canvas ${tooltip ? 'is-pointer' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={() => {
          if (pointersRef.current.size === 0) {
            dragRef.current.active = false;
          }
          hoveredIdRef.current = null;
          setTooltip(null);
        }}
        onWheel={handleWheel}
      />

      {tooltip && (
        <div
          className="nebula-tooltip"
          style={{
            left: Math.min(tooltip.x + 18, window.innerWidth - 290),
            top: Math.max(16, tooltip.y - 16),
          }}
        >
          <div className="tooltip-header">
            <span
              className="tooltip-dot"
              style={{
                background: `linear-gradient(135deg, ${tooltip.diary.color_primary}, ${tooltip.diary.color_secondary})`,
              }}
            />
            <span className="tooltip-mood">{moodMeta?.label}</span>
            <span className="tooltip-date">
              {new Date(tooltip.diary.entry_date).toLocaleDateString('vi-VN')}
            </span>
          </div>
          <div className="tooltip-title">{tooltip.diary.title}</div>
          <p className="tooltip-snippet">
            {tooltip.diary.content.length > 96
              ? `${tooltip.diary.content.slice(0, 96)}…`
              : tooltip.diary.content}
          </p>
        </div>
      )}
    </div>
  );
}
