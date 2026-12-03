/** Telas do dashboard e rotas usadas por cada módulo. */
export type Tela = {
  slug: string;
  nome: string;
  resumo: string;
  rotas: string[];
  grupo: "dia" | "gestao" | "cadastros";
};

export const TELAS: Tela[] = [
  {
    slug: "funil",
    nome: "Funil",
    grupo: "dia",
    resumo: "Colunas por etapa com total e valor estimado. Mova o lead entre etapas e peça motivo de perda ou valor fechado.",
    rotas: ["GET /leads/kanban", "GET /etapas", "POST /leads/{id}/etapa"],
  },
  {
    slug: "leads",
    nome: "Leads",
    grupo: "dia",
    resumo: "Lista com busca, filtros, ordenação e paginação, cadastro manual e a página de detalhe de cada lead (dados, histórico, origem, arquivos).",
    rotas: ["GET /leads", "POST /leads", "GET/PATCH/DELETE /leads/{id}", "GET/POST /leads/{id}/arquivos"],
  },
  {
    slug: "agenda",
    nome: "Atendimento",
    grupo: "dia",
    resumo: "Agenda de follow-ups por responsável e linha do tempo de interações: ligação, e-mail, WhatsApp, reunião e nota.",
    rotas: ["GET /agenda", "GET/POST /leads/{id}/interacoes", "DELETE /interacoes/{id}"],
  },
  {
    slug: "relatorios",
    nome: "Relatórios",
    grupo: "gestao",
    resumo: "Origens, motivos, funil, tempo de resposta e de fechamento, conversão do formulário.",
    rotas: [
      "GET /relatorios/origens",
      "GET /relatorios/motivos",
      "GET /relatorios/funil",
      "GET /relatorios/atendimento",
      "GET /relatorios/conversao-formulario",
    ],
  },
  {
    slug: "marketing",
    nome: "Marketing",
    grupo: "gestao",
    resumo: "Lançamento de investimento por origem e mês, com custo por lead e por cliente.",
    rotas: ["GET/PUT /investimentos", "DELETE /investimentos/{origem_id}/{mes}", "GET /relatorios/custo-aquisicao"],
  },
  {
    slug: "contatos",
    nome: "Contatos",
    grupo: "cadastros",
    resumo: "Lista com total de leads por pessoa, edição de dados e eliminação de tudo da pessoa (LGPD).",
    rotas: ["GET /contatos", "GET/PATCH/DELETE /contatos/{id}"],
  },
  {
    slug: "auditoria",
    nome: "Auditoria",
    grupo: "gestao",
    resumo: "Histórico de atribuições, alterações, acessos e operações sensíveis, com ator, data, valores anteriores e novos.",
    rotas: ["GET /auditoria"],
  },
  {
    slug: "configuracoes",
    nome: "Configurações",
    grupo: "cadastros",
    resumo: "Personalize a identidade visual, consulte motivos e origens, gerencie acessos da equipe e visualize as etapas do funil.",
    rotas: ["/motivos-contato", "/origens", "/usuarios", "GET /etapas"],
  },
];

export const tela = (slug: string) => TELAS.find((t) => t.slug === slug);
