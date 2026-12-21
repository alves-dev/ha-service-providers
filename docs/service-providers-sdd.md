# Service Providers — Software Design Document (SDD)

## 1. Visão geral

**Service Providers** é uma integração customizada para Home Assistant para cadastrar prestadores de serviço, organizar prestadores por categorias, manter o histórico de serviços realizados e consultar esses dados em dashboards.

A solução terá duas interfaces:

1. **Painel administrativo**, disponível somente para usuários administradores, para cadastrar e editar categorias, prestadores, avaliações e serviços.
2. **Card Lovelace de consulta**, que pode ser adicionado a qualquer dashboard e permite visualizar os prestadores sem oferecer edição. O card permite mostrar todos os prestadores ou filtrar por uma categoria escolhida no próprio card.

O objetivo é centralizar informações pessoais de prestadores e torná-las fáceis de consultar por outros usuários da casa, sem conceder acesso administrativo.

## 2. Nome e identificação

- Nome visível: **Service Providers**
- Domínio técnico: `service_providers`
- Repositório sugerido: `ha-service-providers`
- Tipo: integração customizada para Home Assistant

## 3. Objetivos

- Manter um cadastro de prestadores de serviço.
- Associar cada prestador a uma ou mais categorias.
- Manter um número de telefone por prestador.
- Guardar zero ou vários serviços realizados por prestador.
- Permitir uma avaliação atual por prestador, editável e sem histórico de alterações.
- Exibir os dados em um card de consulta comum do Home Assistant.
- Permitir filtrar os prestadores por categoria no momento da consulta.
- Restringir operações de manutenção ao painel administrativo.

## 4. Fora do escopo da V1

- Abrir uma conversa do WhatsApp ou gerar links de WhatsApp.
- Vários telefones ou contatos por prestador.
- Avaliação individual por serviço.
- Histórico de alterações das avaliações.
- Avaliações públicas, compartilhamento externo ou sincronização com serviços de terceiros.
- Edição de dados pelo card Lovelace.
- Importação/exportação, salvo se a implementação existente do projeto exigir isso como convenção.
- Anexos ou documentos.

## 5. Modelo de dados

Os nomes abaixo são conceituais. A implementação pode adaptá-los às convenções do repositório, preservando os comportamentos e as relações descritos.

### 5.1 Prestador (`Provider`)

| Campo | Tipo | Obrigatório | Regras |
|---|---|---:|---|
| `id` | identificador estável | Sim | Gerado pela integração; não deve mudar em edições. |
| `name` | texto | Sim | Nome de exibição; remover espaços excedentes e rejeitar valor vazio. |
| `phone` | texto | Sim | Um único número de telefone. Preservar código de país/DDD e permitir formatação; validar que não esteja vazio. |
| `description` | texto | Não | Descrição geral do prestador, independente dos serviços realizados. |
| `category_ids` | lista de identificadores | Sim | Uma ou mais categorias existentes. |
| `rating` | objeto ou nulo | Não | Uma avaliação atual com as três notas descritas na seção 5.3. |
| `created_at` | data/hora interna | Sim | Gerada pelo sistema para ordenação e auditoria básica de criação. |
| `updated_at` | data/hora interna | Sim | Atualizada a cada alteração. Não representa histórico de versões. |

Um prestador pode estar relacionado a várias categorias. A categoria é uma classificação; ela não substitui nem determina os serviços registrados.

### 5.2 Categoria (`Category`)

| Campo | Tipo | Obrigatório | Regras |
|---|---|---:|---|
| `id` | identificador estável | Sim | Gerado pela integração. |
| `name` | texto | Sim | Nome único após normalização sem distinção entre maiúsculas/minúsculas. |
| `created_at` | data/hora interna | Sim | Gerada pelo sistema. |

As categorias são criadas e editadas no painel administrativo. A exclusão de uma categoria em uso deve ser impedida ou exigir que os vínculos sejam removidos primeiro; não deixar prestadores apontando para categorias inexistentes.

