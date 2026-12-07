import { i18n } from '@lingui/core';
import { activateLocale, localeFromParam } from '../src/i18n/locales';
import { groupLabel } from '../src/i18n/domain';
import { formatInteger } from '../src/ui/format';

test('localeFromParam', () => {
  expect(localeFromParam(undefined)).toBe('pt-BR');
  expect(localeFromParam('en')).toBeNull(); // ainda não disponível
  expect(localeFromParam('pt-BR')).toBeNull(); // pt-BR não usa prefixo
});

test('activateLocale ajusta o <html lang>', async () => {
  document.documentElement.lang = '';
  await activateLocale('pt-BR');
  expect(document.documentElement.lang).toBe('pt-BR');
  expect(i18n.locale).toBe('pt-BR');
});

test('Grupo conhecido sai em pt-BR; desconhecido usa o rótulo do banco', async () => {
  await activateLocale('pt-BR');
  expect(groupLabel(i18n, 'weapons', 'Weapons')).toBe('Armas');
  expect(groupLabel(i18n, 'quest', 'Quest Items')).toBe('Itens de Quest');
  expect(groupLabel(i18n, 'novo', 'New Group')).toBe('New Group');
});

test('formatInteger usa o separador do idioma', () => expect(formatInteger(12345, 'pt-BR')).toBe('12.345'));
