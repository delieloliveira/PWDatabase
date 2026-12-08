import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { formatChance, levelRange, respawn } from '../src/game/format';
import { parseGameText, readableColor } from '../src/game/gameText';

// Gerado pelo PHP (packages/api/tests/golden/generate.sh helpers) e copiado para cá: o web não lê arquivos da API
const golden = JSON.parse(readFileSync(join(__dirname, 'golden', 'helpers.json'), 'utf8'));

describe('formatChance igual ao pct() do PHP', () => {
  test.each(golden.pct as [number, string][])('pct(%s) = %s (en-US)', (p, want) => expect(formatChance(p, 'en-US')).toBe(want));
  test('pt-BR troca só os separadores', () => {
    expect(formatChance(0.95566505, 'pt-BR')).toBe('95,57%');
    expect(formatChance(12.3456, 'pt-BR')).toBe('1.234,56%');
    expect(formatChance(0.0001234, 'pt-BR')).toBe('0,0123%');
  });
});

test.each(golden.levels as [number, number, string][])('levelRange(%s, %s) = "%s"', (a, b, want) => expect(levelRange(a, b)).toBe(want));

test.each(golden.respawn as [number, string][])('respawn(%s) = "%s"', (s, want) => {
  const r = respawn(s);
  expect(r === null ? '' : `${r.value} ${r.unit}`).toBe(want);
});

test.each(golden.readable as [string, string][])('readableColor(%s) = %s', (hex, want) => expect(readableColor(hex)).toBe(want));

/** O HTML do pwtext() do PHP no mesmo formato do helper `html` abaixo: `<#cor>texto`, linhas com `|`. */
function phpTokens(html: string): string {
  let color: string | null = null;
  let out = '';
  for (const m of html.matchAll(/<span style="color:#([0-9a-f]{6})">|<\/span>|<br>\r?\n|([^<]+)/g)) {
    if (m[1]) color = `#${m[1]}`;
    else if (m[0] === '</span>') color = null;
    else if (m[0].startsWith('<br>')) out += '|';
    else out += (color ? `<${color}>` : '') + m[2].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  }
  return out;
}

/**
 * Onde o web segue o parser do pw-api (spec §4) e não o PHP: `\^` e `\\` são escapes (o PHP deixa a barra e
 * aplica a cor / quebra a linha) e as tags `<Font>` antigas somem (o PHP as mostra escapadas).
 */
const PW_API_ESCAPES: Record<string, string> = {
  'a\\^00ffffb': 'a^00ffffb',
  'a\\\\rb': 'a\\rb',
  '<Font color=1>x</Font>': 'x',
};

describe('parseGameText igual ao pwtext() do PHP (golden), fora os escapes do pw-api', () => {
  const html = (t: string) =>
    parseGameText(t, { readable: true })
      .map((line) => line.map((s) => (s.color ? `<${s.color}>${s.text}` : s.text)).join(''))
      .join('|');
  test.each(golden.pwtext as [string, string][])('%j', (input, phpHtml) => {
    if (input in PW_API_ESCAPES) expect(html(input)).toBe(PW_API_ESCAPES[input]);
    else expect(html(input)).toBe(phpTokens(phpHtml));
  });
});

describe('parseGameText', () => {
  const html = (t: string) =>
    parseGameText(t, { readable: true })
      .map((line) => line.map((s) => (s.color ? `<${s.color}>${s.text}` : s.text)).join(''))
      .join('|');
  test('quebras de linha como o PHP: \\r, \\n, \\r\\n (uma só) e a quebra real', () => {
    expect(html('a\\rb')).toBe('a|b');
    expect(html('a\\r\\nb')).toBe('a|b');
    expect(html('a\\nb')).toBe('a|b');
    expect(html('a\nb')).toBe('a|b');
  });
  test('cores com clareamento das escuras', () => {
    expect(html('^ff0000red^00ff00green')).toBe('<#ff7373>red<#00ff00>green');
    expect(html('^0000ffdark')).toBe('<#7373ff>dark');
  });
  test('sem readable, a cor original', () => expect(parseGameText('^0000ffx')[0][0].color).toBe('#0000ff'));
  test('^ sem 6 dígitos hexadecimais é texto', () => expect(html('x^zzzzzzy')).toBe('x^zzzzzzy'));
  test('escapes do pw-api continuam: \\\\, \\^ e \\"', () => expect(html('a\\\\b\\^c\\"d')).toBe('a\\b^c"d'));
});
