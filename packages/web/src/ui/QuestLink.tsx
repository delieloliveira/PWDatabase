import { Link } from '@tanstack/react-router';
import { Trans } from '@lingui/react/macro';
import type { QuestRef } from '../api/client';
import { useVersion } from '../layout/useVersion';

/** Link de Quest pelo nome sem códigos de cor (alguns ficariam ilegíveis). */
export function QuestLink({ quest, id }: { quest: QuestRef | null; id: number }) {
  const { params } = useVersion();
  // referência a uma quest que não existe: texto apagado, sem link (como o PHP)
  if (!quest)
    return (
      <span className="muted">
        <Trans>quest #{id}</Trans>
      </span>
    );
  return (
    <Link to="/{-$lang}/$version/quests/$id" params={{ ...params, id: String(id) }}>
      {quest?.name || `#${id}`}
    </Link>
  );
}
