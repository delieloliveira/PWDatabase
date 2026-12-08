/**
 * Texto do jogo (descrições, diálogos, nomes de quest), exatamente como o pwtext() do site PHP:
 * - as sequências literais `\r\n`, `\r` e `\n` (barra invertida + letra) viram quebra de linha, nessa ordem
 *   (str_replace do PHP); quebras reais também (nl2br: `\r\n` e `\n\r` contam como uma);
 * - `^RRGGBB` troca a cor do que vem depois, até o próximo código;
 * - todo o resto é texto, inclusive barras soltas (`\^`, `\\`, `\"`), tags `<Font>` antigas e um `^` que não é
 *   seguido de seis dígitos hexadecimais. (Decisão do dono, 2026-12-08: igual ao PHP, mesmo nos defeitos.)
 */

export interface GameTextSegment {
  text: string;
  /** Cor CSS (`#rrggbb`); null é a cor padrão. */
  color: string | null;
}

/** Uma linha por posição; linha vazia (duas quebras seguidas) é uma lista vazia. */
export type GameTextLine = GameTextSegment[];

const COLOR_SPLIT = /(\^[0-9a-fA-F]{6})/;
const COLOR_CODE = /^\^([0-9a-fA-F]{6})$/;
/** Quebras reais, como o nl2br do PHP. */
const NEWLINE = /\r\n|\n\r|\n|\r/;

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
  // str_replace(['\r\n', '\r', '\n'], "\n", $s) do PHP, com as sequências literais de barra + letra
  const text = raw.split('\\r\\n').join('\n').split('\\r').join('\n').split('\\n').join('\n');
  const lines: GameTextLine[] = [[]];
  let color: string | null = null;
  for (const part of text.split(COLOR_SPLIT)) {
    const code = COLOR_CODE.exec(part);
    if (code) {
      color = `#${opts.readable ? readableColor(code[1]!) : code[1]!.toLowerCase()}`;
      continue;
    }
    part.split(NEWLINE).forEach((piece, i) => {
      if (i > 0) lines.push([]);
      if (piece) lines[lines.length - 1]!.push({ text: piece, color });
    });
  }
  return lines;
}
