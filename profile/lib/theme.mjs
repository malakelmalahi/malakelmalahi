import crypto from 'node:crypto';

export const THEMES = {
  light: {
    mode: 'light',
    card: '#FBF3EC',
    tile: '#F5EAE2',
    border: '#EAD3CC',
    text: '#1E0B0C',
    muted: '#7A5E5A',
    squares: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    portraitShades: ['#F1E2DD', '#F8CFC8', '#F4A59C', '#EC6D65', '#E1141A', '#BE1015', '#9A0B10'],
    accent: '#E1141A',
    accentBright: '#9A0B10',
    langPalette: ['#9A0B10', '#E1141A', '#F08A80', '#C94A49', '#F7C6BF', '#7A5E5A']
  },
  dark: {
    mode: 'dark',
    card: '#140A0B',
    tile: '#1C0F11',
    border: '#2E1A1C',
    text: '#FBF3EC',
    muted: '#A98F8B',
    squares: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    portraitShades: ['#24100F', '#420B0F', '#6B0F14', '#9A1218', '#C61319', '#EB3136', '#FF5A5E'],
    accent: '#E1141A',
    accentBright: '#FF5A5E',
    langPalette: ['#FF5A5E', '#E1141A', '#9A1218', '#F08A80', '#5A0D12', '#A98F8B']
  }
};

export function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function shortHash(text) {
  return crypto.createHash('sha256').update(String(text)).digest('hex').slice(0, 7);
}

export function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines) break;
      current = word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length >= maxChars ? `${last.slice(0, maxChars - 1)}…` : `${last}…`;
  }

  return lines;
}

export function formatShortDate(isoDate) {
  if (!isoDate) return '—';
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

export function waveDelayRules(count, maxDelaySec, classPrefix = 'w') {
  const lines = [];
  const denom = Math.max(1, count - 1);
  for (let i = 0; i < count; i += 1) {
    const delay = ((i / denom) * maxDelaySec).toFixed(3);
    lines.push(`.${classPrefix}${i} { animation-delay: ${delay}s; }`);
  }
  return lines.join('\n');
}
