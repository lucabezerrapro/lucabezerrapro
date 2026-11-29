// Small SVG helpers shared by every component.
import { lucide, octicons, brands, tabler } from './icons.mjs';

// Same font stack GitHub uses, so SVG text matches the rest of the page.
export const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif";

export const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Round to 2 decimals for compact output. */
export const r2 = (v) => Math.round(v * 100) / 100;

/** 1234 -> "1,234", 15300 -> "15.3k", null -> "—" */
export function fmt(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (value >= 100000) return `${r2(value / 1000).toFixed(0)}k`;
  if (value >= 10000) return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return value.toLocaleString('en-US');
}

/** Complete SVG document. `view` lets several files window the same drawing. */
export function svgDoc({ width, height, view, title, defs = '', body }) {
  const vb = view ? view.join(' ') : `0 0 ${width} ${height}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${r2(width)}" height="${r2(height)}" viewBox="${vb}" fill="none" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
${defs ? `<defs>${defs}</defs>\n` : ''}${body}
</svg>
`;
}

export function text(x, y, content, { size = 14, weight = 400, fill = '#f0f6fc', anchor = 'start', opacity, family = FONT, spacing } = {}) {
  return `<text x="${r2(x)}" y="${r2(y)}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}"${anchor !== 'start' ? ` text-anchor="${anchor}"` : ''}${opacity !== undefined ? ` opacity="${opacity}"` : ''}${spacing ? ` letter-spacing="${spacing}"` : ''}>${esc(content)}</text>`;
}

/** Lucide stroke icon (24 grid) drawn at x,y with size s. */
export function icon(name, x, y, s, { color = '#2bea7a', stroke = 2, fill = 'none', filter } = {}) {
  const inner = lucide[name];
  if (!inner) throw new Error(`Ícone desconhecido: "${name}". Veja a lista em scripts/lib/icons.mjs`);
  return `<g transform="translate(${r2(x)} ${r2(y)}) scale(${r2(s / 24 * 1000) / 1000})" fill="${fill}" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"${filter ? ` filter="url(#${filter})"` : ''}>${inner}</g>`;
}

/** GitHub Octicon (16 grid, filled). */
export function octicon(name, x, y, s, color = '#c9d1d9') {
  return `<g transform="translate(${r2(x)} ${r2(y)}) scale(${r2(s / 16 * 1000) / 1000})" fill="${color}">${octicons[name]}</g>`;
}

const luminance = (hex) => {
  const v = parseInt(hex.slice(1), 16);
  const [r, g, b] = [v >> 16, (v >> 8) & 255, v & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/**
 * Technology logo (24 grid) at x,y size s. A few logos get custom treatment so
 * they read well on dark pills, exactly like the reference design.
 */
export function techLogo(slug, x, y, s, color) {
  const k = r2(s / 24 * 1000) / 1000;
  const g = (inner) => `<g transform="translate(${r2(x)} ${r2(y)}) scale(${k})">${inner}</g>`;
  switch (slug) {
    case 'nextdotjs':
      return g(`<circle cx="12" cy="12" r="10.9" fill="#05080a" stroke="#f0f6fc" stroke-width="1.5"/><path d="M8.6 16.6V7.5l8.1 10.6M15.5 7.5v6.3" stroke="#f0f6fc" stroke-width="1.7" fill="none"/>`);
    case 'typescript':
      return g(`<rect x="1.5" y="1.5" width="21" height="21" rx="2" fill="#fff"/><path d="${brands.typescript.path}" fill="${color || '#3178C6'}"/>`);
    case 'mysql':
      return g(`<g fill="none" stroke="${color || '#c9d7e3'}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${tabler['brand-mysql']}</g>`);
    case 'nodedotjs':
      return g(`<path d="M12 1.6 21 6.8v10.4L12 22.4 3 17.2V6.8Z" fill="none" stroke="${color || '#6cc24a'}" stroke-width="1.6" stroke-linejoin="round"/><text x="12" y="15.6" font-family="${FONT}" font-size="9.6" font-weight="700" fill="${color || '#6cc24a'}" text-anchor="middle">JS</text>`);
    default: {
      const b = brands[slug];
      if (!b) throw new Error(`Logo desconhecido: "${slug}". Slugs disponíveis em scripts/lib/icons.mjs (brands).`);
      const defaults = { react: '#61DAFB', tailwindcss: '#38BDF8' };
      let fill = color || defaults[slug] || b.hex;
      if (!color && luminance(fill) < 0.06) fill = '#f0f6fc';
      return g(`<path d="${b.path}" fill="${fill}"/>`);
    }
  }
}

/** LinkedIn bug drawn by hand (the mark is not in Simple Icons). */
export function linkedinLogo(x, y, s) {
  const k = r2(s / 24 * 1000) / 1000;
  return `<g transform="translate(${r2(x)} ${r2(y)}) scale(${k})"><rect width="24" height="24" rx="3.2" fill="#0A66C2"/><circle cx="6.9" cy="6.8" r="1.85" fill="#fff"/><rect x="5.3" y="9.6" width="3.2" height="9.6" rx=".3" fill="#fff"/><path d="M10.6 9.6h3.05v1.4c.48-.86 1.62-1.66 3.3-1.66 3.18 0 3.75 2.06 3.75 4.75v5.1h-3.2v-4.5c0-1.1-.02-2.5-1.52-2.5-1.53 0-1.76 1.18-1.76 2.42v4.58h-3.2Z" fill="#fff"/></g>`;
}
