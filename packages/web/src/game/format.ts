// Formatação de valores do jogo, porte dos helpers de site/inc/app.php e spawns.php. Os números saem no
// idioma ativo; as regras de casas decimais são as do PHP.

/**
 * round() do PHP: meio para longe do zero, com o pré-arredondamento a 15 dígitos significativos que o PHP faz
 * (29.104999999999997 → 29.105 → 29.11). Sem ele, probabilidades reais como 0,29105 sairiam diferentes.
 */
function phpRound(v: number, digits: number): number {
  const f = 10 ** digits;
  const t = Number((Math.abs(v) * f).toPrecision(15));
  return (Math.sign(v) * Math.round(t)) / f;
}

const formats = new Map<string, Intl.NumberFormat>();
function decimal(locale: string, digits: number): Intl.NumberFormat {
  const key = `${locale}|${digits}`;
  let f = formats.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, { minimumFractionDigits: 0, maximumFractionDigits: digits });
    formats.set(key, f);
  }
  return f;
}

/** Chance (0–1) em porcentagem: 2 casas a partir de 1%, 4 abaixo, sem zeros à direita (pct do PHP). */
export function formatChance(p: number, locale: string): string {
  const v = p * 100;
  const digits = v >= 1 ? 2 : 4;
  return decimal(locale, digits).format(phpRound(v, digits)) + '%';
}

/** Faixa de nível: "a–b", "a", "a+" (sem máximo) ou "" (sem nível), como levels() do PHP. */
export function levelRange(min: number, max: number): string {
  if (!min && !max) return '';
  if (max && max !== min) return `${min}–${max}`;
  return `${min}${max ? '' : '+'}`;
}

/** Tempo de respawn: segundos abaixo de 2 min, minutos abaixo de 2 h, depois horas com 1 casa. */
export function respawn(sec: number): { value: number; unit: 's' | 'min' | 'h' } | null {
  if (sec <= 0) return null;
  if (sec < 120) return { value: sec, unit: 's' };
  if (sec < 7200) return { value: phpRound(sec / 60, 0), unit: 'min' };
  return { value: phpRound(sec / 3600, 1), unit: 'h' };
}
