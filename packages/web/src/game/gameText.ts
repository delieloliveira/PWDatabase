/**
 * Texto do jogo (descrições, diálogos, nomes de quest), copiado do pw-api e acertado com o pwtext() do PHP:
 * - `^RRGGBB` troca a cor do que vem depois, até o próximo código;
 * - a barra invertida seguida de "r" ou "n" quebra a linha (`\r\n` conta como uma quebra só), e a quebra de
 *   linha de verdade também;
 * - `\\`, `\^` e `\"` são a barra, o acento circunflexo e as aspas de verdade;
 * - tags `<Font ...>` e `</Font>` que sobraram de uma versão antiga do arquivo somem.
 * Qualquer outra coisa, inclusive um `^` que não é seguido de seis dígitos hexadecimais, é texto.
 */

export interface GameTextSegment {
  text: string;
  /** Cor CSS (`#rrggbb`); null é a cor padrão. */
  color: string | null;
}

/** Uma linha por posição; linha vazia (duas quebras seguidas) é uma lista vazia. */
export type GameTextLine = GameTextSegment[];

const COLOR_CODE = /^\^([0-9a-fA-F]{6})/;
const FONT_TAG = /<\/?Font[^>]*>/gi;

/**
 * As cores do jogo foram escolhidas para o fundo do cliente; as muito escuras (luminância < 0,35) são
 * clareadas 45% em direção ao branco para continuarem legíveis (readable_color do PHP). Devolve `rrggbb`.
 */
export function readableColor(hex: string): string {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lum >= 0.35) return hex.toLowerCase();
  const mix = (c: number) => Math.round(c + (255 - c) * 0.45);
  return [r, g, b].map((c) => mix(c).toString(16).padStart(2, '0')).join('');
}

export function parseGameText(raw: string, opts: { readable?: boolean } = {}): GameTextLine[] {
  const text = raw.replace(FONT_TAG, '');
  const lines: GameTextLine[] = [[]];
  let color: string | null = null;
  let buffer = '';

  const flush = () => {
    if (buffer) lines[lines.length - 1]!.push({ text: buffer, color });
    buffer = '';
  };
  const newLine = () => {
    flush();
    lines.push([]);
  };

  for (let i = 0; i < text.length; ) {
    const char = text[i]!;
    if (char === '\n' || char === '\r') {
      // quebras reais, como o nl2br do PHP: \r\n conta como uma
      newLine();
      i += char === '\r' && text[i + 1] === '\n' ? 2 : 1;
      continue;
    }
    if (char === '\\' && i + 1 < text.length) {
      const next = text[i + 1]!;
      if (next === 'r' || next === 'n') {
        newLine();
        // \r\n é uma quebra só
        i += next === 'r' && text[i + 2] === '\\' && text[i + 3] === 'n' ? 4 : 2;
        continue;
      }
      if (next === '\\' || next === '^' || next === '"') buffer += next;
      else buffer += char + next;
      i += 2;
      continue;
    }
    if (char === '^') {
      const code = COLOR_CODE.exec(text.slice(i, i + 7));
      if (code) {
        flush();
        const hex = code[1]!;
        color = `#${opts.readable ? readableColor(hex) : hex.toLowerCase()}`;
        i += 7;
        continue;
      }
    }
    buffer += char;
    i += 1;
  }
  flush();
  return lines;
}
