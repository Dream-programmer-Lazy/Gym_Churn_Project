/** Class Tailwind theo mức nguy cơ (high | watch | healthy | pending), dùng chung cho nhãn, chấm, thanh điểm */
export const LEVEL_SOFT = { high: 'bg-high-soft text-high-text', watch: 'bg-watch-soft text-watch-text', healthy: 'bg-healthy-soft text-healthy-text', pending: 'bg-surface-3 text-muted' };
export const LEVEL_SOLID = { high: 'bg-high', watch: 'bg-watch', healthy: 'bg-healthy', pending: 'bg-subtle' };
export const LEVEL_TEXT = { high: 'text-high-text', watch: 'text-watch-text', healthy: 'text-healthy-text', pending: 'text-muted' };
export const LEVEL_BORDER = { high: 'border-t-high', watch: 'border-t-watch', healthy: 'border-t-healthy', pending: 'border-t-subtle' };
export const levelSoft = (l) => LEVEL_SOFT[l] || LEVEL_SOFT.pending;
export const levelSolid = (l) => LEVEL_SOLID[l] || LEVEL_SOLID.pending;
export const levelText = (l) => LEVEL_TEXT[l] || LEVEL_TEXT.pending;
