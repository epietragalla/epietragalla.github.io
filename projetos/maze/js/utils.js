export const EASE_SCALE_META = {
  1: { emoji: '😫', label: 'Muito difícil' },
  2: { emoji: '🙁', label: 'Difícil' },
  3: { emoji: '😐', label: 'Neutro' },
  4: { emoji: '🙂', label: 'Fácil' },
  5: { emoji: '😄', label: 'Muito fácil' }
};

export function getEaseMetaForScore(score) {
  if (!score || isNaN(score)) return { emoji: '😐', label: 'Sem avaliações' };
  const rounded = Math.max(1, Math.min(5, Math.round(score)));
  return EASE_SCALE_META[rounded];
}

export function formatSequentialUserId(num) {
  return 'U' + String(Math.max(1, Number(num) || 1)).padStart(2, '0');
}

export function formatParticipantDisplay(code, rawName) {
  const cleanName = (rawName || '').trim();
  if (!cleanName || cleanName === code) return code;
  if (cleanName.startsWith(code + ' - ') || cleanName.startsWith(code + ' — ')) return cleanName;
  return `${code} - ${cleanName}`;
}

export function formatResultDateTime(ts) {
  const d = new Date(ts);
  if (isNaN(d)) return String(ts || '');
  const datePart = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const timePart = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${datePart} - ${timePart}`;
}

export function isValidHttpUrl(str) {
  try {
    const u = new URL(str);
    return u.protocol === 'http:' || u.protocol === 'https:' || str.startsWith('data:image/');
  } catch (_) {
    return false;
  }
}

export function isRealMobileDevice() {
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
    || (window.innerWidth <= 768 && ('ontouchstart' in window || navigator.maxTouchPoints > 0));
}

export function setNativeMobileImmersive(active) {
  document.body.classList.toggle('native-mobile-immersive', Boolean(active));
}

export function downloadFile(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}