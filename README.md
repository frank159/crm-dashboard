# Dashboard do CRM

Dashboard Next.js conectado à API FastAPI por um proxy same-origin. O navegador mantém um cookie de sessão `httpOnly`; o JWT não é exposto ao JavaScript da página.

## Requisitos e configuração

- Node.js 20 ou superior e npm.
- API FastAPI e banco MySQL configurados conforme `../CRM-API/README.md`.
- Copie `.env.example` para `.env.local` e configure `CRM_API_URL` para a API.
- Instale dependências com `npm ci` e inicie com `npm run dev`.
- Não inclua `.env`, credenciais, tokens, dumps de banco ou diretórios de anexos no pacote.

## Telas e perfis

| Rota | Função | Perfis com acesso |
|---|---|---|
| `/` | Visão geral com KPIs | Admin, coordenador, marketing |
| `/leads` | Cadastro, busca, paginação, filtros, dados comerciais, responsável e anexos | Admin, coordenador, atendente (carteira própria) |
| `/funil` | Kanban por etapa, valores agregados, filtros e mudança de etapa | Admin, coordenador, atendente (carteira própria) |
| `/agenda` | Fila de leads abertos, retornos e linha do tempo de interações | Admin, coordenador, atendente (carteira própria) |
| `/contatos` | Base de contatos, leads relacionados, edição e exclusão LGPD | Admin, coordenador, atendente (carteira própria) |
| `/marketing` | Lançamento de investimento mensal por origem e custos de aquisição | Admin, marketing |
| `/relatorios` | KPIs, evolução, origem, motivos, funil, atendimento e conversão | Admin, coordenador, marketing |
| `/configuracoes` | Equipe, origens, motivos, etapas e identidade visual local | Admin, coordenador; administração de usuários só admin |
| `/auditoria` | Trilha de eventos com filtros e paginação | Admin, coordenador |
| `/manual` | Rotina e processo da equipe | Admin, coordenador, atendente |
| `/minha-conta` | Dados do usuário e troca da própria senha | Todos os perfis |
| `/ativar-conta` | Ativação de convite e definição de senha inicial | Link temporário enviado por e-mail |
| `/esqueci-senha` e `/redefinir-senha` | Recuperação de acesso | Público, com resposta neutra e token temporário |

A matriz de navegação é uma conveniência visual. A autorização real é feita no backend para cada endpoint e, para atendentes, por carteira/lead.

## Comportamento por módulo

### Leads e Funil

- A lista usa filtros e paginação do servidor.
- Responsável pode ser atribuído ou transferido por admin/coordenador no detalhe, no cartão do Funil e no Atendimento.
- A transferência de um lead já atribuído exige justificativa e fica registrada na Auditoria.
- O atendente só consulta e opera seus próprios leads.
- A movimentação para etapa `ganho` exige valor fechado; para `perdido`, exige motivo.
- O Kanban recebe até 200 leads por coluna; volumes superiores precisam de paginação/virtualização futura.

### Atendimento e primeira resposta

- A tela registra e consulta interações por canal, direção, resumo e próximo contato.
- “Entrada” significa que o lead iniciou; “Saída” significa que a equipe iniciou. Nota interna não é comunicação com o cliente e não conta como primeira resposta.
- A API recalcula `primeira_resposta_em` após inclusão e exclusão de interação, usando a primeira saída que não seja nota. Data histórica só pode ser informada por administrador e com justificativa.
- A agenda mostra os retornos atrasados e futuros derivados de `proximo_contato_em` da última interação de leads abertos. Se uma interação nova for salva sem outra data, o retorno anterior deixa de ser a referência da agenda. Ela ainda não é um calendário independente de tarefas.

### Contatos, Marketing e Relatórios

- Contatos suporta paginação, detalhe, atualização e exclusão em cascata, com confirmação reforçada. Exclusão remove leads, interações, histórico e anexos vinculados.
- Marketing registra investimento mensal por origem manualmente. Não existe sincronização automática com plataformas de anúncios.
- Relatórios consome as views do banco. Nem todas as views aceitam o mesmo filtro temporal; origem, motivo, funil e atendimento são agregados conforme o contrato atual da API. Validar fórmulas e períodos com a gestão antes de usar como fonte oficial de remuneração/metas.

### Equipe, Auditoria e Minha conta

- Admin convida colaboradores, altera perfis e ativa/desativa contas. Coordenador administra origens e motivos, mas não contas de usuários.
- Ativação e recuperação dependem de SMTP e link temporário de uso único. A alteração de senha, e-mail, perfil ou status invalida sessões e links pendentes conforme a operação.
- A API bloqueia a desativação ou mudança de perfil para Marketing enquanto houver leads em aberto atribuídos ao colaborador; a carteira deve ser transferida antes.
- Auditoria registra ator, papel, ação, entidade, horário, justificativa e valores relevantes. Dados pessoais do contato são mascarados/redigidos. A migração cria triggers contra UPDATE/DELETE na tabela; a conta SQL da API deve ter apenas SELECT/INSERT nela.

