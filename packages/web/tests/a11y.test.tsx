import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { screen } from '@testing-library/react';
import axe from 'axe-core';
import { renderAt } from './renderAt';

const css = (f: string) => readFileSync(join(__dirname, '..', 'src', 'styles', f), 'utf8');

/** Os tokens do tema Cubo do Destino como o navegador os resolve (cubo.css sobrescreve o organic.css). */
function tokens(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const file of ['organic.css', 'cubo.css']) {
    const root = /:root\s*\{([^}]*)\}/.exec(css(file))![1];
    for (const m of root.matchAll(/(--[\w-]+):\s*(#[0-9a-fA-F]{6})/g)) out[m[1]] = m[2];
  }
  return out;
}

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('contraste AA (4,5:1) dos pares de cor do tema', () => {
  const t = tokens();
  const btnText = /\.btn-primary\s*\{[^}]*color:\s*(#[0-9a-fA-F]{6}|var\((--[\w-]+)\))/.exec(css('cubo.css'))!;
  const pairs: [string, string, string][] = [
    ['texto sobre o fundo', t['--color-text'], t['--color-bg']],
    ['texto sobre a superfície', t['--color-text'], t['--color-surface']],
    ['texto secundário sobre o fundo', t['--color-neutral-700'], t['--color-bg']],
    ['texto secundário sobre a superfície', t['--color-neutral-700'], t['--color-surface']],
    ['link sobre o fundo', t['--color-accent-700'], t['--color-bg']],
    ['link sobre a superfície', t['--color-accent-700'], t['--color-surface']],
    ...(['', ':hover', ':active'] as const).map((state): [string, string, string] => {
      const bg = new RegExp(String.raw`:root \.btn-primary${state}\s*\{[^}]*background:\s*var\((--[\w-]+)\)`).exec(css('cubo.css'))!;
      return [`texto do botão principal${state}`, btnText[1].startsWith('#') ? btnText[1] : t[btnText[2]], t[bg[1]]];
    }),
    ['tag de acento', t['--color-accent-800'], t['--color-accent-100']],
    ['tag neutra', t['--color-neutral-800'], t['--color-neutral-100']],
  ];
  test.each(pairs)('%s', (_name, fg, bg) => expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5));
});

/** Cor de uma regra que mistura o texto com transparente (`color-mix(in srgb, var(--color-text) N%, transparent)`), já sobre o fundo. */
function mixed(selector: string, bg: string): string {
  const all = (css('organic.css') + css('app.css') + css('pwdb.css') + css('cubo.css')).replace(/\/\*[\s\S]*?\*\//g, '');
  // regras simples "seletores { corpo }" (as de @media entram também; a última que define color vale)
  const rules = all
    .split('}')
    .map((chunk) => chunk.split('{'))
    .filter((r) => r.length === 2 && r[0].split(',').some((x) => x.trim() === selector));
  const color = /(?:^|[^-])color:\s*([^;]+);/.exec(rules.filter((r) => /(^|[^-])color:/.test(r[1])).at(-1)![1])![1].trim();
  const t = tokens();
  const v = /^var\((--[\w-]+)\)$/.exec(color);
  if (v) return t[v[1]];
  const m = /color-mix\(in srgb, var\((--[\w-]+)\) (\d+)%, transparent\)/.exec(color)!;
  const [fg, p] = [t[m[1]], Number(m[2]) / 100];
  const ch = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  return '#' + [1, 3, 5].map((i) => Math.round(ch(fg, i) * p + ch(bg, i) * (1 - p)).toString(16).padStart(2, '0')).join('');
}

test.each(['.card-meta'])('texto apagado derivado (%s) sobre a superfície ≥ 4,5:1', (selector) => {
  const t = tokens();
  expect(contrast(mixed(selector, t['--color-surface']), t['--color-surface'])).toBeGreaterThanOrEqual(4.5);
});

test('foco visível: regra global de :focus-visible', () => {
  expect(css('organic.css')).toMatch(/:focus-visible\s*\{\s*outline:/);
});

/** axe nas telas principais (o contraste fica de fora: o jsdom não calcula cores; está no teste acima). */
test.each([
  ['/pw155', 'PW 1.5.5'],
  ['/pw155/itens?g=weapons', 'Armas'],
  ['/pw155/itens/12', '☆Lâmina de Ferro Revestido'],
  ['/pw155/monstros/986', 'Espadachim Minotauro'],
  ['/pw155/quests/1467', 'Despacho'],
  ['/pw155/mapas/a44', 'a44'],
])('axe sem violações em %s', async (path, heading) => {
  renderAt(path);
  await screen.findByRole('heading', { level: 1, name: heading });
  const result = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 140)).join(' ¦ ')}`)).toEqual([]);
});
