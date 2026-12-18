import React, { useCallback, useEffect, useState } from 'react';
import {
  Compass,
  Eye,
  EyeOff,
  List,
  LockKeyhole,
  Orbit,
  Pause,
  Play,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Wand2,
} from 'lucide-react';
import {
  authApi,
  clearAuthToken,
  diaryApi,
  getAuthToken,
  setUnauthorizedHandler,
} from './api/diaryApi';
import { MOODS } from './constants/cosmicPresets';
import CosmicGate from './components/CosmicGate';
import GalaxyCanvas from './components/GalaxyCanvas';
import DiaryDrawer from './components/DiaryDrawer';
import DiaryModal from './components/DiaryModal';
import DiaryListPanel from './components/DiaryListPanel';

const SPEED_OPTIONS = [0.5, 1, 2.5, 5];

export default function App() {
  const [authChecking, setAuthChecking] = useState(true);
  const [unlocked, setUnlocked] = useState(false);

  const [diaries, setDiaries] = useState([]);
  const [selectedDiary, setSelectedDiary] = useState(null);
  const [editingDiary, setEditingDiary] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Filters
  const [moodFilter, setMoodFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  // Simulation controls
  const [isPlaying, setIsPlaying] = useState(true);
  const [speedIdx, setSpeedIdx] = useState(1);
  const [showOrbits, setShowOrbits] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [followSelected, setFollowSelected] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [launchEvent, setLaunchEvent] = useState(null);
  const [dissolveEvent, setDissolveEvent] = useState(null);

  // Status
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [toast, setToast] = useState('');

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3200);
  }, []);

  const handleLock = useCallback(() => {
    clearAuthToken();
    setUnlocked(false);
    setDiaries([]);
    setSelectedDiary(null);
    setFollowSelected(false);
    setModalOpen(false);
    setListOpen(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleLock);
    return () => setUnauthorizedHandler(null);
  }, [handleLock]);

  useEffect(() => {
    let active = true;
    const token = getAuthToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    authApi
      .checkSession()
      .then(() => {
        if (active) setUnlocked(true);
      })
      .catch(() => {
        clearAuthToken();
        if (active) setUnlocked(false);
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchDiaries = useCallback(async () => {
    if (!unlocked) return;
    try {
      setApiError('');
      const res = await diaryApi.list({
        mood: moodFilter,
        search: searchQuery,
        favorites: favoritesOnly,
      });
      const list = res?.diaries || [];
      setDiaries(list);
      setSelectedDiary((prev) => {
        if (!prev) return null;
        return list.find((d) => d.id === prev.id) || null;
      });
    } catch (err) {
      setApiError(err.message || 'Không thể kết nối máy chủ Go & PostgreSQL.');
    } finally {
      setLoading(false);
    }
  }, [unlocked, moodFilter, searchQuery, favoritesOnly]);

  useEffect(() => {
    if (!unlocked) return;
    const timer = setTimeout(() => {
      fetchDiaries();
    }, 150);
    return () => clearTimeout(timer);
  }, [unlocked, fetchDiaries]);

  const handleSaveDiary = async (payload, existingId) => {
    if (existingId) {
      const updated = await diaryApi.update(existingId, payload);
      await fetchDiaries();
      setSelectedDiary(updated);
      showToast('Đã cập nhật tinh hà nhật ký!');
    } else {
      const created = await diaryApi.create(payload);
      await fetchDiaries();
      setSelectedDiary(created);
      setFollowSelected(true);
      setLaunchEvent({ diary: created, nonce: Date.now() });
      showToast('Đang phóng tinh hà vào quỹ đạo Hệ Mặt Trời...');
    }
  };

  const handleDeleteDiary = async (id) => {
    const targetDiary = diaries.find((d) => d.id === id) || selectedDiary;
    await diaryApi.remove(id);
    if (targetDiary) {
      setDissolveEvent({ diary: targetDiary, nonce: Date.now() });
    }
    if (selectedDiary?.id === id) {
      setSelectedDiary(null);
      setFollowSelected(false);
    }
    showToast('Tinh hà đang tan biến thành bụi sao...');
    await fetchDiaries();
  };

  const handleToggleFavorite = async (id) => {
    const updated = await diaryApi.toggleFavorite(id);
    setDiaries((prev) => prev.map((d) => (d.id === id ? updated : d)));
    if (selectedDiary?.id === id) {
      setSelectedDiary(updated);
    }
  };

  const handleSeedSamples = async () => {
    try {
      const res = await diaryApi.seed();
      if (res?.seeded > 0) {
        await fetchDiaries();
        if (Array.isArray(res.diaries) && res.diaries.length > 0) {
          setLaunchEvent({ diaries: res.diaries, nonce: Date.now() });
        }
        showToast(`Đang phóng ${res.seeded} tinh hà mẫu vào quỹ đạo Hệ Mặt Trời!`);
      } else {
        showToast('Ngân hà của bạn đã có sẵn nhật ký.');
        await fetchDiaries();
      }
    } catch (err) {
      setApiError(err.message);
    }
  };

  const handleResetView = () => {
    setFollowSelected(false);
    setResetSignal((s) => s + 1);
  };

  const hasActiveFilter = moodFilter !== 'all' || searchQuery.trim() !== '' || favoritesOnly;

  if (authChecking) {
    return <div className="app-shell gate-loading" />;
  }

  if (!unlocked) {
    return (
      <CosmicGate
        onUnlocked={() => {
          setLoading(true);
          setUnlocked(true);
        }}
      />
    );
  }

  return (
    <div className="app-shell app-enter-bigbang">
      <GalaxyCanvas
        diaries={diaries}
        selectedId={selectedDiary?.id}
        onSelectDiary={(diary) => {
          setSelectedDiary(diary);
        }}
        isPlaying={isPlaying}
        speedMultiplier={SPEED_OPTIONS[speedIdx]}
        showOrbits={showOrbits}
        showLabels={showLabels}
        followSelected={followSelected}
        resetSignal={resetSignal}
        launchEvent={launchEvent}
        dissolveEvent={dissolveEvent}
      />

      {/* Top Cosmic HUD */}
      <header className="top-hud">
        <div className="brand-group">
          <button
            type="button"
            className={`hud-icon-btn ${listOpen ? 'is-active' : ''}`}
            onClick={() => {
              setListOpen((v) => !v);
              setMobileFiltersOpen(false);
            }}
            title="Danh sách các tinh hà nhật ký"
          >
            <List size={18} />
          </button>

          <div className="brand-title">
            <div className="brand-logo-wrap">
              <Sun size={18} className="brand-sun-icon" />
            </div>
            <div>
              <h1>Ngân Hà Nhật Ký</h1>
              <span className="brand-sub">
                {apiError
                  ? 'Chưa kết nối API / PostgreSQL'
                  : `${diaries.length} tinh hà đang xoay quanh Hệ Mặt Trời`}
              </span>
            </div>
          </div>
        </div>

        <div className={`hud-filters ${mobileFiltersOpen ? 'is-mobile-open' : ''}`}>
          <div className="search-box">
            <Search size={15} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tinh hà, từ khóa, thẻ..."
            />
          </div>

          <div className="mood-filter-strip">
            <button
              type="button"
              className={`filter-chip ${moodFilter === 'all' ? 'is-active' : ''}`}
              onClick={() => setMoodFilter('all')}
            >
              Tất cả
            </button>
            {Object.values(MOODS).map((m) => (
              <button
                key={m.id}
                type="button"
                className={`filter-chip ${moodFilter === m.id ? 'is-active' : ''}`}
                onClick={() => setMoodFilter((prev) => (prev === m.id ? 'all' : m.id))}
              >
                <span className="chip-dot" style={{ background: m.colorPrimary }} />
                <span>{m.label}</span>
              </button>
            ))}
            <button
              type="button"
              className={`filter-chip ${favoritesOnly ? 'is-active is-gold' : ''}`}
              onClick={() => setFavoritesOnly((v) => !v)}
              title="Chỉ hiện ngôi sao sáng (yêu thích)"
            >
              <Star size={13} fill={favoritesOnly ? 'currentColor' : 'none'} />
              <span>Yêu thích</span>
            </button>
          </div>
        </div>

        <div className="hud-right-actions">
          <button
            type="button"
            className={`hud-icon-btn mobile-filter-toggle ${mobileFiltersOpen || hasActiveFilter ? 'is-active' : ''}`}
            onClick={() => {
              setMobileFiltersOpen((v) => !v);
              setListOpen(false);
            }}
            title="Tìm kiếm & lọc tâm trạng"
            aria-label="Tìm kiếm và lọc tâm trạng"
          >
            <SlidersHorizontal size={16} />
            {hasActiveFilter && <span className="filter-active-dot" />}
          </button>
          <button
            type="button"
            className="btn-create-nebula"
            onClick={() => {
              setEditingDiary(null);
              setModalOpen(true);
            }}
          >
            <Plus size={17} />
            <span className="btn-create-label">Viết Nhật Ký</span>
          </button>
          <button
            type="button"
            className="hud-icon-btn"
            onClick={handleLock}
            title="Khóa ngân hà (quay về màn hình mật khẩu)"
          >
            <LockKeyhole size={16} />
          </button>
        </div>
      </header>

      {/* Non-blocking error notice if backend/DB not yet configured */}
      {apiError && (
        <div className="api-alert-banner">
          <span>
            <strong>Chưa kết nối được Backend/PostgreSQL:</strong> {apiError} — Hãy kiểm tra{' '}
            <code>backend/.env</code> và chạy máy chủ Go (<code>go run ./cmd/server</code>).
          </span>
          <button type="button" onClick={fetchDiaries}>
            Thử lại
          </button>
        </div>
      )}

      {/* Empty Galaxy Prompt */}
      {!loading && !apiError && diaries.length === 0 && !hasActiveFilter && (
        <div className="empty-galaxy-card">
          <div className="empty-badge">
            <Sparkles size={16} />
            <span>Hệ Mặt Trời đang chờ tinh hà đầu tiên</span>
          </div>
          <h2>Bầu trời đêm của bạn còn trống</h2>
          <p>
            Mỗi trang nhật ký bạn viết sẽ hóa thành một tinh hà mang sắc thái riêng, mãi xoay
            quanh Hệ Mặt Trời.
          </p>
          <div className="empty-actions">
            <button
              type="button"
              className="btn-cosmic"
              onClick={() => {
                setEditingDiary(null);
                setModalOpen(true);
              }}
            >
              <Plus size={16} />
              <span>Viết nhật ký đầu tiên</span>
            </button>
            <button type="button" className="btn-ghost" onClick={handleSeedSamples}>
              <Wand2 size={16} />
              <span>Tạo 6 tinh hà mẫu</span>
            </button>
          </div>
        </div>
      )}

      {/* Left Collapsible Diary List */}
      <DiaryListPanel
        isOpen={listOpen}
        diaries={diaries}
        selectedId={selectedDiary?.id}
        onSelectDiary={(diary) => {
          setSelectedDiary(diary);
          setFollowSelected(true);
          if (window.innerWidth <= 768) {
            setListOpen(false);
          }
        }}
        onClose={() => setListOpen(false)}
      />

      {/* Right Diary Reader Drawer */}
      <DiaryDrawer
        diary={selectedDiary}
        followSelected={followSelected}
        onToggleFollow={() => setFollowSelected((v) => !v)}
        onClose={() => {
          setSelectedDiary(null);
          setFollowSelected(false);
        }}
        onEdit={(diary) => {
          setEditingDiary(diary);
          setModalOpen(true);
        }}
        onDelete={handleDeleteDiary}
        onToggleFavorite={handleToggleFavorite}
      />

      {/* Bottom-left Cosmic Simulation Controls */}
      <div className="bottom-controls">
        <button
          type="button"
          className="ctrl-btn"
          onClick={() => setIsPlaying((v) => !v)}
          title={isPlaying ? 'Tạm dừng quỹ đạo' : 'Tiếp tục quỹ đạo'}
        >
          {isPlaying ? <Pause size={15} /> : <Play size={15} />}
          <span>{isPlaying ? 'Đang quay' : 'Tạm dừng'}</span>
        </button>

        <button
          type="button"
          className="ctrl-btn"
          onClick={() => setSpeedIdx((i) => (i + 1) % SPEED_OPTIONS.length)}
          title="Đổi tốc độ quay"
        >
          <Orbit size={15} />
          <span>{SPEED_OPTIONS[speedIdx]}x</span>
        </button>

        <button
          type="button"
          className={`ctrl-btn ${showOrbits ? 'is-active' : ''}`}
          onClick={() => setShowOrbits((v) => !v)}
          title="Hiện/Ẩn đường quỹ đạo"
        >
          <Compass size={15} />
          <span>Quỹ đạo</span>
        </button>

        <button
          type="button"
          className={`ctrl-btn ${showLabels ? 'is-active' : ''}`}
          onClick={() => setShowLabels((v) => !v)}
          title="Hiện/Ẩn tên tinh hà & hành tinh"
        >
          {showLabels ? <Eye size={15} /> : <EyeOff size={15} />}
          <span>Nhãn tên</span>
        </button>

        <button
          type="button"
          className="ctrl-btn"
          onClick={handleResetView}
          title="Đưa camera về trung tâm Hệ Mặt Trời"
        >
          <Sun size={15} />
          <span>Về Mặt Trời</span>
        </button>
      </div>

      {/* Hint pill */}
      <div className="canvas-hint">
        Kéo để di chuyển • Cuộn chuột để thu phóng • Nhấn vào tinh hà để đọc nhật ký
      </div>

      {/* Toast Notification */}
      {toast && <div className="cosmic-toast">{toast}</div>}

      {/* Create / Edit Modal */}
      <DiaryModal
        isOpen={modalOpen}
        editingDiary={editingDiary}
        onClose={() => {
          setModalOpen(false);
          setEditingDiary(null);
        }}
        onSave={handleSaveDiary}
      />
    </div>
  );
}
