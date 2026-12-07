# Docker Compose como forma única de instalar

O site é instalado só com Docker Compose (`db` + `api` + `nginx`), em desenvolvimento e em produção, inclusive no CentOS. Antes eram três caminhos (Docker local, `install.sh` para Debian e `install-centos.sh` para RHEL, com Apache e PHP nativos). Um artefato só serve para desenvolvimento, testes de paridade e produção, e acaba com a manutenção de um script por distribuição.

## Considered Options

- **Instalação nativa por script** (Node com systemd, mais Apache ou nginx): sem dependência do Docker no servidor, mas com um script por distribuição. Voltar a ela só se o servidor de produção não puder rodar Docker.
