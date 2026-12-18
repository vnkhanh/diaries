import React, { useEffect, useState } from 'react';
import { Sparkles, X, Star } from 'lucide-react';
import { MOODS, NEBULA_TYPES } from '../constants/cosmicPresets';

function toLocalDateInput(isoStr) {
  const d = isoStr ? new Date(isoStr) : new Date();
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export default function DiaryModal({ isOpen, editingDiary, onClose, onSave }) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mood, setMood] = useState('peaceful');
  const [nebulaType, setNebulaType] = useState('spiral');
  const [colorPrimary, setColorPrimary] = useState(MOODS.peaceful.colorPrimary);
  const [colorSecondary, setColorSecondary] = useState(MOODS.peaceful.colorSecondary);
  const [tagsText, setTagsText] = useState('');
  const [entryDate, setEntryDate] = useState(toLocalDateInput());
  const [isFavorite, setIsFavorite] = useState(false);
  const [customOrbitRadius, setCustomOrbitRadius] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editingDiary) {
      setTitle(editingDiary.title || '');
      setContent(editingDiary.content || '');
      setMood(editingDiary.mood || 'peaceful');
      setNebulaType(editingDiary.nebula_type || 'spiral');
      setColorPrimary(editingDiary.color_primary || MOODS.peaceful.colorPrimary);
      setColorSecondary(editingDiary.color_secondary || MOODS.peaceful.colorSecondary);
      setTagsText((editingDiary.tags || []).join(', '));
      setEntryDate(toLocalDateInput(editingDiary.entry_date));
      setIsFavorite(Boolean(editingDiary.is_favorite));
      setCustomOrbitRadius(String(Math.round(editingDiary.orbit_radius || 320)));
    } else {
      const preset = MOODS.peaceful;
      setTitle('');
      setContent('');
      setMood('peaceful');
      setNebulaType(preset.nebulaType);
      setColorPrimary(preset.colorPrimary);
      setColorSecondary(preset.colorSecondary);
      setTagsText('');
      setEntryDate(toLocalDateInput());
      setIsFavorite(false);
      setCustomOrbitRadius('');
    }
  }, [isOpen, editingDiary]);

  if (!isOpen) return null;

  const handleMoodSelect = (nextMood) => {
    setMood(nextMood);
    const preset = MOODS[nextMood];
    if (preset) {
      setNebulaType(preset.nebulaType);
      setColorPrimary(preset.colorPrimary);
      setColorSecondary(preset.colorSecondary);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Vui lòng nhập tiêu đề cho tinh hà nhật ký.');
      return;
    }
    if (!content.trim()) {
      setError('Hãy viết đôi dòng nhật ký trước khi phóng tinh hà lên quỹ đạo.');
      return;
    }

    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const payload = {
      title: title.trim(),
      content: content.trim(),
      mood,
      nebula_type: nebulaType,
      color_primary: colorPrimary,
      color_secondary: colorSecondary,
      tags,
      is_favorite: isFavorite,
      entry_date: entryDate ? new Date(entryDate).toISOString() : new Date().toISOString(),
    };

    const parsedRadius = parseFloat(customOrbitRadius);
    if (!Number.isNaN(parsedRadius) && parsedRadius >= 190 && parsedRadius <= 950) {
      payload.orbit_radius = parsedRadius;
    }

    try {
      setSaving(true);
      await onSave(payload, editingDiary?.id);
      onClose();
    } catch (err) {
      setError(err.message || 'Không thể lưu tinh hà nhật ký.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="cosmic-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <span
              className="nebula-preview-orb"
              style={{
                background: `radial-gradient(circle at 35% 35%, #ffffff, ${colorPrimary} 45%, ${colorSecondary} 85%, transparent)`,
                boxShadow: `0 0 24px ${colorPrimary}`,
              }}
            />
            <div>
              <h2>{editingDiary ? 'Chỉnh Sửa Tinh Hà Nhật Ký' : 'Khởi Tạo Tinh Hà Nhật Ký Mới'}</h2>
              <p>Mỗi trang viết sẽ hóa thành một tinh vân xoay quanh Hệ Mặt Trời</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {error && <div className="form-error">{error}</div>}

          <div className="form-row">
            <label className="field-label">
              <span>Tiêu đề tinh hà *</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Đêm ngắm sao băng tháng 12..."
                maxLength={200}
                autoFocus
              />
            </label>
          </div>

          <div className="form-row two-cols">
            <label className="field-label">
              <span>Thời điểm ghi lại</span>
              <input
                type="datetime-local"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
              />
            </label>

            <label className="field-label">
              <span>Hình dáng tinh vân</span>
              <select value={nebulaType} onChange={(e) => setNebulaType(e.target.value)}>
                {NEBULA_TYPES.map((nt) => (
                  <option key={nt.id} value={nt.id}>
                    {nt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="form-row">
            <span className="field-caption">Tâm trạng & sắc thái tinh hà</span>
            <div className="mood-grid">
              {Object.values(MOODS).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`mood-pill ${mood === m.id ? 'is-active' : ''}`}
                  onClick={() => handleMoodSelect(m.id)}
                  style={{
                    '--mood-c1': m.colorPrimary,
                    '--mood-c2': m.colorSecondary,
                  }}
                >
                  <span className="mood-swatch" />
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="form-row">
            <label className="field-label">
              <span>Nội dung nhật ký *</span>
              <textarea
                rows={6}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Hãy thả những suy nghĩ, kỷ niệm hoặc ước mơ của bạn vào quỹ đạo vũ trụ..."
              />
            </label>
          </div>

          <div className="form-row three-cols">
            <label className="field-label">
              <span>Thẻ gắn (cách bởi dấu phẩy)</span>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="ký ức, đêm, bình yên"
              />
            </label>

            <label className="field-label">
              <span>Bán kính quỹ đạo (tùy chọn)</span>
              <input
                type="number"
                min="230"
                max="800"
                step="10"
                value={customOrbitRadius}
                onChange={(e) => setCustomOrbitRadius(e.target.value)}
                placeholder="Tự động (235–680)"
              />
            </label>

            <div className="field-label">
              <span>Màu tinh vân tùy chỉnh</span>
              <div className="color-pickers">
                <input
                  type="color"
                  value={colorPrimary}
                  onChange={(e) => setColorPrimary(e.target.value)}
                  title="Màu lõi tinh vân"
                />
                <input
                  type="color"
                  value={colorSecondary}
                  onChange={(e) => setColorSecondary(e.target.value)}
                  title="Màu viền khí sao"
                />
                <button
                  type="button"
                  className={`fav-toggle-btn ${isFavorite ? 'is-active' : ''}`}
                  onClick={() => setIsFavorite((v) => !v)}
                >
                  <Star size={14} fill={isFavorite ? 'currentColor' : 'none'} />
                  <span>Ngôi sao sáng</span>
                </button>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-ghost" onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="btn-cosmic" disabled={saving}>
              <Sparkles size={16} />
              <span>
                {saving
                  ? 'Đang phóng lên quỹ đạo...'
                  : editingDiary
                  ? 'Cập nhật tinh hà'
                  : 'Phóng tinh hà vào ngân hà'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
