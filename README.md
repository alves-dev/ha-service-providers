<p align="center">
  <img src="custom_components/service_providers/brand/logo.png" alt="Service Providers" width="420">
</p>

<h1 align="center">Service Providers</h1>

<p align="center">Cadastre prestadores de serviço, organize categorias e acompanhe avaliações e serviços diretamente no Home Assistant.</p>

<p align="center">
  <img src="https://img.shields.io/badge/versão-2026.12.3-41BDF5?style=flat-square" alt="Versão 2026.12.3">
  <img src="https://img.shields.io/badge/Home%20Assistant-2026.8%2B-41BDF5?logo=homeassistant" alt="Home Assistant 2026.8 ou superior">
  <img src="https://img.shields.io/badge/dados-100%25%20locais-18BC9C?style=flat-square" alt="Dados locais">
  <a href="https://github.com/alves-dev/ha-service-providers/actions/workflows/tests.yml"><img src="https://github.com/alves-dev/ha-service-providers/actions/workflows/tests.yml/badge.svg" alt="Testes"></a>
</p>

Integração local para cadastrar prestadores de serviço, categorias, avaliações e histórico de serviços no Home Assistant.

## O que você pode fazer

- Cadastrar e editar prestadores pela interface do Home Assistant, sem configuração YAML.
- Organizar contatos por categorias com ícones Material Design (`mdi:`).
- Registrar avaliações de preço, prazo e qualidade, com média final exibida no painel e no card.
- Manter o histórico de serviços, datas e valores cobrados.
- Abrir uma conversa no WhatsApp quando o telefone estiver completo e válido.
- Usar o card Lovelace com filtro por categoria e cores herdadas do tema atual.

Todos os dados ficam no armazenamento interno da sua própria instância.

## Instalação

### HACS (recomendado)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=alves-dev&repository=ha-service-providers&category=integration)

1. Abra o **HACS** e acesse **Integrações**.
2. Procure por **Service Providers**. Se não aparecer, adicione `alves-dev/ha-service-providers` como repositório personalizado de integração.
3. Instale a integração e reinicie o Home Assistant.
4. Acesse **Configurações → Dispositivos e serviços → Adicionar integração** e selecione **Service Providers**.

<details>
<summary>Instalação manual</summary>

Copie `custom_components/service_providers` para `config/custom_components/`, reinicie o Home Assistant e adicione a integração pela tela de configurações.
</details>

## Configuração e uso

Depois de adicionar a integração, abra **Service Providers** na barra lateral. O painel permite criar categorias e cadastrar prestadores, além de editar ou excluir os registros.

Ao criar ou editar uma categoria, informe um ícone no formato `mdi:nome-do-icone` ou escolha uma das sugestões. Categorias antigas sem ícone continuam funcionando e recebem automaticamente `mdi:tag-outline`. Avaliações e serviços são opcionais; categorias em uso não podem ser excluídas.

Para usar o card, registre `/service_providers/service-providers-card.js?v=20261217-2` como recurso de dashboard JavaScript em modo módulo e adicione um card manual:

```yaml
type: custom:service-providers-card
```

Se o card já estava instalado, edite o recurso existente em **Configurações → Dashboards → menu → Recursos** para usar a URL acima e atualize a página.

O card usa as variáveis do tema ativo do Home Assistant, permite filtrar por categoria, mostra a média das avaliações e exibe um botão WhatsApp quando o número contém DDD ou código internacional válido.

## Privacidade

Esta integração não depende de serviços externos para armazenar dados. Prestadores, categorias, avaliações e histórico permanecem na instância local; o link do WhatsApp só é criado no navegador quando o telefone pode ser convertido com segurança em um número válido.

## Documentação técnica

Consulte o [guia de desenvolvimento](docs/development.md), o [guia para o ambiente local](docs/local-home-assistant.md), a [compatibilidade](docs/compatibility.md) e o [documento de projeto](docs/service-providers-sdd.md).

Relatos de problemas e sugestões podem ser enviados pelo [rastreador de issues](https://github.com/alves-dev/ha-service-providers/issues).
