# Auditoria das pendências críticas do CRM

**Versão:** 02 — 03/12/2026  
**Base:** revisão do código-fonte enviado (FastAPI, SQLAlchemy, MySQL e Next.js). Os itens classificados como implementados estão presentes no código, mas dependem de migração e homologação no ambiente real.

## Resumo executivo

As três pendências originalmente apontadas — RBAC, onboarding/recuperação de senha e auditoria — foram implementadas na base de código desta entrega. Isso não significa que a instalação em produção esteja automaticamente protegida: é obrigatório aplicar as duas migrações, inicializar o primeiro administrador, configurar SMTP e validar permissões em um banco de homologação.

## P0 — Segurança e operação antes de liberar a equipe

### 1. RBAC por perfil no backend

**Status no código: implementado.**

- Papéis: `admin`, `coordenador`, `marketing`, `atendente`.
- Permissões são aplicadas em endpoints FastAPI; não dependem do menu do frontend.
- Atendente é limitado à própria carteira e não consegue acessar lead não atribuído ou de outro colaborador.
- Coordenador consulta todas as carteiras, atribui/transfere leads, gerencia cadastros de motivos/origens e consulta auditoria; não gerencia contas e não faz exclusões definitivas de interações/arquivos.
- Marketing consulta relatórios/origens e gerencia investimento de mídia, sem acesso às carteiras de leads/contatos.
- Administrador tem acesso integral.
- Chave legada `X-API-Key` está desligada por padrão e, se habilitada, recebe papel `integracao` sem permissões RBAC de negócio.

**Ações de implantação obrigatórias:** executar `001` e `002`; configurar `PERMITIR_API_KEY=false`; conferir que `ADMIN_API_KEY` e `JWT_SECRET` são exclusivos e fortes; testar cada papel em homologação. A matriz é efetiva apenas depois da migração `002` incluir a coluna `usuarios.papel`.

### 2. Convite, ativação e recuperação de senha

**Status no código: implementado, entrega de e-mail ainda sem fila durável.**

- Administrador cadastra colaborador e perfil; a API cria token de ativação de uso único e validade configurável.
- O colaborador define a senha pela página `ativar-conta`.
- Recuperação usa token de uso único e prazo configurável; resposta ao formulário não revela se o e-mail existe.
- Minha conta permite troca de senha; sessões anteriores são invalidadas e o dispositivo atual recebe novo JWT.
- Alteração de papel, e-mail ou status aumenta `token_versao` e invalida tokens/sessões antigos; troca voluntária de senha também invalida links pendentes.
- Emissão de tokens bloqueia a linha do usuário para serializar convites/redefinições simultâneos.
- Alteração para perfil Marketing ou desativação é bloqueada enquanto o colaborador possuir leads em aberto. Contas sem senha definida não podem ser atribuídas como novas responsáveis.
- O CLI possui `bootstrap-admin` para configurar o primeiro administrador e definir a senha de forma interativa.

**Risco residual:** e-mails usam `BackgroundTasks` em memória do processo; não há outbox persistente, retries, status de entrega ou alerta. Se o processo cair ou SMTP falhar após a resposta, o convite pode não chegar. Reenvio é possível, mas entrega deve ser monitorada. Próxima correção recomendada: outbox durável com payload/token protegido, worker, retry e status.

### 3. Auditoria estruturada

**Status no código: implementado.**

- A tabela `auditoria_crm` registra autor (id/nome/perfil), ação, entidade/id, data/hora, justificativa e valores anteriores/novos.
- Transferência de responsável exige justificativa quando o lead já tinha dono e grava responsável anterior/novo; corrigido o SELECT de lead para que os valores anteriores de motivo/origem/descrição também sejam capturados corretamente.
- Mudanças de etapa, leads, contatos, interações, usuários, origens/motivos, investimentos, anexos e operações de exclusão relevantes geram eventos.
- E-mail/telefone e nome completo do contato são mascarados; senhas/tokens são removidos da trilha. Conteúdo do texto de interação não é copiado para auditoria de exclusão; descrição de lead é registrada de forma redigida. Exclusão LGPD de contato preserva apenas metadados mínimos, sem dados pessoais do contato.
- API `/auditoria` fornece filtros e paginação para admin/coordenador; dashboard tem a tela correspondente.
- A migração instala triggers que bloqueiam UPDATE/DELETE na tabela de auditoria.

**Ações de implantação obrigatórias:** rodar a migração `002`; conceder à conta SQL da aplicação somente SELECT/INSERT em `auditoria_crm`; validar triggers e filtros em banco real; usar usuário de migração separado para DDL. Os triggers não protegem contra um DBA ou uma conta que possa remover triggers/alterar schema.

### 4. Uploads e formulário público

**Status parcial.**

- Upload verifica extensão, limite de tamanho e assinatura básica do conteúdo; downloads passam por autorização de carteira.
- Limite por IP/tamanho/captcha existe no backend, com falha fechada quando captcha é habilitado e não pode validar.
- CAPTCHA vem desativado por padrão até configurar provedor, segredo no backend e token/site key no formulário público.
- Não há varredura antivírus/sandbox. Assinatura mágica não garante arquivo seguro.
- Arquivos ficam no volume local `UPLOAD_DIR`; produção precisa de armazenamento persistente, backup e controle de retenção.

