/**
 * round() do PHP: meio para longe do zero, com o pré-arredondamento a 15 dígitos significativos
 * (29.104999999999997 → 29.105 → 29.11).
 */
export function phpRound(v: number, digits: number): number {
  const f = 10 ** digits;
  const t = Number((Math.abs(v) * f).toPrecision(15));
  return (Math.sign(v) * Math.round(t)) / f;
}

/** Float como a tabela de campos do PHP: até 6 casas, sem zeros à direita, ponto decimal. */
export function floatText(v: number): string {
  return phpRound(v, 6).toFixed(6).replace(/\.?0+$/, '');
}
