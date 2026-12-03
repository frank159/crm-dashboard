# Manual operacional do CRM

**Versão:** 02 — 03/12/2026  
**Escopo:** processo comercial, responsabilidades, acesso por perfil e limites do sistema que está no pacote.

Este manual descreve o comportamento implementado no código enviado. Regras de prazo/SLA sugeridas pela gestão aparecem identificadas como recomendações, não como automações já existentes.

## Regra de atribuição

Somente contas ativas, com acesso ativado e perfil `admin`, `coordenador` ou `atendente` podem ser responsáveis. `marketing` consulta dados de campanha e relatórios, mas não recebe carteira de atendimento. Leads do formulário público entram sem responsável; a coordenação deve atribuí-los antes que o atendente os acompanhe.

## 1. Papéis e responsabilidades

| Perfil no sistema | Responsabilidade operacional | Permissões principais |
|---|---|---|
| **Administrador** | Dono técnico/operacional do CRM | Todos os módulos; cria e desativa usuários; altera perfis; ações destrutivas; consulta auditoria. |
| **Coordenador** | Gestão da operação comercial | Vê todas as carteiras; distribui e transfere leads; move etapas; consulta e registra atendimentos; administra motivos e origens; consulta auditoria. Não gerencia contas de usuários nem executa exclusões definitivas de interações/arquivos. |
| **Marketing** | Aquisição e análise de canais | Consulta relatórios e origens; registra/edita/exclui investimento de mídia; não acessa carteiras nem dados individuais de contatos/leads. |
| **Atendente** | Dono do relacionamento com seus leads | Acessa apenas leads atribuídos a si; registra interações, follow-ups, arquivos e movimenta seus leads conforme as regras do funil. Não distribui carteira, não vê leads sem responsável e não gerencia usuários/cadastros. |

A autorização é verificada pela API em cada endpoint. Ocultar um botão no dashboard melhora a experiência, mas não é a barreira de segurança principal. O backend é a autoridade final.

## 2. Fluxo de trabalho — da captação ao fechamento

### Etapa 1 — Captação

Os leads podem entrar pelo formulário público do site ou pelo cadastro manual em **Leads**.

- O formulário público deve enviar origem, motivo, dados de contato, consentimento, sessão/UTMs e anexos permitidos.
- A captação pública cria o lead sem responsável; a atribuição é feita na triagem.
- Um atendente que cadastra manualmente um lead fica como responsável obrigatório daquele registro. Coordenador/administrador pode atribuir outro colaborador ou deixar sem responsável para triagem.
- A API reutiliza contato por e-mail quando encontra correspondência. Um contato pode ter várias oportunidades legítimas.

**Conferência mínima:** nome, e-mail ou telefone válido, motivo, origem, descrição suficiente e consentimento quando aplicável. Não criar origem aproximada: usar o padrão “Não identificada” se a gestão aprovar essa opção.

### Etapa 2 — Triagem e definição do responsável

1. Coordenador abre **Leads** e aplica o filtro **Sem responsável**.
2. Confere urgência, origem, motivo, escopo, prazo e possíveis duplicidades.
3. Escolhe um colaborador ativo considerando especialidade, disponibilidade, carga atual e continuidade do relacionamento.
4. Atribui pelo detalhe do lead, pelo cartão do Funil ou pelo atendimento.
5. Se o lead já tinha responsável, a transferência exige justificativa. A API registra responsável anterior, novo responsável, usuário que executou, data/hora e justificativa na auditoria.
6. O novo responsável passa a enxergar o lead em sua própria carteira. A pessoa anterior deixa de acessá-lo como atendente.

**Regra de propriedade:** todo lead em aberto deve ter um único responsável principal. Leads ainda não distribuídos pertencem à fila de triagem do coordenador, não à carteira de um atendente.

### Etapa 3 — Primeiro contato

O responsável consulta o pedido, escolhe canal adequado e registra o contato em **Atendimento**.

O campo da tela deve ser entendido como **“Quem iniciou o contato?”**:

