export const MOBILE_LAYOUT_STORAGE_KEY = 'deadreact_mobile_layout_v1';
export const SETTINGS_STORAGE_KEY = 'deadreact_settings_v1';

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

function clampNum(v, min, max, fallback) {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
}

export function getDefaultMobileLayout() {
  return {
    joy: { x: 0.17, y: 0.74, visible: true, scale: 1.0, alpha: 0.9 },
    fire: { x: 0.89, y: 0.74, visible: true, scale: 1.0, alpha: 0.9 },
    ads: { x: 0.75, y: 0.64, visible: true, scale: 1.0, alpha: 0.9 },
    jump: { x: 0.89, y: 0.49, visible: true, scale: 1.0, alpha: 0.9 },
    slide: { x: 0.75, y: 0.86, visible: true, scale: 1.0, alpha: 0.9 },
    reload: { x: 0.63, y: 0.56, visible: true, scale: 1.0, alpha: 0.9 },
    swap: { x: 0.63, y: 0.80, visible: true, scale: 1.0, alpha: 0.9 },
    score: { x: 0.36, y: 0.89, visible: true, scale: 1.0, alpha: 0.9 },
    pause: { x: 0.53, y: 0.89, visible: true, scale: 1.0, alpha: 0.9 },
  };
}

export function loadMobileLayout(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  const defaults = getDefaultMobileLayout();
  if (!storage) {
    return defaults;
  }
  try {
    const raw = storage.getItem(MOBILE_LAYOUT_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const merged = {};
    for (const def of MOBILE_BUTTON_DEFS) {
      const item = parsed?.[def.id];
      const base = defaults[def.id];
      merged[def.id] = {
        x: clampNum(item?.x, 0.05, 0.95, base.x),
        y: clampNum(item?.y, 0.06, 0.94, base.y),
        visible: typeof item?.visible === 'boolean' ? item.visible : base.visible,
        scale: clampNum(item?.scale, 0.6, 1.75, base.scale),
        alpha: clampNum(item?.alpha, 0.35, 1.0, base.alpha),
      };
    }
    return merged;
  } catch {
    return defaults;
  }
}

export function saveMobileLayout(layout, storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!storage) return;
  try {
    storage.setItem(MOBILE_LAYOUT_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Ignore storage quota errors
  }
}

const VALID_MODES = new Set(['ffa', 'tdm']);
const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);
const VALID_WEAPONS = new Set(['ar', 'smg', 'shotgun', 'sniper']);
const SETTINGS_KEYS = [
  'mapId',
  'mode',
  'botCount',
  'difficulty',
  'primaryWeapon',
  'playerName',
  'sensitivity',
  'adsSensMult',
  'fov',
  'mobileControls',
  'touchSensitivity',
  'mobileBtnScale',
  'mobileAutoFire',
  'volume',
];

function sanitizeSettings(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const out = {};
  if (typeof raw.mapId === 'string' && raw.mapId.length > 0) out.mapId = raw.mapId;
  if (VALID_MODES.has(raw.mode)) out.mode = raw.mode;
  if (typeof raw.botCount === 'number' && Number.isFinite(raw.botCount)) {
    out.botCount = Math.round(clampNum(raw.botCount, 0, 11, 6));
  }
  if (VALID_DIFFICULTIES.has(raw.difficulty)) out.difficulty = raw.difficulty;
  if (VALID_WEAPONS.has(raw.primaryWeapon)) out.primaryWeapon = raw.primaryWeapon;
  if (typeof raw.playerName === 'string' && raw.playerName.trim().length > 0) {
    out.playerName = raw.playerName.slice(0, 14);
  }
  if (typeof raw.sensitivity === 'number' && Number.isFinite(raw.sensitivity)) {
    out.sensitivity = clampNum(raw.sensitivity, 0.2, 3.5, 1.0);
  }
  if (typeof raw.adsSensMult === 'number' && Number.isFinite(raw.adsSensMult)) {
    out.adsSensMult = clampNum(raw.adsSensMult, 0.2, 1.5, 0.65);
  }
  if (typeof raw.fov === 'number' && Number.isFinite(raw.fov)) {
    out.fov = Math.round(clampNum(raw.fov, 65, 115, 88));
  }
  if (typeof raw.mobileControls === 'boolean') out.mobileControls = raw.mobileControls;
  if (typeof raw.touchSensitivity === 'number' && Number.isFinite(raw.touchSensitivity)) {
    out.touchSensitivity = clampNum(raw.touchSensitivity, 0.3, 3.5, 1.25);
  }
  if (typeof raw.mobileBtnScale === 'number' && Number.isFinite(raw.mobileBtnScale)) {
    out.mobileBtnScale = clampNum(raw.mobileBtnScale, 0.6, 1.6, 1.0);
  }
  if (typeof raw.mobileAutoFire === 'boolean') out.mobileAutoFire = raw.mobileAutoFire;
  if (typeof raw.volume === 'number' && Number.isFinite(raw.volume)) {
    out.volume = clampNum(raw.volume, 0, 1, 0.6);
  }
  return out;
}

export function loadUserSettings(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!storage) return {};
  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return {};
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveUserSettings(partial, storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!storage || !partial || typeof partial !== 'object') return;
  const filtered = {};
  let hasAny = false;
  for (const key of SETTINGS_KEYS) {
    if (key in partial) {
      filtered[key] = partial[key];
      hasAny = true;
    }
  }
  if (!hasAny) return;
  try {
    const current = loadUserSettings(storage);
    const next = { ...current, ...sanitizeSettings(filtered) };
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}