### Correção adicional durante a auditoria — primeira resposta

**Status: corrigido e coberto por testes unitários.** A API agora atualiza/recalcula `primeira_resposta_em` após inclusão ou exclusão de interação, usando a primeira saída real e ignorando notas/entradas. A documentação antiga mencionava um trigger que não estava definido nas migrações fornecidas; a regra não depende mais desse trigger externo. Foram adicionados testes para a primeira saída, exclusão da primeira saída e remoção de todas as saídas.

## P1 — Gaps que impedem operação escalável

| Gap | Evidência/efeito | Próxima implementação |
|---|---|---|
| Follow-ups sem entidade própria | Agenda deriva o retorno da última interação; nova interação sem data pode apagar da visão o compromisso anterior. | Tabela de tarefas/follow-ups com responsável, status, vencimento, histórico e conclusão. |
| E-mail sem outbox | BackgroundTasks é volátil e não registra entrega. | Fila persistente + worker + retry + observabilidade. |
| Distribuição manual | Leads públicos entram sem responsável; sem rodízio/balanceamento. | Regras por carga, especialidade, disponibilidade, prioridade e expediente. |
| Sem SLA/alertas automáticos | Não há notificação para primeira resposta atrasada, lead sem dono ou oportunidade parada. | Motor de SLA, calendário de trabalho, feriados, alertas e escalonamento. |
| Rate limiting em memória | Cada processo tem contador separado. | Redis/gateway para múltiplos processos/instâncias. |
| Antimalware ausente | Assinatura de arquivo não detecta malware. | Antivírus/sandbox e quarentena. |
| Fuso horário | `DATETIME` sem fuso; aplicação depende da configuração do MySQL/servidor/browser. | Definir UTC ou `America/Sao_Paulo` ponta a ponta e testar casos de verão/hora local. |
| Kanban com limite por coluna | Endpoint limita quantidade retornada por coluna. | Paginação/virtualização por coluna quando carteira exceder o limite. |
| Relatórios com recortes desiguais | Algumas views não recebem filtro de data/responsável igual aos KPIs. | Contrato de métricas consistente e validação com negócio. |
| Deduplicação e merge | Reuso por e-mail não resolve telefone sem e-mail/contato compartilhado. | Regras de match, fila de conflito e operação auditada de merge. |

## P2 — Evolução de produto/arquitetura

- Identidade visual compartilhada no backend (logo/imagem hoje no `localStorage` local de cada navegador).
- Módulo de pós-venda, entrega, suporte, sucesso, renovação e reativação.
- Integração WhatsApp Business/e-mail e sincronização de mensagens.
- Importação de custos de mídia das plataformas de anúncios.
- MFA para administradores e políticas de sessão por risco.
- Multiempresa/multitenancy: inexistente. Não compartilhar uma instalação entre empresas até adicionar `organization_id` e validar isolamento em todas as tabelas/rotas.
- Exportação, anonimização e retenção LGPD com governança e trilha.

## Como aplicar as migrações e habilitar a primeira conta

Fazer backup completo antes. Executar uma única vez na ordem abaixo, na base MySQL correta:

```bash
mysql -u MIGRACAO -p crm_leads < CRM-API/migrations/001_login_individual.sql
mysql -u MIGRACAO -p crm_leads < CRM-API/migrations/002_rbac_convites_auditoria.sql
```

A conta inicial já deve existir e estar ativa em `usuarios`. Com `.env` configurado e dentro de `CRM-API`:

```bash
python -m app.cli bootstrap-admin admin@empresa.com
```

O comando solicita a senha no terminal e só inicializa o primeiro administrador ativo se ainda não houver outro administrador ativo. Depois, configurar SMTP/`APP_PUBLIC_URL`, iniciar a API e testar login. Em seguida, convidar os demais colaboradores pela tela Configurações.

## Validação executada nesta entrega

- `pytest`: **21 testes passaram** usando `DATABASE_URL=sqlite:///...` apenas para carregar componentes unitários sem depender de driver MySQL; os testes não executaram consultas de integração contra o esquema real.
- `python -m compileall -q CRM-API/app`: passou.
- TypeScript: sintaxe de **53 arquivos TS/TSX** passou por transpilation; isso não substitui o typecheck e o build Next.js.
- A instalação do driver MySQL via pip não foi possível no ambiente devido à indisponibilidade do registry externo.
- Não havia API/MySQL de homologação ativa. Migrações, triggers, SMTP, upload e RBAC devem ser testados com banco real antes de produção.

## Critério para liberação

Não liberar para todos os colaboradores apenas com o ZIP. Primeiro aplicar migrações em homologação, configurar o primeiro admin, testar todos os perfis e endpoints negados, validar e-mail e anexos, executar o build do Next.js, restaurar backup e só então promover a versão para produção.
