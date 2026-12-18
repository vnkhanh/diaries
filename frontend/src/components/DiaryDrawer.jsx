import React, { useEffect, useState } from 'react';
import { Calendar, Compass, Edit3, Lock, Orbit, Star, Trash2, Unlock, X } from 'lucide-react';
import { MOODS, NEBULA_TYPES } from '../constants/cosmicPresets';

export default function DiaryDrawer({
  diary,
  followSelected,
  onToggleFollow,
  onClose,
  onEdit,
  onDelete,
  onToggleFavorite,
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
    setBusy(false);
  }, [diary?.id]);

  if (!diary) return null;

  const moodMeta = MOODS[diary.mood] || MOODS.peaceful;
  const nebulaMeta = NEBULA_TYPES.find((n) => n.id === diary.nebula_type) || NEBULA_TYPES[0];

  const handleDelete = async () => {
    try {
      setBusy(true);
      await onDelete(diary.id);
      setConfirmDelete(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="diary-drawer">
      <div className="drawer-sheet-handle" aria-hidden="true" />
      <div className="drawer-header">
        <div className="drawer-badge-row">
          <span
            className="drawer-mood-chip"
            style={{
              borderColor: diary.color_primary,
              background: `linear-gradient(135deg, ${diary.color_primary}28, ${diary.color_secondary}22)`,
            }}
          >
            <span
              className="mood-dot-sm"
              style={{ background: diary.color_primary }}
            />
            {moodMeta.label}
          </span>

          <span className="drawer-nebula-type">{nebulaMeta.label}</span>
        </div>

        <div className="drawer-actions">
          <button
            type="button"
            className={`icon-btn ${diary.is_favorite ? 'is-gold' : ''}`}
            onClick={() => onToggleFavorite(diary.id)}
            title={diary.is_favorite ? 'Bỏ đánh dấu ngôi sao sáng' : 'Đánh dấu ngôi sao sáng'}
          >
            <Star size={17} fill={diary.is_favorite ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            className={`icon-btn ${followSelected ? 'is-active' : ''}`}
            onClick={onToggleFollow}
            title={followSelected ? 'Bỏ khóa camera theo dõi' : 'Theo dõi tinh hà trên quỹ đạo'}
          >
            {followSelected ? <Lock size={16} /> : <Unlock size={16} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => onEdit(diary)}
            title="Chỉnh sửa nhật ký"
          >
            <Edit3 size={16} />
          </button>
          <button type="button" className="icon-btn" onClick={onClose} title="Đóng">
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="drawer-orb-banner">
        <div
          className="drawer-orb-glow"
          style={{
            background: `radial-gradient(circle, #fff 0%, ${diary.color_primary} 38%, ${diary.color_secondary} 70%, transparent 100%)`,
          }}
        />
        <div className="drawer-title-wrap">
          <h1>{diary.title}</h1>
          <div className="drawer-date">
            <Calendar size={14} />
            <span>
              {new Date(diary.entry_date).toLocaleString('vi-VN', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
        </div>
      </div>

      <div className="drawer-content-scroll">
        <div className="diary-body">{diary.content}</div>

        {diary.tags && diary.tags.length > 0 && (
          <div className="drawer-tags">
            {diary.tags.map((tag) => (
              <span key={tag} className="tag-chip">
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="cosmic-telemetry">
          <div className="telemetry-title">
            <Compass size={14} />
            <span>Thông số quỹ đạo quanh Hệ Mặt Trời</span>
          </div>
          <div className="telemetry-grid">
            <div className="telemetry-item">
              <span>Khoảng cách</span>
              <strong>{Math.round(diary.orbit_radius)} AU*</strong>
            </div>
            <div className="telemetry-item">
              <span>Vận tốc góc</span>
              <strong>{Number(diary.orbit_speed).toFixed(4)} rad/s</strong>
            </div>
            <div className="telemetry-item">
              <span>Độ nghiêng</span>
              <strong>{Math.round((diary.orbit_inclination || 0.35) * 90)}°</strong>
            </div>
            <div className="telemetry-item">
              <span>Cường độ sáng</span>
              <strong>{(diary.size || 1).toFixed(2)}x</strong>
            </div>
          </div>
        </div>
      </div>

      <div className="drawer-footer">
        <button
          type="button"
          className={`btn-follow ${followSelected ? 'is-active' : ''}`}
          onClick={onToggleFollow}
        >
          <Orbit size={15} />
          <span>{followSelected ? 'Đang theo dõi quỹ đạo' : 'Theo dõi tinh hà'}</span>
        </button>

        {!confirmDelete ? (
          <button
            type="button"
            className="btn-danger-ghost"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 size={15} />
            <span>Xóa</span>
          </button>
        ) : (
          <div className="confirm-delete-group">
            <button
              type="button"
              className="btn-danger-solid"
              disabled={busy}
              onClick={handleDelete}
            >
              {busy ? 'Đang xóa...' : 'Xác nhận xóa'}
            </button>
            <button
              type="button"
              className="btn-ghost-sm"
              onClick={() => setConfirmDelete(false)}
            >
              Hủy
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
