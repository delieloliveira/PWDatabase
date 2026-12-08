/** Ícone de um Item: um PNG por ícone em /icons/<Data set>/<n>.png; -1 é "sem ícone". */
export function ItemIcon({ dataset, icon, alt, size = 32 }: { dataset: string; icon: number; alt: string; size?: number }) {
  // sem texto alternativo o ícone é decorativo (o nome está ao lado)
  const box = size === 32 ? undefined : { width: size, height: size };
  if (icon < 0)
    return alt ? (
      <span className="item-icon item-icon-empty" role="img" aria-label={alt} style={box} />
    ) : (
      <span className="item-icon item-icon-empty" aria-hidden="true" style={box} />
    );
  // tamanhos múltiplos de 32 (64 = 2×) mantêm os pixels do ícone iguais
  return <img className="item-icon" src={`/icons/${dataset}/${icon}.png`} alt={alt} loading="lazy" width={size} height={size} />;
}
