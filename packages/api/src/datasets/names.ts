/** Idioma dos Data sets sem sufixo: o idioma nativo do site. */
export const NATIVE_LANG = 'pt-BR';

const PREFIX = 'pwdb_';
const LANG_SUFFIX = /_([a-z]{2})$/;

/**
 * Lê a chave, a Versão e o idioma do nome de um banco do importador: `pwdb_<versão>` é o idioma nativo e
 * `pwdb_<versão>_<idioma>` os outros (`pwdb_pw155_en`). Nomes fora do padrão devolvem null.
 */
export function parseDatabaseName(db: string): { key: string; version: string; lang: string } | null {
  if (!db.startsWith(PREFIX)) return null;
  const key = db.slice(PREFIX.length);
  if (key === '') return null;
  const suffix = LANG_SUFFIX.exec(key);
  if (suffix && suffix.index > 0) return { key, version: key.slice(0, suffix.index), lang: suffix[1] };
  return { key, version: key, lang: NATIVE_LANG };
}
