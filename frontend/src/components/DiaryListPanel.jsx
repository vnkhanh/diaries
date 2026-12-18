import React from 'react';
import { BookOpen, ChevronLeft, Star } from 'lucide-react';
import { MOODS } from '../constants/cosmicPresets';

export default function DiaryListPanel({
  isOpen,
  diaries,
  selectedId,
  onSelectDiary,
  onClose,
}) {
  if (!isOpen) return null;

  return (
    <aside className="diary-list-panel">
      <div className="list-panel-header">
        <div className="list-panel-title">
          <BookOpen size={16} />
          <span>Nhật Ký Trong Ngân Hà ({diaries.length})</span>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} title="Thu gọn danh sách">
          <ChevronLeft size={18} />
        </button>
      </div>

      <div className="list-panel-body">
        {diaries.length === 0 ? (
          <div className="list-empty">
            Chưa có tinh hà nào khớp với bộ lọc hiện tại.
          </div>
        ) : (
          diaries.map((d) => {
            const moodMeta = MOODS[d.mood] || MOODS.peaceful;
            const isSelected = d.id === selectedId;
            return (
              <button
                key={d.id}
                type="button"
                className={`nebula-list-card ${isSelected ? 'is-selected' : ''}`}
                onClick={() => onSelectDiary(d)}
              >
                <div className="list-card-top">
                  <span
                    className="list-card-orb"
                    style={{
                      background: `radial-gradient(circle, #fff 0%, ${d.color_primary} 55%, ${d.color_secondary} 100%)`,
                      boxShadow: `0 0 10px ${d.color_primary}`,
                    }}
                  />
                  <span className="list-card-title">{d.title}</span>
                  {d.is_favorite && <Star size={13} className="star-gold" fill="currentColor" />}
                </div>
                <p className="list-card-excerpt">
                  {d.content.length > 72 ? `${d.content.slice(0, 72)}…` : d.content}
                </p>
                <div className="list-card-meta">
                  <span>{moodMeta.label}</span>
                  <span>{new Date(d.entry_date).toLocaleDateString('vi-VN')}</span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