## Identidade visual e imagem do login

A tela Configurações aceita logo e imagem de fundo PNG/JPG/WebP até 1 MB, valida a decodificação no navegador e grava a Data URL no `localStorage` deste navegador/dispositivo. Quando `imagemLogin` está carregada, o painel de login mostra a imagem como fundo e não renderiza o carimbo animado; se a imagem for removida ou falhar no carregamento, o carimbo retorna.

**Limite importante:** isso funciona localmente no navegador onde a imagem foi configurada, mas não é upload ao servidor nem compartilhamento com outros colaboradores. A limpeza dos dados do site, mudança de navegador/dispositivo ou falha de quota pode remover a personalização. Para identidade corporativa, é preciso persistir a marca no backend, associada à organização, e armazenar as imagens em storage persistente.

## Proxy e sessão

```text
Navegador -- cookie httpOnly --> Next.js -- Authorization: Bearer --> FastAPI
```

- `POST /api/auth/login` autentica e grava o cookie.
- `/api/crm/[...path]` encaminha chamadas autenticadas à API.
- Rotas de mutação validam origem confiável.
- Resposta `401` limpa a sessão.
- O middleware protege as páginas do painel; a API continua sendo a autoridade final de autorização.

## Pendências remanescentes antes de produção em escala

1. Follow-ups como entidade própria, com responsável, vencimento, status, conclusão, reagendamento e histórico.
2. Outbox durável para e-mails, com retry e status de entrega (atualmente `BackgroundTasks`).
3. Distribuição automática por capacidade/escala, SLA, alertas e escalonamento.
4. Rate limit compartilhado via Redis/gateway (atualmente em memória por processo).
5. Antivírus/quarentena de anexos e storage persistente com backup testado.
6. Fuso horário padronizado entre MySQL, API e navegador.
7. Integração efetiva com WhatsApp/e-mail; hoje a tela registra a interação, mas não envia/sincroniza mensagens.
8. Deduplicação/merge de contatos além da correspondência principal por e-mail.
9. Pós-venda/entrega/suporte/renovação, se fizer parte da operação.
10. Identidade visual compartilhada no backend e multitenancy caso uma instalação atenda mais de uma empresa.
11. MFA para administradores e métricas/relatórios com contratos e filtros temporalmente consistentes.

## Verificação desta entrega

- Backend: **21 testes pytest passaram** com engine SQLite para regras unitárias e helpers; isso não representa integração com MySQL.
- `python -m compileall -q CRM-API/app` passou.
- Sintaxe de **53 arquivos TS/TSX** passou por `typescript.transpileModule`; isso não substitui `tsc --noEmit` nem `next build`.
- O `npm run build`/typecheck não foi executado porque as dependências npm não estavam instaladas e o registry não estava acessível neste ambiente.
- Não foi possível testar migrations, triggers, SMTP, arquivos ou requisições contra um MySQL ativo. É obrigatória homologação com MySQL e SMTP reais antes de produção.

## Checklist de homologação

- [ ] Backup completo; aplicar `001_login_individual.sql` e `002_rbac_convites_auditoria.sql` em homologação.
- [ ] Configurar `.env`, SMTP, `APP_PUBLIC_URL`, `JWT_SECRET`, CORS e `UPLOAD_DIR` persistente; manter `PERMITIR_API_KEY=false`.
- [ ] Executar `python -m app.cli bootstrap-admin admin@empresa.com` para inicializar a primeira conta administrativa.
- [ ] Criar uma conta por perfil e verificar permissões positivas e negativas na API.
- [ ] Testar convites, ativação, recuperação, alteração de e-mail/senha/perfil, revogação de sessões e transferência de carteira.
- [ ] Verificar a trilha de auditoria e privilégios SQL SELECT/INSERT, incluindo triggers imutáveis.
- [ ] Registrar entrada, saída e nota; conferir `primeira_resposta_em` e relatório de atendimento.
- [ ] Criar follow-up futuro, confirmar agenda e validar a limitação de última interação.
- [ ] Testar formulário público, consentimento, captcha, UTMs, anexos e política de tamanho.
- [ ] Validar relatórios contra consultas de referência e conferir timezone.
- [ ] Executar `npm ci`, `npm run build` e `tsc --noEmit` em ambiente com dependências.
- [ ] Testar backup e restauração de banco e anexos antes da liberação.


## Auditoria do formulário público

Consulte `../Documentacao/INTEGRACAO_CAPTACAO_SITE.md` antes de publicar alterações de origem/motivo ou ativar CAPTCHA. A interface do site ainda usa listas estáticas nos selects e não envia `X-Captcha-Token`; com CAPTCHA ativo, o formulário será recusado.
