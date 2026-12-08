/** Ícone de um Item: um PNG por ícone em /icons/<Data set>/<n>.png; -1 é "sem ícone". */
export function ItemIcon({ dataset, icon, alt }: { dataset: string; icon: number; alt: string }) {
  // sem texto alternativo o ícone é decorativo (o nome está ao lado)
  if (icon < 0) return alt ? <span className="item-icon item-icon-empty" role="img" aria-label={alt} /> : <span className="item-icon item-icon-empty" aria-hidden="true" />;
  return <img className="item-icon" src={`/icons/${dataset}/${icon}.png`} alt={alt} loading="lazy" width={32} height={32} />;
}
