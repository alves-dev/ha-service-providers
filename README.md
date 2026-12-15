# Service Providers

Integração customizada para Home Assistant para cadastro e consulta de prestadores de serviço.

O escopo funcional e as decisões da V1 estão definidos no [Software Design Document](docs/service-providers-sdd.md).

## Status da implementação

A branch `develop` contém uma primeira implementação funcional:

- modelo e validações de categorias, prestadores, avaliações e serviços;
- persistência versionada usando `homeassistant.helpers.storage.Store`;
- operações CRUD protegidas por usuário administrador via WebSocket API;
- painel administrativo visual restrito a administradores;
- consulta somente leitura via WebSocket API;
- card Lovelace responsivo para listar e filtrar prestadores;
- atualização do card quando os dados mudam;
- testes automatizados das regras de domínio e persistência.

## Estrutura

```text
custom_components/service_providers/  # integração backend
www/service-providers-admin.js        # painel administrativo
www/service-providers-card.js         # card Lovelace
tests/                                # testes das regras de domínio
docs/service-providers-sdd.md         # especificação funcional
```

## Decisões técnicas

- A integração é carregada via `service_providers:` no `configuration.yaml`.
- Os dados são persistidos no `Store` do Home Assistant com schema versionado.
- A exclusão de categoria em uso é bloqueada para preservar a integridade referencial.
- A lista padrão do painel e do card é ordenada por nome crescente.
- O painel é registrado automaticamente na barra lateral e exige usuário administrador.
- O card continua sendo um recurso Lovelace separado e somente leitura.
- A integração não envia dados para serviços externos.

## Instalação manual para desenvolvimento

1. Copie `custom_components/service_providers` para o diretório `config/custom_components/` da instância do Home Assistant.
2. Adicione `service_providers:` ao `configuration.yaml` e reinicie o Home Assistant.
3. O painel administrativo `Service Providers` será registrado automaticamente na barra lateral para administradores.
4. Registre `/service_providers/service-providers-card.js` como recurso Lovelace JavaScript em modo módulo.
5. Adicione o card com o tipo `custom:service-providers-card`.

A integração publica os arquivos frontend em `/service_providers/` e mantém os dados no armazenamento interno do Home Assistant.

## WebSocket API

A mensagem `service_providers/list` pode ser chamada por qualquer usuário autenticado. Operações de criação, edição e exclusão exigem usuário administrador e usam os tipos:

- `service_providers/category/add`, `category/update`, `category/delete`;
- `service_providers/provider/add`, `provider/update`, `provider/delete`;
- `service_providers/service/add`, `service/update`, `service/delete`;
- `service_providers/rating/set`.

## Verificação local

```bash
python3 -m pytest -q
python3 -m ruff check .
python3 -m ruff format --check .
python3 -m compileall -q custom_components tests
node --check www/service-providers-card.js
node --check www/service-providers-admin.js
```
