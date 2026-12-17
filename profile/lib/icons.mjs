import * as si from 'simple-icons';

const SLUG_TO_EXPORT = {
  react: 'siReact',
  nextdotjs: 'siNextdotjs',
  typescript: 'siTypescript',
  javascript: 'siJavascript',
  tailwindcss: 'siTailwindcss',
  framer: 'siFramer',
  html5: 'siHtml5',
  css: 'siCss',
  nodedotjs: 'siNodedotjs',
  nestjs: 'siNestjs',
  postgresql: 'siPostgresql',
  mongodb: 'siMongodb',
  php: 'siPhp',
  mysql: 'siMysql',
  git: 'siGit',
  github: 'siGithub',
  gmail: 'siGmail'
};

const CUSTOM_ICONS = {
  portfolio: {
    type: 'stroke',
    paths: [
      'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z',
      'M2 12h20',
      'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z'
    ]
  },
  linkedin: {
    type: 'stroke',
    paths: [
      'M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6Z',
      'M2 9h4v12H2z',
      'M4 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z'
    ]
  },
  email: {
    type: 'stroke',
    paths: [
      'M3 5h18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
      'm22 7-10 6L2 7'
    ]
  },
  code: {
    type: 'stroke',
    paths: [
      'm16 18 6-6-6-6',
      'm8 6-6 6 6 6'
    ]
  }
};

function hexLuminance(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Resolve a brand icon from simple-icons or fallback to a custom 24x24 line icon.
 */
export function resolveIcon(slug, theme) {
  const key = SLUG_TO_EXPORT[slug];
  const icon = key ? si[key] : null;

  if (icon) {
    let color = `#${icon.hex}`;
    const lum = hexLuminance(color);
    if (theme.mode === 'dark' && lum < 88) {
      color = theme.text;
    } else if (theme.mode === 'light' && lum > 205) {
      color = theme.text;
    }
    return {
      type: 'fill',
      path: icon.path,
      color
    };
  }

  const custom = CUSTOM_ICONS[slug] || CUSTOM_ICONS.code;
  return {
    type: 'stroke',
    paths: custom.paths,
    color: theme.accentBright
  };
}

/**
 * Render an icon into an SVG <g> positioned at (x, y) and scaled to `size` px.
 */
export function renderIconSvg(slug, theme, x, y, size = 28, useThemeAccent = false) {
  const resolved = resolveIcon(slug, theme);
  const scale = (size / 24).toFixed(4);
  const color = useThemeAccent ? theme.accentBright : resolved.color;

  if (resolved.type === 'fill') {
    return `<g transform="translate(${x}, ${y}) scale(${scale})"><path d="${resolved.path}" fill="${color}" /></g>`;
  }

  const paths = resolved.paths
    .map(
      (d) =>
        `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />`
    )
    .join('');
  return `<g transform="translate(${x}, ${y}) scale(${scale})">${paths}</g>`;
}
