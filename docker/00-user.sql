-- Usuário só de leitura usado pelo site (igual ao pwdb_ro do install.sh).
CREATE USER IF NOT EXISTS 'pwdb_ro'@'%' IDENTIFIED BY 'pwdb_ro_local';
GRANT SELECT ON `pwdb\_%`.* TO 'pwdb_ro'@'%';
