"use client";

import { useCallback, useEffect, useState } from "react";
import { chamarCRM, extrairLista, type RegistroCRM } from "@/lib/crm-client";

type Resumo = {
  periodo?: { de?: string; ate?: string };
  total_leads?: number;
  em_aberto?: number;
  ganhos?: number;
  perdidos?: number;
  conversao_pct?: number;
  receita?: number;
  pipeline_estimado?: number;
  aguardando_resposta?: number;
};
type EstadoRelatorio = { itens: RegistroCRM[]; erro: string | null; carregando: boolean };
const inicial = (): EstadoRelatorio => ({ itens: [], erro: null, carregando: true });
function dataHoje() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function trintaDiasAntes() { const d = new Date(); d.setDate(d.getDate() - 29); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function moeda(valor: unknown) { const n = Number(valor ?? 0); return Number.isFinite(n) ? n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—"; }
function numero(valor: unknown) { const n = Number(valor ?? 0); return Number.isFinite(n) ? n : 0; }

export function RelatoriosCRM() {
  const [de, setDe] = useState(trintaDiasAntes());
  const [ate, setAte] = useState(dataHoje());
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [meses, setMeses] = useState<EstadoRelatorio>(inicial);
  const [origens, setOrigens] = useState<EstadoRelatorio>(inicial);
  const [motivos, setMotivos] = useState<EstadoRelatorio>(inicial);
  const [funil, setFunil] = useState<EstadoRelatorio>(inicial);
  const [atendimento, setAtendimento] = useState<EstadoRelatorio>(inicial);
  const [conversao, setConversao] = useState<EstadoRelatorio>(inicial);
  const [custos, setCustos] = useState<EstadoRelatorio>(inicial);
  const [carregandoResumo, setCarregandoResumo] = useState(true);
  const [erroResumo, setErroResumo] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true); setCarregandoResumo(true); setErroResumo(null);
    const periodo = new URLSearchParams({ de, ate });
    const periodoQuery = periodo.toString();
    const endpoints: { nome: string; caminho: string; definir: (v: EstadoRelatorio) => void }[] = [
      { nome: "meses", caminho: "/relatorios/leads-por-mes?meses=12", definir: setMeses },
      { nome: "origens", caminho: "/relatorios/origens", definir: setOrigens },
      { nome: "motivos", caminho: "/relatorios/motivos", definir: setMotivos },
      { nome: "funil", caminho: "/relatorios/funil", definir: setFunil },
      { nome: "atendimento", caminho: "/relatorios/atendimento", definir: setAtendimento },
      { nome: "conversao", caminho: `/relatorios/conversao-formulario?${periodoQuery}`, definir: setConversao },
      { nome: "custos", caminho: `/relatorios/custo-aquisicao?${periodoQuery}`, definir: setCustos },
    ];
    const resultados = await Promise.allSettled([
      chamarCRM<Resumo>(`/relatorios/resumo?${periodoQuery}`),
      ...endpoints.map((e) => chamarCRM(e.caminho)),
    ]);
    const rResumo = resultados[0] as PromiseSettledResult<Resumo>;
    const resto = resultados.slice(1) as PromiseSettledResult<unknown>[];
    if (rResumo.status === "fulfilled") setResumo(rResumo.value);
    else { setResumo(null); setErroResumo(rResumo.reason instanceof Error ? rResumo.reason.message : "Não foi possível carregar os indicadores."); }
    setCarregandoResumo(false);
    resto.forEach((resultado, index) => {
      const endpoint = endpoints[index];
      if (resultado.status === "fulfilled") endpoint.definir({ itens: extrairLista<RegistroCRM>(resultado.value, ["items", "dados", "registros"]), erro: null, carregando: false });
      else endpoint.definir({ itens: [], erro: resultado.reason instanceof Error ? resultado.reason.message : `Falha ao consultar ${endpoint.nome}.`, carregando: false });
    });
    setCarregando(false);
  }, [de, ate]);

  useEffect(() => { void carregar(); }, []);

  return <main className="mx-auto max-w-6xl px-5 py-8 md:px-10 md:py-12">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-suave">Indicadores de gestão</p><h1 className="largo mt-1 text-4xl font-extrabold md:text-5xl">Relatórios</h1><p className="mt-2 max-w-2xl text-suave">Acompanhe aquisição, evolução do funil, velocidade de resposta e resultado comercial a partir das consultas do banco.</p></div><button type="button" className="botao-secundario" disabled={carregando} onClick={() => void carregar()}>{carregando ? "Atualizando…" : "Atualizar relatórios"}</button></header>

    <form onSubmit={(e) => { e.preventDefault(); void carregar(); }} className="mt-8 flex flex-wrap items-end gap-3 border-2 border-tinta bg-superficie p-4"><label className="bloco-campo"><span>Período inicial</span><input type="date" className="campo-crm" required value={de} onChange={(e) => setDe(e.target.value)} /></label><label className="bloco-campo"><span>Período final</span><input type="date" className="campo-crm" required value={ate} min={de} onChange={(e) => setAte(e.target.value)} /></label><button type="submit" className="botao-principal" disabled={carregando || !de || !ate}>Aplicar período</button><span className="pb-2 text-xs text-suave">Os KPIs, formulário e custos seguem este intervalo.</span></form>

    <section className="mt-6"><div className="mb-3 flex flex-wrap items-end justify-between gap-2"><h2 className="largo text-2xl font-extrabold">Visão executiva</h2><span className="text-xs text-suave">{resumo?.periodo?.de && resumo?.periodo?.ate ? `${dataBR(resumo.periodo.de)} a ${dataBR(resumo.periodo.ate)}` : "Período selecionado"}</span></div>
      {carregandoResumo ? <div className="border-2 border-tinta bg-superficie p-8 text-center text-sm text-suave">Carregando indicadores…</div> : erroResumo ? <div className="border-2 border-escarlate bg-superficie p-4 text-sm text-escarlate" role="alert">{erroResumo}</div> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador titulo="Leads no período" valor={numero(resumo?.total_leads).toLocaleString("pt-BR")} />
        <Indicador titulo="Em aberto" valor={numero(resumo?.em_aberto).toLocaleString("pt-BR")} />
        <Indicador titulo="Ganhos" valor={numero(resumo?.ganhos).toLocaleString("pt-BR")} />
        <Indicador titulo="Perdidos" valor={numero(resumo?.perdidos).toLocaleString("pt-BR")} />
        <Indicador titulo="Conversão" valor={`${numero(resumo?.conversao_pct).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`} />
        <Indicador titulo="Receita fechada" valor={moeda(resumo?.receita)} />
        <Indicador titulo="Pipeline estimado" valor={moeda(resumo?.pipeline_estimado)} />
        <Indicador titulo="Aguardando 1ª resposta" valor={numero(resumo?.aguardando_resposta).toLocaleString("pt-BR")} alerta={numero(resumo?.aguardando_resposta) > 0} />
      </div>}
    </section>

    <div className="mt-8 grid gap-5 xl:grid-cols-2">
      <SecaoTabela titulo="Evolução mensal" descricao="Volume, conversão e receita por mês; consulta dos últimos 12 meses retornados pela API." estado={meses} />
      <SecaoTabela titulo="Desempenho por origem" descricao="Quais canais trazem mais leads, ganhos, conversão e receita. A view não recebe filtro de período." estado={origens} />
      <SecaoTabela titulo="Motivos de contato" descricao="Distribuição de leads e conversão por motivo. A view não recebe filtro de período." estado={motivos} />
      <SecaoTabela titulo="Funil por etapa" descricao="Quantidade de leads que já passaram por cada etapa, conforme histórico agregado do banco." estado={funil} />
      <SecaoTabela titulo="Atendimento por responsável" descricao="Tempo até a primeira resposta e até o fechamento, agrupado por responsável." estado={atendimento} />
      <SecaoTabela titulo="Conversão do formulário" descricao="Sessões, inícios e envios agrupados por dia e fonte, dentro do período selecionado." estado={conversao} />
      <div className="xl:col-span-2"><SecaoTabela titulo="Custo de aquisição" descricao="Investimento, custo por lead e custo por cliente, por mês e origem." estado={custos} /></div>
    </div>
    <p className="mt-6 text-xs text-suave">Os relatórios refletem as views e consultas atualmente existentes na API. Origens, motivos, funil e atendimento são agregados sem filtro de período no contrato atual; não interprete essas quatro seções como recortes do intervalo escolhido.</p>
  </main>;
}

