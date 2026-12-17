# Service Providers

![Version](https://img.shields.io/badge/Version-2026.12.3-41BDF5?style=flat-square)
![Home Assistant](https://img.shields.io/badge/Home%20Assistant-2026.8%2B-41BDF5?logo=homeassistant)
![Marketplace](https://img.shields.io/badge/Marketplace-Custom%20Repository-18BC9C?style=flat-square)
[![Quality Gate](https://sonar.alves-dev.com/api/project_badges/measure?project=ha-service-providers&metric=alert_status)](https://sonar.alves-dev.com/dashboard?id=ha-service-providers)
[![Coverage](https://sonar.alves-dev.com/api/project_badges/measure?project=ha-service-providers&metric=coverage)](https://sonar.alves-dev.com/dashboard?id=ha-service-providers)

Integração local para cadastrar prestadores de serviço, categorias, avaliações e histórico de serviços no Home Assistant. O painel administrativo permite gerenciar os dados; um card de consulta permite filtrar prestadores por categoria. Os dados permanecem na instância local.

## Marketplace availability

A integração está disponível como Marketplace custom repository. A integração deve ser adicionada ao Marketplace como **repositório personalizado** de integração; não faz parte do catálogo padrão.

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=alves-dev&repository=ha-service-providers&category=integration)

<!-- ha-marketplace:exclude-start -->
Adicione `https://github.com/alves-dev/ha-service-providers` como repositório personalizado de integração e instale-o. Alternativamente, copie `custom_components/service_providers` para `config/custom_components/`.
<!-- ha-marketplace:exclude-end -->

## Configuração e uso

Após instalar e reiniciar o Home Assistant, acesse **Configurações → Dispositivos e serviços → Adicionar integração**, procure **Service Providers** e confirme. Administradores podem abrir **Service Providers** na barra lateral e cadastrar categorias antes dos prestadores. Ao criar ou editar categorias, escolha um ícone Material Design no formato `mdi:nome-do-icone`. Serviços e avaliações são opcionais. A exclusão de uma categoria em uso é bloqueada.

Para usar o card, registre `/service_providers/service-providers-card.js?v=20261217-2` como recurso de dashboard JavaScript em modo módulo e adicione um card manual:

```yaml
type: custom:service-providers-card
```

Se o card já estava instalado, edite o recurso existente em **Configurações → Dashboards → menu → Recursos** para usar a URL acima e atualize a página.

O seletor de categoria filtra a lista; o card é somente leitura e mostra a média das avaliações. O botão WhatsApp abre uma conversa em outra aba para números brasileiros com DDD ou números internacionais com código do país (prefixo `+`). Informe o DDD ou o código do país no cadastro para habilitar o botão. Alterações são armazenadas no armazenamento interno do Home Assistant.

## Documentação técnica

Consulte o [guia de desenvolvimento](docs/development.md), a [compatibilidade](docs/compatibility.md) e o [documento de projeto](docs/service-providers-sdd.md).