- **A equipe iniciou (saída):** ligação, WhatsApp ou e-mail enviado pela empresa. Pode contar como primeira resposta, desde que não seja nota interna.
- **O lead entrou em contato (entrada):** mensagem ou ligação recebida do cliente. Não é primeira resposta da equipe.
- **Nota interna:** anotação entre colaboradores; não é enviada ao cliente e não conta como primeira resposta.

A data/hora da interação é automática para a equipe. Somente administrador pode registrar uma interação histórica, e precisa informar justificativa; isso protege os indicadores de primeira resposta contra edição retroativa.

O resumo precisa registrar o resultado e o combinado, não apenas “feito” ou “contatado”. Não colar credenciais, documentos ou dados sensíveis desnecessários nas notas.

### Etapa 4 — Qualificação e funil

Durante a conversa, registrar necessidade, escopo, prazo, urgência, orçamento, decisor e critérios de escolha. Atualizar valor estimado quando houver informação suficiente e mover o lead para a etapa que representa a situação real.

- **Ganho:** a API exige valor fechado.
- **Perdido:** a API exige motivo da perda.
- A mudança de etapa gera histórico de etapa e evento de auditoria.
- Não marcar como ganho apenas porque uma proposta foi enviada.

### Etapa 5 — Follow-up

Depois de cada atendimento relevante, o colaborador define o próximo contato com data e hora. A tela Atendimento mostra os retornos vencidos, de hoje e futuros que a API devolver, além da fila de leads em aberto.

**Atenção — limitação funcional atual:** o CRM ainda não possui uma tabela de tarefas/follow-ups independente. O retorno é derivado do campo `proximo_contato_em` da **última interação** do lead. Se uma nova interação for registrada sem nova data, a data da interação anterior deixa de ser a referência da agenda. Portanto, ao realizar novo contato, reagendar explicitamente o próximo passo quando ele continuar necessário.

A agenda também é limitada aos leads em etapa aberta e ao escopo de acesso do usuário. Atendentes veem somente seus leads. Coordenadores/administradores podem filtrar responsável. Se há dois leads em aberto e a agenda mostra zero itens, isso é esperado quando nenhum dos dois tem uma data de próximo contato válida na última interação.

### Etapa 6 — Transferência de carteira

Coordenador/administrador pode alterar responsável no detalhe do lead, cartão do Funil ou modal de Atendimento. Ao transferir um lead já atribuído, registrar justificativa objetiva (ex.: férias, redistribuição de carga, especialidade, solicitação do cliente ou mudança de carteira). A transferência fica registrada no endpoint de auditoria.

Não transferir somente para melhorar indicadores. O responsável que recebe deve confirmar a continuidade e revisar histórico, proposta e próximo contato.

### Etapa 7 — Encerramento

**Quando ganhar:** confirmar aceite e escopo, preencher valor fechado real, mover para etapa do tipo `ganho` e registrar o próximo passo de entrega/implantação. O CRM atual não oferece módulo completo de pós-venda.

**Quando perder:** registrar motivo real, mover para etapa do tipo `perdido` e adicionar contexto útil. Não encerrar apenas porque não houve resposta após uma tentativa.

## 3. Rotina recomendada

### Coordenador — início, durante e fim do dia

- Revisar fila sem responsável e fazer distribuição.
- Conferir leads sem primeira resposta e follow-ups vencidos.
- Verificar volume por responsável e redistribuir quando necessário.
- Garantir que cada oportunidade aberta tenha dono e próximo passo.
- Revisar auditoria das transferências e das alterações críticas.

### Atendente — a cada expediente

- Começar por retornos atrasados e agendados para hoje.
- Priorizar leads novos conforme o SLA aprovado pela empresa.
- Registrar cada tentativa/conversa, direção correta, resumo e próximo passo.
- Atualizar etapa e valor; pedir ajuda ao coordenador quando houver bloqueio.
- Antes de encerrar o dia, revisar sua carteira e não deixar lead ativo sem próximo passo.

### Marketing

- Padronizar UTMs e nomes de origem com a coordenação.
- Lançar investimento mensal por origem em **Marketing**.
- Avaliar CPL, custo por cliente, conversão e receita, não somente volume de leads.

### Gestão