function dataBR(valor: string) { const d = new Date(`${valor.slice(0, 10)}T12:00:00`); return Number.isNaN(d.getTime()) ? valor : d.toLocaleDateString("pt-BR"); }
function Indicador({ titulo, valor, alerta = false }: { titulo: string; valor: string; alerta?: boolean }) { return <div className={`border-2 border-tinta bg-superficie p-4 ${alerta ? "shadow-[4px_4px_0_var(--escarlate)]" : ""}`}><p className="text-sm text-suave">{titulo}</p><p className={`largo mt-1 text-2xl font-extrabold tabular-nums ${alerta ? "text-escarlate" : ""}`}>{valor}</p></div>; }
function SecaoTabela({ titulo, descricao, estado }: { titulo: string; descricao: string; estado: EstadoRelatorio }) {
  const colunas = Array.from(new Set(estado.itens.flatMap((item) => Object.keys(item))));
  return <section className="min-w-0 border-2 border-tinta bg-superficie p-5 shadow-tinta"><h3 className="largo text-xl font-extrabold">{titulo}</h3><p className="mt-1 min-h-10 text-xs text-suave">{descricao}</p>
    {estado.carregando ? <p className="py-7 text-center text-sm text-suave">Carregando…</p> : estado.erro ? <p role="alert" className="mt-3 border border-escarlate p-3 text-sm text-escarlate">{estado.erro}</p> : estado.itens.length === 0 ? <p className="py-7 text-center text-sm text-suave">Não há dados disponíveis para esta seção.</p> : <div className="mt-3 max-h-[28rem] overflow-auto"><table className="w-full min-w-[24rem] text-left text-xs"><thead className="sticky top-0 bg-superficie"><tr className="border-b-2 border-tinta">{colunas.map((c) => <th key={c} className="px-2 py-2 first:pl-0">{rotulo(c)}</th>)}</tr></thead><tbody>{estado.itens.map((item, i) => <tr key={String(item.id ?? item.mes ?? item.dia ?? i)} className="border-b border-tinta">{colunas.map((c) => <td key={c} className="max-w-52 px-2 py-2 first:pl-0">{valorCelula(c, item[c])}</td>)}</tr>)}</tbody></table></div>}
  </section>;
}
function rotulo(valor: string) { return valor.replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()); }
function valorCelula(chave: string, valor: unknown) { if (valor === null || valor === undefined || valor === "") return "—"; if (typeof valor === "number" && /(receita|valor|invest|custo|cpl|cac|pipeline)/i.test(chave)) return moeda(valor); if (typeof valor === "number") return valor.toLocaleString("pt-BR", { maximumFractionDigits: 2 }); if (typeof valor === "object") return JSON.stringify(valor); if (/data|dia|mes/i.test(chave) && typeof valor === "string" && /^\d{4}-\d{2}-\d{2}/.test(valor)) return dataBR(valor); return String(valor); }
