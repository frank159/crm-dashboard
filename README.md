# CRM Dashboard · Guará Estúdio

Painel em Next.js 15 (App Router), React 19 e Tailwind CSS 3. A aplicação conversa com a `crm-api` por meio de um proxy server-side: o JWT fica em cookie `httpOnly` e nunca é exposto ao JavaScript do navegador.

## Como executar

```bash
# 1. Inicie a crm-api conforme o README dela (por padrão, http://localhost:8000).
# 2. No dashboard:
npm install
cp .env.example .env.local
npm run dev
```

Configure `CRM_API_URL` em `.env.local`:

```env
CRM_API_URL=http://localhost:8000
```

Abra `http://localhost:3000`. Para entrar, use uma conta cadastrada na API.

## Funcionalidades implementadas

### Visão geral

- Consome `GET /auth/eu` e `GET /relatorios/resumo`.
- Exibe os indicadores enviados pela API.

### Leads (`/leads`)

- Lista de `GET /leads?per_page=100`, com busca local, filtro por etapa, ordenação por data e paginação.
- Cadastro manual com `POST /leads`, enviando `nome_completo`, `email`, `telefone`, `motivo_id`, `origem_id` e `descricao`.
- Consulta de `GET /leads/{id}`, histórico por `GET /leads/{id}/interacoes` e anexos por `GET /leads/{id}/arquivos`.
- Edição por `PATCH /leads/{id}`, exclusão por `DELETE /leads/{id}` e movimentação usando `POST /leads/{id}/etapa`.
- Envio de anexos por `POST /leads/{id}/arquivos` como `multipart/form-data`, no campo `arquivo`.

A busca, o filtro e a paginação são feitos no navegador sobre os até 100 registros retornados pela API. Caso a API retorne paginação própria ou mais de 100 leads, o módulo poderá ser adaptado para consumir `total`, `page` e `per_page` do contrato real.

### Configurações (`/configuracoes`)

- Consulta `GET /motivos-contato`, `GET /origens`, `GET /usuarios` e `GET /etapas`.
- Exibe motivos, origens, etapas do funil e membros da equipe.
- Permite ativar/desativar usuários com `PATCH /usuarios/{id}`, enviando `{ "ativo": true|false }`.
- Personalização do nome do CRM, mensagem da tela de login, logotipo, imagem de fundo e cores do tema.
- Inclui paletas prontas (Guará, Oceano, Floresta, Grafite e Lavanda), seleção manual de cor e prévia.

**Limite atual da personalização:** tema, nome e imagens ficam no `localStorage` do navegador. Isso permite personalizar a experiência nesse dispositivo, inclusive a tela de login, mas não sincroniza a marca para outros usuários ou dispositivos. Para personalização multiusuário por cliente/empresa, a `crm-api` precisa oferecer leitura e gravação de configurações por organização, além de armazenamento de imagens (ou URLs públicas/privadas). Os arquivos locais são limitados a 1 MB cada.

Os motivos, as origens e as etapas aparecem como consulta porque a especificação disponível no dashboard não descreve operações de escrita para esses cadastros. As etapas são alteradas pela ação de movimentação do lead.

## Segurança e proxy

```text
navegador --cookie httpOnly--> Next.js --Authorization: Bearer--> crm-api
```

- `POST /api/auth/login` chama `POST /auth/login` e grava `crm_token` em cookie `httpOnly`, `SameSite=Lax` e `Secure` em produção.
- `/api/crm/<rota>` repassa chamadas autenticadas para a API.
- Métodos que alteram dados exigem `Origin` correspondente ao próprio dashboard.
- Respostas `401` removem o cookie para encerrar sessões inválidas.

## Estrutura principal

```text
src/app/(painel)/page.tsx                 visão geral
src/app/(painel)/leads/page.tsx           módulo de leads
src/app/(painel)/configuracoes/page.tsx   configurações e personalização
src/app/(painel)/[tela]/page.tsx          telas ainda não implementadas
src/app/api/auth/                         login e logout
src/app/api/crm/[...path]/route.ts        proxy autenticado para a API
src/components/crm/                      interfaces de leads e configurações
src/components/PersonalizacaoProvider.tsx tema e marca local
src/lib/crm-client.ts                    cliente browser-side para o proxy
src/lib/personalizacao.ts                tema padrão e paletas
```

## Verificações realizadas nesta entrega

- `tsc --noEmit`: aprovado.
- Compilação do CSS com Tailwind CLI: aprovada.
- `next build`: não concluído neste ambiente porque o arquivo enviado inclui `@next/swc-win32-x64-msvc` e não inclui o binário Linux; o Next tentou baixar `@next/swc-linux-x64-gnu`, mas a rede deste ambiente bloqueou a solicitação.
- A API real não foi disponibilizada junto com o dashboard. Portanto, a integração visual e os tipos foram verificados, mas as respostas, permissões e payloads dos endpoints administrativos precisam ser validados contra a instância da `crm-api` do projeto.
