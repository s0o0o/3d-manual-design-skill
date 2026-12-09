// 인라인 SVG 아이콘 (stroke 기반, currentColor)
const s = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;

export const ICONS = {
  home: s('<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>'),
  settings: s('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  menu: s('<path d="M5 7h14M5 12h14M5 17h14"/>'),
  close: s('<path d="M6 6l12 12M18 6 6 18"/>'),
  more: s('<circle cx="5.5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="18.5" cy="12" r="1.2" fill="currentColor"/>'),
  camera: s('<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/><circle cx="12" cy="12" r="3"/>'),
  pause: s('<path d="M9 6v12M15 6v12"/>'),
  play: s('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'),
  replay: s('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>'),
  check: s('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 'stroke-width="2.4"'),
  touch: s('<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10.5V9a1.5 1.5 0 0 1 3 0v2"/><path d="M15 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a5 5 0 0 1-4-2l-2.6-3.6a1.4 1.4 0 0 1 2.2-1.7L9 15.5"/><path d="M6 6.5a5 5 0 0 1 9 0"/>'),
  // 카테고리
  all: s('<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'),
  use: s('<path d="M7 8h10l-1.2 12H8.2z"/><path d="M6 8c0-2.5 2.7-4 6-4s6 1.5 6 4"/><path d="M13 4l2-2.5"/>'),
  care: s('<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/><path d="M9.5 14.5a2.6 2.6 0 0 0 2.5 2.5"/>'),
  info: s('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".9" fill="currentColor"/>'),
  // 기능
  assembly: s('<path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>'),
  power: s('<path d="M12 3v8"/><path d="M6.6 6.6a7.5 7.5 0 1 0 10.8 0"/>'),
  slush: s('<path d="M6.5 9h11l-1.4 11.5H7.9z"/><path d="M5.5 9c.3-3 3-5 6.5-5s6.2 2 6.5 5"/><path d="M13.5 4 15.5 1.5"/><path d="M9 13.5h6"/>'),
  lock: s('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.5" r="1.3"/>'),
  rinse: s('<path d="M12 3s5 5.4 5 9.3a5 5 0 0 1-10 0C7 8.4 12 3 12 3z"/><path d="M3.5 19c2 1.4 3.5 1.4 5.5 0s3.5-1.4 5.5 0 3.5 1.4 5.5 0"/>'),
  clean: s('<path d="M14 4.5 19.5 10"/><path d="m12.5 6 5.5 5.5-7.5 7.5H5v-5.5z"/><path d="M8.5 13.5 11 16"/>'),
  parts: s('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M5.3 5.3l2.8 2.8M15.9 15.9l2.8 2.8M5.3 18.7l2.8-2.8M15.9 8.1l2.8-2.8"/>'),
  error: s('<path d="M12 3.5 21 19.5H3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17" r=".9" fill="currentColor"/>'),
  guide: s('<path d="M5 4.5h10.5L19 8v11.5H5z"/><path d="M15 4.5V8h4M8.5 12h7M8.5 15.5h7"/>'),
  safety: s('<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>'),
  warranty: s('<circle cx="12" cy="9.5" r="5.5"/><path d="m9 14.5-1.5 6.5 4.5-2.5 4.5 2.5-1.5-6.5"/>'),
  // 가이드 제스처
  rotate: s('<path d="M9 13V6.5a1.5 1.5 0 0 1 3 0V12"/><path d="M12 11V9.5a1.5 1.5 0 0 1 3 0v2.5a1.5 1.5 0 0 1 3 0v3a6 6 0 0 1-6 6h-1a5 5 0 0 1-4-2l-2-3a1.4 1.4 0 0 1 2.2-1.7L9 15"/><path d="M4 5.5c2-2 5-2.5 7.5-2.5M18 2.5l2 2-2 2"/>'),
  pan: s('<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M14 11.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a5 5 0 0 1-4-2l-2-3a1.4 1.4 0 0 1 2.2-1.7L8 15"/><path d="M19 4l2 2-2 2M21 6h-4"/>'),
  zoom: s('<path d="M7 7 3.5 3.5M3.5 7V3.5H7M17 17l3.5 3.5M20.5 17v3.5H17"/><path d="M9 12.5V9.5a1.5 1.5 0 0 1 3 0v3M12 12V8a1.5 1.5 0 0 1 3 0v6"/>'),
  idle: s('<path d="M5 12a7 7 0 1 0 2-5"/><path d="M5 4v4h4"/>'),
};

export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(el => {
    const k = el.dataset.icon;
    if (ICONS[k] && el.dataset.hydrated !== k) { el.innerHTML = ICONS[k]; el.dataset.hydrated = k; }
  });
}
export function setIcon(el, k) { el.dataset.icon = k; el.dataset.hydrated = ''; el.innerHTML = ICONS[k] || ''; el.dataset.hydrated = k; }
