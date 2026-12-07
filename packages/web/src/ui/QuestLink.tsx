import { Link } from '@tanstack/react-router';
import type { QuestRef } from '../api/client';
import { useVersion } from '../layout/useVersion';

/** Link de Quest pelo nome sem códigos de cor (alguns ficariam ilegíveis). */
export function QuestLink({ quest, id }: { quest: QuestRef | null; id: number }) {
  const { params } = useVersion();
  return (
    <Link to="/{-$lang}/$version/quests/$id" params={{ ...params, id: String(id) }}>
      {quest?.name || `#${id}`}
    </Link>
  );
}
