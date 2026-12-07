import { Link } from '@tanstack/react-router';
import { Trans } from '@lingui/react/macro';
import type { ItemRef } from '../api/client';
import { itemNameColor } from '../game/itemColors';
import { useVersion } from '../layout/useVersion';
import { ItemIcon } from './ItemIcon';

/** Link de Item no "chip" escuro do jogo (as cores dos nomes foram feitas para fundo escuro). */
export function ItemLink({ item, id, amount = 0 }: { item: ItemRef | null; id?: number; amount?: number }) {
  const { params, ds } = useVersion();
  if (!item) return <span className="muted">#{id}</span>;
  return (
    <span className="item-link">
      <Link to="/{-$lang}/$version/itens/$id" params={{ ...params, id: String(item.id) }} className="item-name-tip">
        <ItemIcon dataset={ds} icon={item.icon} alt="" />
        <span style={{ color: itemNameColor(item.color) }}>{item.name || <Trans>(sem nome)</Trans>}</span>
      </Link>
      {amount > 1 && <span className="tag tag-neutral">×{amount}</span>}
    </span>
  );
}
