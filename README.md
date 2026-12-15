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

## Instalação manual para desenvolvimento

1. Copie `custom_components/service_providers` para o diretório `config/custom_components/` da instância do Home Assistant.
2. Adicione `service_providers:` ao `configuration.yaml` e reinicie o Home Assistant.

A integração registra automaticamente o painel administrativo `Service Providers` na barra lateral, restrito a administradores, e publica os arquivos JavaScript em `/service_providers/`.

Para o card Lovelace, registre o recurso `/service_providers/service-providers-card.js` em modo módulo e adicione o card com o tipo `custom:service-providers-card`.

A integração não envia dados para serviços externos. Os dados ficam no armazenamento interno do Home Assistant.

## WebSocket API

A mensagem `service_providers/list` pode ser chamada por qualquer usuário autenticado. Operações de criação, edição e exclusão exigem usuário administrador e usam os tipos:

- `service_providers/category/add`, `category/update`, `category/delete`;
- `service_providers/provider/add`, `provider/update`, `provider/delete`;
- `service_providers/service/add`, `service/update`, `service/delete`;
- `service_providers/rating/set`.