- Revisar semanalmente conversão, velocidade de atendimento, pipeline, motivos de perda e resultado por origem.
- Aprovar metas, horários, feriados, capacidade de carteira e critérios de distribuição.

## 4. Acesso e onboarding dos colaboradores

1. O administrador cadastra o colaborador em **Configurações → Usuários e equipe**, com nome, e-mail e perfil.
2. A API cria um token de ativação de uso único com prazo de expiração e solicita o envio por SMTP.
3. O colaborador abre o link, cria sua senha e ativa o próprio acesso.
4. Em caso de esquecimento, solicita redefinição na tela de login. O link também é temporário e de uso único.
5. Após entrar, pode alterar a própria senha em **Minha conta**. A mudança invalida sessões anteriores e fornece uma nova sessão para o dispositivo atual.
6. Alterar perfil, e-mail ou desativar usuário invalida as sessões e os links de acesso pendentes. Antes de desativar um colaborador ou mudar seu perfil para Marketing, transferir seus leads em aberto; a API bloqueia a operação enquanto houver carteira aberta atribuída.

**Operação de e-mail:** o envio atual usa `BackgroundTasks` em memória do processo. Não existe fila persistente de e-mail nem comprovação de entrega. Em produção, SMTP deve ser monitorado e convites podem precisar ser reenviados; a próxima evolução recomendada é uma outbox durável com retry e status.

### Primeiro administrador após as migrações

Depois de aplicar `001_login_individual.sql` e `002_rbac_convites_auditoria.sql`, configure a conta administrativa inicial com o comando interativo (a senha não é passada na linha de comando):

```bash
cd CRM-API
python -m app.cli bootstrap-admin admin@empresa.com
```

O comando só cria o primeiro administrador ativo se ainda não houver um. A conta precisa existir e estar ativa no banco.

## 5. O que cada tela faz

| Tela | Uso principal | Perfis |
|---|---|---|
| Visão geral | Indicadores globais do período | Admin, coordenador |
| Leads | Busca, cadastro, detalhes, atribuição, filtros e anexos | Admin, coordenador, atendente (carteira própria) |
| Funil | Quadro por etapa e movimentação | Admin, coordenador, atendente (carteira própria) |
| Atendimento | Fila aberta, follow-ups derivados da última interação e linha do tempo | Admin, coordenador, atendente (carteira própria) |
| Contatos | Cadastro de pessoas e seus leads | Admin, coordenador, atendente (somente contatos de sua carteira) |
| Marketing | Investimentos mensais por origem e indicadores de aquisição | Admin, marketing |
| Relatórios | Indicadores e análises | Admin, coordenador, marketing |
| Configurações | Identidade visual local, motivos, origens, equipe e consulta de etapas | Admin, coordenador |
| Auditoria | Filtros e histórico de alterações sensíveis | Admin, coordenador |
| Minha conta | Consulta do próprio perfil e troca de senha | Todos os perfis |

## 6. Identidade visual e imagem do login

A seção **Configurações → Personalização do CRM** permite enviar logo e imagem para o painel de login. A imagem escolhida substitui o carimbo animado e aparece como fundo/capa do painel; se removida ou inválida, o carimbo volta a ser exibido.

A implementação atual está funcional **no navegador/dispositivo onde a personalização foi salva**: a imagem é validada no navegador, convertida para Data URL e armazenada em `localStorage`. Não é upload para o servidor. Consequências:

- outro computador, navegador ou perfil de navegador não recebe a imagem;
- limpar os dados do site pode apagar a personalização;
- falha de quota/armazenamento impede persistência e deve aparecer como aviso nas Configurações;
- cada logo/imagem pode ter até 1 MB; usar imagens otimizadas.

Para uma identidade visual corporativa compartilhada, criar endpoint e tabela de configurações por organização, armazenar imagens no backend/object storage, validar formato real e tamanho, e servir a mesma configuração a todos os usuários autorizados. Isso ainda não está implementado.

## 7. Exclusões, auditoria e LGPD

