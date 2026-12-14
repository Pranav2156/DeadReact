export const MOBILE_LAYOUT_STORAGE_KEY = 'deadreact_mobile_layout_v1';

export const MOBILE_BUTTON_DEFS = [
  { id: 'joy', label: 'JOYSTICK', kind: 'joy' },
  { id: 'fire', label: 'FIRE', kind: 'btn' },
  { id: 'ads', label: 'AIM', kind: 'btn' },
  { id: 'jump', label: 'JUMP', kind: 'btn' },
  { id: 'slide', label: 'SLIDE', kind: 'btn' },
  { id: 'reload', label: 'REL', kind: 'btn' },
  { id: 'swap', label: 'SWAP', kind: 'btn' },
  { id: 'score', label: 'SCORE', kind: 'mini' },
  { id: 'pause', label: 'PAUSE', kind: 'mini' },
];

export function getDefaultMobileLayout() {
  return {
    joy: { x: 0.13, y: 0.76, visible: true },
    fire: { x: 0.9, y: 0.76, visible: true },
    ads: { x: 0.78, y: 0.63, visible: true },
    jump: { x: 0.9, y: 0.5, visible: true },
    slide: { x: 0.78, y: 0.85, visible: true },
    reload: { x: 0.8, y: 0.41, visible: true },
    swap: { x: 0.67, y: 0.8, visible: true },
    score: { x: 0.44, y: 0.17, visible: true },
    pause: { x: 0.56, y: 0.17, visible: true },
  };
}

export function loadMobileLayout() {
  const defaults = getDefaultMobileLayout();
  if (typeof window === 'undefined' || !window.localStorage) {
    return defaults;
  }
  try {
    const raw = window.localStorage.getItem(MOBILE_LAYOUT_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const merged = {};
    for (const def of MOBILE_BUTTON_DEFS) {
      const item = parsed?.[def.id];
      const base = defaults[def.id];
      merged[def.id] = {
        x: typeof item?.x === 'number' ? Math.max(0.05, Math.min(0.95, item.x)) : base.x,
        y: typeof item?.y === 'number' ? Math.max(0.06, Math.min(0.94, item.y)) : base.y,
        visible: typeof item?.visible === 'boolean' ? item.visible : base.visible,
      };
    }
    return merged;
  } catch {
    return defaults;
  }
}

export function saveMobileLayout(layout) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(MOBILE_LAYOUT_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Ignore storage quota errors
  }
}
