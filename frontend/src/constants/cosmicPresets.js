export const MOODS = {
  happy: {
    id: 'happy',
    label: 'Rực Rỡ',
    description: 'Niềm vui & ánh nắng ấm áp',
    colorPrimary: '#fbbf24',
    colorSecondary: '#f97316',
    nebulaType: 'supernova',
  },
  peaceful: {
    id: 'peaceful',
    label: 'An Yên',
    description: 'Tĩnh lặng như bầu trời đêm',
    colorPrimary: '#38bdf8',
    colorSecondary: '#818cf8',
    nebulaType: 'spiral',
  },
  inspired: {
    id: 'inspired',
    label: 'Cảm Hứng',
    description: 'Ánh cực quang sáng tạo',
    colorPrimary: '#34d399',
    colorSecondary: '#22d3ee',
    nebulaType: 'spiral',
  },
  passionate: {
    id: 'passionate',
    label: 'Nhiệt Huyết',
    description: 'Nhịp tim rực cháy giữa tinh vân',
    colorPrimary: '#fb7185',
    colorSecondary: '#e11d48',
    nebulaType: 'butterfly',
  },
  melancholy: {
    id: 'melancholy',
    label: 'Trầm Lắng',
    description: 'Vòng tinh vân tím sâu thẳm',
    colorPrimary: '#a78bfa',
    colorSecondary: '#4f46e5',
    nebulaType: 'ring',
  },
  nostalgic: {
    id: 'nostalgic',
    label: 'Hoài Niệm',
    description: 'Bụi sao ký ức lấp lánh',
    colorPrimary: '#e2e8f0',
    colorSecondary: '#c084fc',
    nebulaType: 'cluster',
  },
};

export const NEBULA_TYPES = [
  { id: 'spiral', label: 'Tinh Hà Xoắn Ốc', hint: 'Hai nhánh sao xoáy quanh tâm sáng' },
  { id: 'ring', label: 'Tinh Vân Vòng Nhẫn', hint: 'Vành khí phát sáng bao bọc lõi sao' },
  { id: 'cluster', label: 'Cụm Sao Lấp Lánh', hint: 'Hàng chục ngôi sao kết tinh rực rỡ' },
  { id: 'butterfly', label: 'Tinh Vân Cánh Bướm', hint: 'Hai cánh khí đối xứng bung tỏa' },
  { id: 'supernova', label: 'Siêu Tân Tinh', hint: 'Tâm vụ nổ ánh sáng tỏa tia rực rỡ' },
];

export const SOLAR_PLANETS = [
  { name: 'Sao Thủy', radius: 42, size: 3.0, speed: 0.58, angle: 0.8, color: '#a8a29e', glow: '#d6d3d1', incl: 0.36 },
  { name: 'Sao Kim', radius: 64, size: 4.5, speed: 0.41, angle: 2.4, color: '#fcd34d', glow: '#f59e0b', incl: 0.36 },
  { name: 'Trái Đất', radius: 88, size: 5.0, speed: 0.31, angle: 4.1, color: '#38bdf8', glow: '#0284c7', incl: 0.36, hasMoon: true },
  { name: 'Sao Hỏa', radius: 112, size: 3.8, speed: 0.24, angle: 5.3, color: '#f87171', glow: '#dc2626', incl: 0.36 },
  { name: 'Sao Mộc', radius: 144, size: 8.8, speed: 0.14, angle: 1.5, color: '#fdba74', glow: '#ea580c', incl: 0.36 },
  { name: 'Sao Thổ', radius: 176, size: 7.5, speed: 0.10, angle: 3.6, color: '#fde68a', glow: '#ca8a04', incl: 0.36, hasRing: true },
  { name: 'Sao Thiên Vương', radius: 204, size: 5.5, speed: 0.07, angle: 0.2, color: '#67e8f9', glow: '#0891b2', incl: 0.36 },
  { name: 'Sao Hải Vương', radius: 224, size: 5.2, speed: 0.055, angle: 4.9, color: '#60a5fa', glow: '#2563eb', incl: 0.36 },
];