- Excluir contato é uma operação administrativa em cascata: remove o contato e seus leads, interações, arquivos e históricos relacionados. A auditoria preserva somente metadados mínimos de comprovação, sem nome/e-mail/telefone do contato excluído.
- Excluir lead, interação ou arquivo é ação destrutiva. A exclusão de interação/arquivo fica restrita ao administrador.
- A auditoria registra ator, perfil, ação, entidade, id, horário, justificativa e valores anteriores/novos quando disponíveis; e-mails e telefones são mascarados e segredos são removidos.
- A migração cria triggers que bloqueiam UPDATE/DELETE na tabela de auditoria. A conta SQL de execução da API ainda deve receber somente SELECT/INSERT nessa tabela; alterações de schema devem usar conta de migração separada.

## 8. Limitações e próximos desenvolvimentos

1. **Agenda independente:** criar entidade própria de tarefas/follow-ups com responsável, vencimento, status, conclusão, reagendamento, cancelamento e histórico. Essa é a principal limitação operacional da tela mostrada no print.
2. **Outbox de e-mail:** fila persistente, retries, status de entrega e alertas de falha.
3. **Distribuição automática:** rodízio/capacidade, disponibilidade, férias, especialidade, prioridade e escalonamento.
4. **SLA/alertas:** primeira resposta, leads sem dono, follow-up vencido e oportunidade parada, respeitando horário de trabalho e feriados.
5. **Segurança de anexos:** antivírus/sandbox e armazenamento persistente externo; o código faz validação de extensão, tamanho e assinatura básica, mas isso não substitui antimalware.
6. **Rate limiting distribuído:** limitador atual é em memória por processo; para múltiplos workers/instâncias, usar Redis ou gateway.
7. **Timezone:** banco usa `DATETIME` sem fuso. Padronizar UTC ou `America/Sao_Paulo` ponta a ponta; confirmar `time_zone` do MySQL, servidor e navegador antes de produção.
8. **Relatórios:** algumas views são globais e não recebem o mesmo filtro temporal das telas de resumo; validar definição das métricas com negócio.
9. **Deduplicação/merge:** definir como tratar telefone sem e-mail, e-mail compartilhado, duplicidade de oportunidade e fusão de contatos sem apagar histórico válido.
10. **Pós-venda e multiorganização:** não há módulo de entrega/suporte/renovação nem isolamento multiempresa. Se houver mais de uma empresa, implementar `organization_id` em todas as entidades e autorização por organização antes de compartilhar a instalação.
11. **MFA:** não há autenticação multifator; considerar obrigatório para administradores.

## 9. Critérios de homologação antes de produção

- [ ] Aplicar as migrações em banco de homologação restaurável e conferir `CHECK`, índices e triggers.
- [ ] Configurar primeiro admin pelo CLI e validar bootstrap.
- [ ] Criar um colaborador para cada perfil; convidar, ativar e redefinir senha por e-mail.
- [ ] Verificar que atendente não consegue ler, alterar ou baixar lead de outro atendente nem acessar sem responsável.
- [ ] Verificar que marketing não acessa dados individuais de leads/contatos nem configurações administrativas.
- [ ] Verificar que coordenador atribui e transfere lead; transferência exige justificativa e aparece na auditoria com antes/depois.
- [ ] Verificar que atendente não exclui contato/interação/arquivo nem administra cadastros/usuários.
- [ ] Verificar que desativação de colaborador exige carteira aberta transferida e revoga tokens.
- [ ] Testar um follow-up na última interação; registrar outra interação sem agendamento e confirmar comportamento conhecido da agenda.
- [ ] Confirmar ganho exige valor fechado e perdido exige motivo.
- [ ] Testar upload malicioso/arquivo incompatível e validar antivírus externo no ambiente de produção.
- [ ] Verificar envio e entrega de convite/recuperação; monitorar falha SMTP.
- [ ] Restaurar backup de banco e pasta de uploads em ambiente isolado.
- [ ] Executar build Next.js e testes de integração com MySQL real.

## 10. Metas sugeridas (dependem de aprovação)

Como ponto de partida, a gestão pode aprovar: triagem em até 10 minutos no expediente; primeira tentativa em até 15 minutos; novo contato em até um dia útil quando não houver resposta. Essas metas não são impostas nem notificadas automaticamente pela versão atual.
