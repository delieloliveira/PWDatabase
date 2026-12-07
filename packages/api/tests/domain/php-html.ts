// Utilitários só de teste: leem o HTML gerado pelo PHP de volta para estrutura, e reproduzem a formatação
// do PHP (pct, number_format) para comparar números.

export function decode(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/** round() do PHP (meio para longe do zero, com o "pré-arredondamento" que evita 1.005 → 1.00). */
export function phpRound(v: number, digits: number): number {
  const f = 10 ** digits;
  const t = Number((Math.abs(v) * f).toPrecision(15));
  return (Math.sign(v) * Math.round(t)) / f;
}

export function numberFormat(v: number, digits = 0): string {
  const fixed = phpRound(v, digits).toFixed(digits);
  const [int, frac] = fixed.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return frac ? `${grouped}.${frac}` : grouped;
}

const trimZeros = (s: string) => s.replace(/\.?0+$/, '');

/** pct() do PHP. */
export function phpPct(p: number): string {
  const v = p * 100;
  return (v >= 1 ? trimZeros(numberFormat(v, 2)) : trimZeros(numberFormat(v, 4))) + '%';
}

export type HtmlRow = { type?: string; id?: number; text?: string; num?: string; ids?: number[] };
export type HtmlBlock = { heading?: string; rows: HtmlRow[] };

/** Cada <table> do HTML, com o <h3> logo antes dela (se houver), e as linhas. */
export function tables(html: string): HtmlBlock[] {
  const blocks: HtmlBlock[] = [];
  const re = /(?:<h3>(.*?)<\/h3>)?<table[^>]*>(.*?)<\/table>/g;
  for (const m of html.matchAll(re)) {
    const rows: HtmlRow[] = [];
    for (const tr of m[2].matchAll(/<tr>(.*?)<\/tr>/g)) {
      const cells = tr[1];
      const row: HtmlRow = {};
      const type = /<td class="type">(.*?)<\/td>/.exec(cells);
      if (type) row.type = decode(type[1].replace(/<[^>]+>/g, ''));
      const ids = [...cells.matchAll(/[?&](?:amp;)?id=(\d+)"/g)].map((x) => Number(x[1]));
      if (ids.length === 1) row.id = ids[0];
      if (ids.length > 1) row.ids = ids;
      const text = /<a [^>]*>([^<]*)<\/a>/.exec(cells);
      if (text) row.text = decode(text[1]);
      const n = /<td class="num">(.*?)<\/td>/.exec(cells);
      if (n) row.num = decode(n[1].replace(/<[^>]+>/g, ''));
      rows.push(row);
    }
    blocks.push({ heading: m[1] !== undefined ? decode(m[1].replace(/<[^>]+>/g, '')).trim() : undefined, rows });
  }
  return blocks;
}
