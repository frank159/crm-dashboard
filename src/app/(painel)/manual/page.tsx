import { exigirPapeis } from "@/lib/acesso";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Manual da equipe" };

const etapas = [
  ["1. Captação", "O visitante chega por campanha, busca, indicação ou link direto. O site registra sessão, UTMs, eventos e envio do formulário. Leads captados manualmente devem receber origem e motivo corretos."],
  ["2. Triagem", "O coordenador abre Leads e filtra Responsável → Sem responsável. Confere os dados e distribui considerando urgência, capacidade, especialidade e carteira. Todo lead aberto deve ter uma pessoa responsável."],
  ["3. Primeiro contato", "O responsável revisa o pedido, faz o contato pelo canal adequado e registra o tipo, quem iniciou (equipe/saída ou lead/entrada) e o resumo. Nota interna não é enviada ao cliente nem conta como primeira resposta."],
  ["4. Qualificação", "Entenda necessidade, escopo, prazo, urgência, orçamento, decisor e critérios de escolha. Atualize o valor estimado e mova a oportunidade para a etapa que representa o estado real."],
  ["5. Follow-up", "Toda oportunidade em aberto deve terminar com um próximo passo e data/hora. A agenda usa a data da última interação; se registrar nova interação sem data, a anterior deixa de ser a referência. No início do expediente, o responsável trata retornos atrasados e futuros; o coordenador acompanha e redistribui quando necessário."],
  ["6. Encerramento", "Para Ganho, informe valor fechado antes de mover a etapa. Para Perdido, registre o motivo. A API grava o histórico da mudança. Proposta enviada não significa venda ganha."],
];
const rotinas = [
  ["Coordenador", "Revisar fila sem responsável; distribuir entradas; conferir primeira resposta; acompanhar atrasos; garantir que cada lead aberto tenha dono e próximo passo."],
  ["Responsável", "Tratar fila de atendimento; registrar cada tentativa relevante; atualizar dados e etapa; agendar o próximo contato; documentar impedimentos e transferências."],
  ["Marketing", "Validar UTMs e qualidade dos canais com a coordenação; lançar investimento mensal por origem; comparar volume, CPL, custo por cliente, conversão e receita."],
  ["Gestor", "Revisar indicadores semanalmente; identificar gargalos; avaliar tempo de resposta e fechamento; ajustar distribuição, campanhas e processo."],
];
export default async function ManualPage() {
  await exigirPapeis(['admin', 'coordenador', 'atendente'], '/relatorios');
  return <main className="mx-auto max-w-5xl px-5 py-8 md:px-10 md:py-12">
    <p className="text-xs font-bold uppercase tracking-[0.14em] text-suave">Procedimento da equipe</p>
    <h1 className="largo mt-1 text-4xl font-extrabold md:text-5xl">Manual de operação</h1>
    <p className="mt-3 max-w-3xl text-suave">Fluxo padrão recomendado para conduzir cada oportunidade com clareza de responsável, histórico e próximo passo. O manual detalhado também está no arquivo FLUXO_OPERACIONAL_CRM.md distribuído com o projeto.</p>

    <section className="mt-8 border-2 border-escarlate bg-superficie p-4"><h2 className="font-bold text-escarlate">Regra essencial</h2><p className="mt-1 text-sm">Todo lead em aberto precisa ter um responsável principal e um próximo passo registrado. Transferências exigem justificativa e ficam registradas na auditoria com responsável anterior e novo.</p></section>

    <section className="mt-8"><h2 className="largo text-2xl font-extrabold">Da captação ao fechamento</h2><ol className="mt-4 space-y-3">{etapas.map(([titulo, texto], i) => <li key={titulo} className="grid gap-3 border-2 border-tinta bg-superficie p-4 sm:grid-cols-[3rem_1fr]"><span className="flex h-10 w-10 items-center justify-center border-2 border-tinta text-lg font-extrabold">{i + 1}</span><div><h3 className="font-bold">{titulo}</h3><p className="mt-1 text-sm leading-relaxed text-suave">{texto}</p></div></li>)}</ol></section>

    <section className="mt-10"><h2 className="largo text-2xl font-extrabold">Responsabilidades por função</h2><div className="mt-4 grid gap-3 md:grid-cols-2">{rotinas.map(([papel, texto]) => <article key={papel} className="border-2 border-tinta bg-superficie p-4"><h3 className="font-bold">{papel}</h3><p className="mt-1 text-sm leading-relaxed text-suave">{texto}</p></article>)}</div></section>

    <section className="mt-10 border-2 border-tinta bg-superficie p-5"><h2 className="largo text-2xl font-extrabold">Metas operacionais sugeridas</h2><p className="mt-1 text-sm text-suave">Precisam ser aprovadas pela gestão e não são alertas automáticos no sistema atual.</p><ul className="mt-3 list-disc space-y-2 pl-5 text-sm"><li>Triar e atribuir em até 10 minutos durante o expediente.</li><li>Fazer a primeira tentativa de contato em até 15 minutos durante o expediente.</li><li>Para quem não respondeu, definir nova tentativa em até 1 dia útil.</li><li>Não deixar lead ativo sem dono ou sem próximo passo.</li></ul></section>

    <section className="mt-10"><h2 className="largo text-2xl font-extrabold">Limites atuais a conhecer</h2><ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-suave"><li>Atribuição é manual; não existe distribuição automática por rodízio, especialidade ou capacidade. Leads que chegam do formulário público ficam inicialmente sem responsável.</li><li>Perfis de acesso são aplicados pela API: administrador, coordenador, marketing e atendente. A interface também oculta ações não permitidas, mas o backend é a autoridade final.</li><li>A agenda mostra follow-ups atrasados, de hoje e futuros derivados da última interação do lead. Uma interação posterior sem novo próximo contato substitui a referência anterior. Não é um calendário independente; uma tabela própria de tarefas é evolução prioritária.</li><li>Transferências de responsável são auditadas com ator, valores anterior/novo, data/hora e justificativa. O histórico pode ser consultado por admin/coordenador na tela Auditoria.</li><li>Convites e recuperação de senha dependem de SMTP configurado e monitorado; o envio usa tarefa em memória do processo, sem fila persistente, retries ou confirmação de entrega.</li><li>Logo e imagem do login são guardados no localStorage do navegador/dispositivo e não são compartilhados automaticamente com os colaboradores.</li><li>Relatórios de algumas views não recebem filtro de período no contrato atual.</li></ul></section>
  </main>;
}
