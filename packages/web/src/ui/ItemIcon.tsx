/** Ícone de um Item: um PNG por ícone em /icons/<Data set>/<n>.png; -1 é "sem ícone". */
export function ItemIcon({ dataset, icon, alt }: { dataset: string; icon: number; alt: string }) {
  if (icon < 0) return <span className="item-icon item-icon-empty" role="img" aria-label={alt} />;
  return <img className="item-icon" src={`/icons/${dataset}/${icon}.png`} alt={alt} loading="lazy" width={32} height={32} />;
}
