import { Link } from '@tanstack/react-router';
import type { RecordRef } from '../api/client';
import { useVersion } from '../layout/useVersion';

/** Link de qualquer registro: cada tipo vai para a sua página; o resto para a página genérica. */
export function RecordLink({ record }: { record: RecordRef }) {
  const { params } = useVersion();
  const label = record.name || `#${record.id}`;
  const id = String(record.id);
  switch (record.kind) {
    case 'item':
      return <Link to="/{-$lang}/$version/itens/$id" params={{ ...params, id }}>{label}</Link>;
    case 'monster':
      return <Link to="/{-$lang}/$version/monstros/$id" params={{ ...params, id }}>{label}</Link>;
    case 'npc':
      return <Link to="/{-$lang}/$version/npcs/$id" params={{ ...params, id }}>{label}</Link>;
    case 'recipe':
      return <Link to="/{-$lang}/$version/receitas/$id" params={{ ...params, id }}>{label}</Link>;
    case 'resource':
      return <Link to="/{-$lang}/$version/recursos/$id" params={{ ...params, id }}>{label}</Link>;
    default:
      return (
        <Link to="/{-$lang}/$version/registros/$list/$id" params={{ ...params, list: String(record.list), id }}>
          {label}
        </Link>
      );
  }
}