### 5.3 Avaliação (`Rating`)

A avaliação pertence ao prestador e não a um serviço. Cada prestador pode ter uma avaliação atual ou nenhuma.

| Campo | Tipo | Obrigatório quando há avaliação | Regras |
|---|---|---:|---|
| `price` | inteiro | Sim | Nota de 1 a 5; representa a percepção de justiça/custo-benefício do preço. |
| `timeliness` | inteiro | Sim | Nota de 1 a 5 para prazo/pontualidade. |
| `quality` | inteiro | Sim | Nota de 1 a 5 para qualidade do serviço. |

- A avaliação é opcional.
- Quando uma avaliação existir, os três critérios devem estar preenchidos.
- A avaliação pode ser editada ou removida pelo painel administrativo.
- Não manter histórico de valores anteriores.
- A média geral é a média aritmética simples das três notas, arredondada para uma casa decimal na apresentação.
- Sem avaliação, o card deve exibir “Sem avaliação” ou equivalente, e não uma média artificial.

### 5.4 Serviço realizado (`ServiceRecord`)

Cada prestador pode ter zero ou vários serviços realizados. Serviço não é avaliação e pode existir sem avaliação.

| Campo | Tipo | Obrigatório | Regras |
|---|---|---:|---|
| `id` | identificador estável | Sim | Gerado pela integração. |
| `provider_id` | identificador | Sim | Deve referenciar um prestador existente. |
| `description` | texto | Não | Descrição breve do serviço. |
| `service_date` | data | Não | Data em que o serviço ocorreu; registros antigos podem não ter data conhecida. |
| `amount` | decimal | Não | Valor pago, em moeda local (BRL); deve ser maior ou igual a zero quando informado. Zero é um valor válido. |
| `comment` | texto | Não | Observação livre sobre o serviço. |
| `created_at` | data/hora interna | Sim | Usada como critério alternativo de ordenação quando a data do serviço estiver ausente. |
| `updated_at` | data/hora interna | Sim | Atualizada a cada alteração. |

Descrição, data, valor e comentário são individualmente opcionais. Não exigir nenhum desses campos para salvar o registro.

### 5.5 Determinação do último serviço

- Usar como “último serviço” o registro com a data de serviço mais recente entre os registros que possuem data.
- Se houver serviços sem data, usar `created_at` para desempatar ou ordenar esses registros. Se todos os registros estiverem sem data, exibir o que foi cadastrado mais recentemente.
- Apresentar no card os campos disponíveis: descrição, data e valor. O comentário pode ser mostrado quando houver espaço ou em uma área de detalhes do card.
- Se não houver serviços, exibir “Nenhum serviço registrado”.

## 6. Requisitos funcionais

### 6.1 Painel administrativo

O painel deve permitir a administradores:

- Criar, listar, editar e excluir prestadores.
- Criar, listar, editar e excluir categorias, respeitando vínculos existentes.
- Associar um prestador a uma ou várias categorias.
- Informar e editar o único telefone do prestador.
- Criar, listar, editar e excluir serviços realizados de um prestador.
- Registrar serviços sem data, valor, descrição ou comentário.
- Criar, editar ou remover a avaliação atual do prestador.
- Visualizar a média calculada a partir das três notas.
- Pesquisar prestadores por nome e filtrar por categoria na área administrativa, se compatível com o padrão visual do projeto.
- Pedir confirmação antes de exclusões definitivas.

A autorização de administrador deve ser validada no backend/serviço da integração, além de ocultar ou proteger controles na interface. Não confiar apenas em esconder botões no frontend.

### 6.2 Card Lovelace de consulta

O card é um card customizado do Home Assistant, adicionável a qualquer dashboard, sem depender de uma página específica do painel administrativo.

Comportamento:

- Exibir um seletor de categoria no próprio card.
- Oferecer a opção **Todas** e uma opção para cada categoria existente.
- Atualizar a lista no momento em que a categoria for selecionada, sem exigir configuração administrativa ou recarregamento manual do dashboard.
- Com **Todas**, exibir todos os prestadores; com uma categoria selecionada, exibir os prestadores associados a ela.
- Como um prestador pode pertencer a várias categorias, ele deve aparecer em qualquer categoria à qual esteja associado, mas apenas uma vez na lista filtrada.
- Mostrar os prestadores em uma lista ou grade responsiva dentro do card. Cada item mantém a hierarquia visual aprovada na seção 7.
- Ser somente leitura: não exibir ações de criar, editar ou excluir.
- Usar os dados mais recentes disponíveis na integração e atualizar a interface quando o estado for atualizado.
- Se não houver prestadores, mostrar estado vazio informativo. Se não houver categorias, manter “Todas” disponível e informar que não existem categorias cadastradas.

Conteúdo por prestador no card:

1. Nome.
2. Categoria ou categorias como etiquetas.
3. Número de telefone (texto; sem ação de WhatsApp na V1).
4. As notas de preço, prazo e qualidade.
5. Média geral, calculada com uma casa decimal.
6. Último serviço, mostrando descrição, data e valor quando disponíveis.

Para avaliações ausentes, mostrar “Sem avaliação”. Para campos opcionais ausentes do último serviço, omitir o campo em vez de mostrar valores incorretos ou inventados.

### 6.3 Exemplo de apresentação

```text
Josiano Silva                                      Média 4,3 ★
Pintura · Elétrica

Telefone
(34) 99148-3383

Preço 4/5       Prazo 5/5       Qualidade 4/5

Último serviço
Pintura do apartamento
21/02/2026 · R$ 300,00
```

O exemplo é ilustrativo; a interface deve seguir os padrões de tema e responsividade do Home Assistant e do projeto.

## 7. Requisitos de interface e acessibilidade

- Adaptar-se a telas estreitas e largas, sem exigir dimensões fixas do dashboard.
- Manter seletor de categoria visível e fácil de usar.
- Diferenciar visualmente avaliações individuais e média geral; não depender apenas de cor para comunicar notas.
- Apresentar números de nota e rótulos, além de ícones/estrelas.
- Formatar valores como moeda brasileira (R$) e datas em formato local quando os dados estiverem disponíveis.
- Garantir contraste adequado nos temas claro e escuro do Home Assistant.
- Não mostrar campos vazios como `null`, `undefined`, zero indevido ou texto técnico.

## 8. Persistência e ciclo de vida

- Os dados devem persistir após reinicialização do Home Assistant e atualização da integração.
- Usar o mecanismo `Store` do Home Assistant para persistir os dados em JSON, salvo se o repositório já tiver uma convenção de persistência equivalente que deva ser mantida.
- Escritas devem ser atômicas ou protegidas contra corrupção/perda de dados durante gravação.
- A remoção da integração não deve apagar dados silenciosamente. Se houver opção de limpeza, informar claramente o efeito antes de executá-la.
- O formato de armazenamento deve incluir versão de schema para permitir futuras migrações.

Não introduzir banco de dados externo. Incluir versão de schema no documento armazenado e implementar migração compatível quando o formato evoluir.

## 9. Arquitetura e integração com Home Assistant

A solução deve seguir as APIs e práticas recomendadas para a versão do Home Assistant indicada pelo projeto. Componentes esperados:

- Integração backend para inicialização, persistência, autorização e operações CRUD.
- Interface do painel administrativo restrita a administradores.
- Recursos/API internos para que o painel e o card leiam e atualizem os dados sem duplicar regras de negócio.
- Card Lovelace customizado, registrado para ser selecionável/adicionável nos dashboards.
- Atualização de estado/eventos para refletir alterações administrativas no card sem reload completo quando possível.

O agente deve verificar as opções atuais da plataforma para registrar painéis, recursos frontend e cards customizados. Evitar APIs depreciadas e manter a instalação/desinstalação documentada.

## 10. Validações e regras de integridade

