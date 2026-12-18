import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, LockKeyhole, RotateCcw, Sparkles } from 'lucide-react';
import { authApi, setAuthToken } from '../api/diaryApi';
import { createRng, hexToRgba } from '../utils/nebulaRenderer';
import {
  buildFailureMorphTargets,
  createBigBangParticles,
  createMorphStars,
  drawBigBangSequence,
  drawFourPointStar,
} from '../utils/starMorphEngine';

const STAR_COLORS = ['#fde047', '#7dd3fc', '#f9a8d4', '#a5b4fc', '#34d399'];

export default function CosmicGate({ onUnlocked }) {
  const canvasRef = useRef(null);
  const inputRef = useRef(null);

  const [password, setPassword] = useState('');
  const [showPlain, setShowPlain] = useState(false);
  const [checking, setChecking] = useState(false);
  const [phase, setPhase] = useState('prompt'); // 'prompt' | 'failure' | 'bigbang'
  const [statusNote, setStatusNote] = useState('');
  const [keySparks, setKeySparks] = useState([]);

  // Mutable animation refs read by the 60fps canvas loop
  const phaseRef = useRef('prompt');
  const animStartRef = useRef(0);
  const morphRef = useRef(null);
  const bangParticlesRef = useRef(null);
  const bgStarsRef = useRef(null);
  const typingBurstsRef = useRef([]);
  const tokenRef = useRef('');

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Initialize background twinkling starfield once
  useEffect(() => {
    const rng = createRng(77123);
    bgStarsRef.current = Array.from({ length: 240 }, () => ({
      nx: rng(),
      ny: rng(),
      size: 0.7 + rng() * 1.6,
      alpha: 0.25 + rng() * 0.7,
      phase: rng() * Math.PI * 2,
      color: rng() > 0.75 ? '#fde047' : rng() > 0.45 ? '#bae6fd' : '#ffffff',
    }));
    bangParticlesRef.current = createBigBangParticles();
  }, []);

  // Main 60fps gate canvas loop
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
      const width = canvas.clientWidth || window.innerWidth;
      const height = canvas.clientHeight || window.innerHeight;
      const curPhase = phaseRef.current;

      if (curPhase === 'bigbang') {
        const duration = 3000;
        const progress = Math.min(1, (now - animStartRef.current) / duration);
        drawBigBangSequence(ctx, width, height, progress, bangParticlesRef.current || [], now / 1000);
        if (progress >= 1) {
          onUnlocked(tokenRef.current);
          return;
        }
        rafId = requestAnimationFrame(render);
        return;
      }

      // Deep night cosmic gradient
      const bg = ctx.createRadialGradient(width * 0.5, height * 0.45, 30, width * 0.5, height * 0.5, Math.max(width, height) * 0.85);
      bg.addColorStop(0, '#0f173a');
      bg.addColorStop(0.55, '#070b1f');
      bg.addColorStop(1, '#02040a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Background twinkling stars
      for (const s of bgStarsRef.current || []) {
        const twinkle = 0.45 + Math.sin(now * 0.0024 + s.phase) * 0.55;
        drawFourPointStar(ctx, s.nx * width, s.ny * height, s.size, s.color, s.alpha * twinkle);
      }

      // Typing starlight bursts in prompt mode
      typingBurstsRef.current = typingBurstsRef.current.filter((b) => {
        const p = (now - b.start) / 900;
        if (p >= 1) return false;
        const ease = 1 - Math.pow(1 - p, 2);
        const fade = 1 - p;
        for (const sp of b.sparks) {
          const sx = b.x + sp.vx * ease;
          const sy = b.y + sp.vy * ease;
          drawFourPointStar(ctx, sx, sy, sp.size * fade, sp.color, fade);
        }
        return true;
      });

      // Wrong password star-morph sequence:
      // 0..1.35s Smiley Face -> 1.35..2.75s "THẤT BẠI" -> 2.75..4.65s "CỤC DÀNG" -> 4.65..5.25s Scatter
      if (curPhase === 'failure' && morphRef.current) {
        const elapsed = (now - animStartRef.current) / 1000;
        const { stars, targets } = morphRef.current;
        const cx = width / 2;
        const cy = height * 0.46;

        let activeTargets = targets.smiley;
        let stageTint = null;
        let scattering = false;

        if (elapsed >= 1.35 && elapsed < 2.75) {
          activeTargets = targets.failText;
          stageTint = '#fb7185';
        } else if (elapsed >= 2.75 && elapsed < 4.65) {
          activeTargets = targets.cucDang;
          stageTint = '#fde047';
        } else if (elapsed >= 4.65) {
          scattering = true;
        }

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < stars.length; i++) {
          const star = stars[i];
          if (scattering) {
            star.vx += (Math.cos(star.phase * 3) * 0.45);
            star.vy += (Math.sin(star.phase * 3) * 0.45 - 0.12);
            star.x += star.vx;
            star.y += star.vy;
          } else {
            const tgt = activeTargets[i % activeTargets.length];
            const dx = tgt.x - star.x;
            const dy = tgt.y - star.y;
            star.vx = (star.vx + dx * 0.085) * 0.78;
            star.vy = (star.vy + dy * 0.085) * 0.78;
            star.x += star.vx;
            star.y += star.vy;
          }

          const scatterFade = scattering ? Math.max(0, 1 - (elapsed - 4.65) / 0.6) : 1;
          const twinkle = 0.72 + Math.sin(now * 0.008 + star.phase) * 0.28;
          const col = stageTint && i % 3 !== 0 ? stageTint : star.color;
          drawFourPointStar(ctx, cx + star.x, cy + star.y, star.size, col, twinkle * scatterFade);
        }
        ctx.restore();

        // Subtle glowing caption under the star formation
        if (!scattering) {
          ctx.save();
          ctx.font = '500 13px "Be Vietnam Pro", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = hexToRgba('#cbd5e1', 0.8);
          const caption =
            elapsed < 1.35
              ? 'Những vì sao đang mỉm cười với bạn...'
              : elapsed < 2.75
              ? 'Ồ... mật khẩu chưa đúng rồi!'
              : 'Thất bại rồi cục dàng ơi ✨';
          ctx.fillText(caption, cx, cy + Math.min(height * 0.3, 215));
          ctx.restore();
        }

        if (elapsed >= 5.25) {
          setPhase('prompt');
          setStatusNote('Thử lại đúng vì tinh tú nhé!');
          setTimeout(() => inputRef.current?.focus(), 60);
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [onUnlocked]);

  const emitTypingSparkle = (charCount) => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const maxOffset = Math.min(140, width * 0.34);
    const rawX = width / 2 + Math.min(maxOffset, (charCount - 4) * 12);
    const boxCenterX = Math.max(36, Math.min(width - 36, rawX));
    const boxCenterY = height / 2 + 12;

    const sparks = Array.from({ length: 8 }, (_, idx) => {
      const a = (idx / 8) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 28 + Math.random() * 55;
      return {
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 12,
        size: 1.4 + Math.random() * 1.6,
        color: STAR_COLORS[(charCount + idx) % STAR_COLORS.length],
      };
    });
    typingBurstsRef.current.push({ x: boxCenterX, y: boxCenterY, start: performance.now(), sparks });

    const sparkId = `${Date.now()}-${Math.random()}`;
    setKeySparks((prev) => [...prev.slice(-14), { id: sparkId, idx: Math.max(0, charCount - 1) }]);
    setTimeout(() => {
      setKeySparks((prev) => prev.filter((s) => s.id !== sparkId));
    }, 650);
  };

  const handlePasswordChange = (e) => {
    const next = e.target.value;
    if (next.length > password.length) {
      emitTypingSparkle(next.length);
    }
    setPassword(next);
    if (statusNote) setStatusNote('');
  };

  const triggerFailureSequence = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const targets = buildFailureMorphTargets(width, height);
    const stars = createMorphStars(targets.count, width, height);
    morphRef.current = { stars, targets };
    animStartRef.current = performance.now();
    setPassword('');
    setPhase('failure');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (checking || phase !== 'prompt') return;
    if (!password) {
      setStatusNote('Hãy gõ vì tinh tú trước khi mở khóa nhé!');
      return;
    }

    try {
      setChecking(true);
      const res = await authApi.verify(password);
      if (res?.ok && res?.token) {
        tokenRef.current = res.token;
        setAuthToken(res.token);
        animStartRef.current = performance.now();
        setPhase('bigbang');
      } else {
        triggerFailureSequence();
      }
    } catch (err) {
      if (err.status === 401) {
        triggerFailureSequence();
      } else {
        setStatusNote(err.message || 'Không thể kết nối máy chủ Go để kiểm tra mật khẩu.');
      }
    } finally {
      setChecking(false);
    }
  };

  const starTokens = Array.from(password);

  return (
    <div className="cosmic-gate">
      <canvas ref={canvasRef} className="gate-canvas" />

      {phase === 'prompt' && (
        <div className="gate-card">
          <div className="gate-emblem">
            <Sparkles size={22} />
          </div>

          <h1 className="gate-greeting">
            Chào mừng đã đến với vũ trụ của Khanh, hãy nhập đúng vì tinh tú để được vào nhé!
          </h1>

          <form onSubmit={handleSubmit} className="gate-form">
            <div
              className="star-password-box"
              onClick={() => inputRef.current?.focus()}
            >
              <LockKeyhole size={17} className="star-box-lock" />

              <div className="star-mask-layer" aria-hidden="true">
                {starTokens.length === 0 ? (
                  <span className="star-placeholder">Chạm vào đây và gõ vì tinh tú...</span>
                ) : showPlain ? (
                  <span className="plain-reveal-text">{password}</span>
                ) : (
                  <div className="star-glyph-row">
                    {starTokens.map((_, idx) => (
                      <span
                        key={idx}
                        className="star-glyph"
                        style={{
                          color: STAR_COLORS[idx % STAR_COLORS.length],
                          animationDelay: `${(idx % 5) * 0.14}s`,
                        }}
                      >
                        ✦
                      </span>
                    ))}
                    {keySparks.map((sp) => (
                      <span
                        key={sp.id}
                        className="keystroke-ring"
                        style={{ left: `${Math.min(sp.idx * 22 + 10, 260)}px` }}
                      />
                    ))}
                  </div>
                )}
              </div>

              <input
                ref={inputRef}
                type={showPlain ? 'text' : 'password'}
                value={password}
                onChange={handlePasswordChange}
                className="real-password-input"
                autoFocus
                autoComplete="current-password"
                aria-label="Nhập mật khẩu vì tinh tú"
              />

              <button
                type="button"
                className="toggle-eye-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowPlain((v) => !v);
                }}
                title={showPlain ? 'Ẩn thành vì sao' : 'Xem ký tự đã nhập'}
              >
                {showPlain ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            {statusNote && <div className="gate-note">{statusNote}</div>}

            <button type="submit" className="btn-gate-enter" disabled={checking}>
              <Sparkles size={16} />
              <span>{checking ? 'Đang đối chiếu tinh tú...' : 'Mở Cổng Ngân Hà'}</span>
            </button>
          </form>
        </div>
      )}

      {phase === 'failure' && (
        <button
          type="button"
          className="gate-skip-btn"
          onClick={() => {
            setPhase('prompt');
            setTimeout(() => inputRef.current?.focus(), 60);
          }}
        >
          <RotateCcw size={14} />
          <span>Nhập lại ngay</span>
        </button>
      )}
    </div>
  );
}
