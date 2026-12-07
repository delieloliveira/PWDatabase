# Bancos `pwdb_*` do importador como contrato de dados

A API lê os bancos MariaDB `pwdb_*` gerados pelo PW Database Builder (um por Data set), sem mudar o importador nem o esquema. O pw-api lê o catálogo direto do `elements.data` (ADR 0003 de lá), mas este site depende de dados que só o importador produz (referências cruzadas, Quests, Spawns, textos de Addon) e precisa servir várias Versões e idiomas ao mesmo tempo. Unificar os dois catálogos é um projeto separado.