- Nome do prestador obrigatório e não vazio.
- Telefone obrigatório e único por prestador; não exigir que seja um número exclusivamente numérico, pois pode conter `+`, espaços, parênteses e hífen.
- Pelo menos uma categoria por prestador.
- Nomes de categoria não vazios e sem duplicidade após normalização.
- Cada nota é um inteiro entre 1 e 5.
- Uma avaliação parcial não pode ser salva.
- Valor de serviço opcional; quando fornecido, deve ser numérico e maior ou igual a zero.
- Data de serviço opcional e válida.
- Referências de serviço e categoria devem apontar para registros existentes.
- Erros de validação devem ser apresentados em linguagem clara no painel.

## 11. Segurança e privacidade

- Os dados são privados da instância doméstica do Home Assistant.
- Operações de escrita e administração exigem usuário administrador.
- O card apresenta dados em modo somente leitura para usuários que tenham acesso ao dashboard.
- Não enviar dados para serviços externos.
- Não registrar telefone ou comentários em logs de forma desnecessária.
- Respeitar as permissões nativas e a autenticação do Home Assistant para chamadas ao backend.

## 12. Critérios de aceite

1. Um administrador consegue criar prestadores com telefone e uma ou mais categorias.
2. O sistema impede salvar prestador sem nome, telefone ou categoria.
3. Um administrador consegue criar vários serviços para o mesmo prestador com todos os campos opcionais, inclusive sem data e sem valor.
4. O último serviço exibido segue a regra de ordenação definida na seção 5.5, inclusive quando todos os campos opcionais estiverem vazios.
5. Um prestador pode não ter avaliação e continua aparecendo normalmente no card.
6. Ao adicionar uma avaliação, os três critérios são obrigatórios e aceitam apenas notas inteiras de 1 a 5.
7. A média apresentada é a média aritmética das três notas, arredondada a uma casa decimal.
8. A avaliação pode ser editada ou removida, sem armazenar versões anteriores.
9. O card pode ser adicionado a qualquer dashboard do Home Assistant.
10. O card mostra “Todas” e as categorias disponíveis; a seleção filtra a lista imediatamente.
11. Prestadores associados a várias categorias aparecem nos filtros correspondentes sem duplicação dentro de um resultado.
12. O card mostra nome, categorias, telefone, as três notas, média e último serviço, omitindo campos opcionais ausentes.
13. O card não permite editar dados.
14. Usuários não administradores não conseguem executar operações administrativas, mesmo tentando chamar diretamente a API interna.
15. Dados permanecem disponíveis após reinicialização do Home Assistant.
16. Exclusões pedem confirmação e mantêm integridade referencial.

## 13. Pontos para confirmação técnica durante implementação

Estes pontos não alteram as decisões funcionais acima; devem ser resolvidos conforme as convenções do repositório e da versão-alvo do Home Assistant:

- Mecanismo e estrutura concreta de persistência.
- Versão mínima do Home Assistant e estratégia de instalação do frontend.
- Se a remoção de categoria em uso deve ser bloqueada ou exigir reatribuição no mesmo fluxo; em qualquer caso, não permitir vínculos órfãos.
- Ordenação padrão da lista de prestadores quando o filtro estiver em “Todas” (recomendação: nome crescente).

## 14. Diretrizes para o agente implementador

- Antes de codificar, inspecionar o repositório, sua estrutura, convenções de frontend/backend e a versão do Home Assistant suportada.
- Preservar o escopo deste documento e registrar no README decisões técnicas adotadas para os pontos pendentes.
- Implementar o card como recurso reutilizável de Lovelace, não como conteúdo exclusivo do painel administrativo.
- Manter separadas as permissões de leitura do card e de escrita/administração.
- Não adicionar integração com WhatsApp nem múltiplos contatos na V1.
- Não vincular avaliações aos serviços nem manter histórico de avaliações.
- Incluir instruções de instalação, configuração, atualização e remoção da integração.
