"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarCRM, extrairLista, idCampo, type RegistroCRM } from "@/lib/crm-client";

type Origem = { id: number; nome: string; ativo?: boolean };
type Investimento = { origem_id: number; origem: string; mes: string; valor: number | string };
function hoje() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function primeiroDiaAno() { return `${new Date().getFullYear()}-01-01`; }
function formatarMes(valor: unknown) { const d = new Date(`${String(valor).slice(0, 7)}-01T12:00:00`); return Number.isNaN(d.getTime()) ? String(valor ?? "—") : d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); }
function moeda(valor: unknown) { const n = Number(valor ?? 0); return Number.isFinite(n) ? n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—"; }

export function MarketingCRM() {
  const [origens, setOrigens] = useState<Origem[]>([]);
  const [investimentos, setInvestimentos] = useState<Investimento[]>([]);
  const [custos, setCustos] = useState<RegistroCRM[]>([]);
  const [origemId, setOrigemId] = useState("");
  const [mes, setMes] = useState(hoje().slice(0, 7));
  const [valor, setValor] = useState("");
  const [de, setDe] = useState(primeiroDiaAno());
  const [ate, setAte] = useState(hoje());
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true); setErro(null);
    const queryInvest = new URLSearchParams({ de, ate });
    const queryCusto = new URLSearchParams({ de, ate });
    const [rOrigens, rInvest, rCustos] = await Promise.allSettled([
      chamarCRM("/origens?somente_ativos=true"),
      chamarCRM(`/investimentos?${queryInvest.toString()}`),
      chamarCRM(`/relatorios/custo-aquisicao?${queryCusto.toString()}`),
    ]);
    const falhas: string[] = [];
    if (rOrigens.status === "fulfilled") {
      const lista = extrairLista<Origem & RegistroCRM>(rOrigens.value, ["origens"]);
      setOrigens(lista as Origem[]);
      if (lista[0]) setOrigemId((atual) => atual || String(idCampo(lista[0]) ?? ""));
    } else falhas.push(rOrigens.reason instanceof Error ? rOrigens.reason.message : "Origens indisponíveis.");
    if (rInvest.status === "fulfilled") setInvestimentos(extrairLista<Investimento & RegistroCRM>(rInvest.value, ["investimentos"]) as Investimento[]);
    else falhas.push(rInvest.reason instanceof Error ? rInvest.reason.message : "Investimentos indisponíveis.");
    if (rCustos.status === "fulfilled") setCustos(extrairLista<RegistroCRM>(rCustos.value, ["custos", "items"]));
    else falhas.push(rCustos.reason instanceof Error ? rCustos.reason.message : "Relatório de aquisição indisponível.");
    if (falhas.length) setErro(falhas.join(" "));
    setCarregando(false);
  }, [de, ate]);

  useEffect(() => { void carregar(); }, [carregar]);

  async function salvar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!origemId || !mes || !valor.trim() || salvando) return;
    const numero = Number(valor.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(numero) || numero < 0) { setErro("Informe um valor válido e não negativo."); return; }
    setSalvando(true); setErro(null); setAviso(null);
    try {
      await chamarCRM("/investimentos", { method: "PUT", body: JSON.stringify({ origem_id: Number(origemId), mes: `${mes}-01`, valor: numero }) });
      setValor(""); setAviso("Investimento mensal salvo. Se já existia esse mês e origem, o valor foi atualizado.");
      await carregar();
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível salvar o investimento."); }
    finally { setSalvando(false); }
  }

  async function excluir(item: Investimento) {
    const mesApi = `${String(item.mes).slice(0, 7)}-01`;
    if (!window.confirm(`Excluir o investimento de ${item.origem} em ${formatarMes(item.mes)}?`)) return;
    setSalvando(true); setErro(null);
    try {
      await chamarCRM(`/investimentos/${encodeURIComponent(String(item.origem_id))}/${encodeURIComponent(mesApi)}`, { method: "DELETE" });
      setAviso("Investimento excluído."); await carregar();
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível excluir o investimento."); }
    finally { setSalvando(false); }
  }

  const totalInvestido = useMemo(() => investimentos.reduce((acc, item) => acc + Number(item.valor ?? 0), 0), [investimentos]);
  const mesesRegistrados = useMemo(() => new Set(investimentos.map((i) => String(i.mes).slice(0, 7))).size, [investimentos]);

  return <main className="mx-auto max-w-6xl px-5 py-8 md:px-10 md:py-12">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-suave">Aquisição e mídia</p><h1 className="largo mt-1 text-4xl font-extrabold md:text-5xl">Marketing</h1><p className="mt-2 max-w-2xl text-suave">Registre o investimento por canal e mês. O CRM cruza esses lançamentos com os leads e clientes para calcular CPL e custo por cliente.</p></div><button type="button" className="botao-secundario" onClick={() => void carregar()} disabled={carregando}>Atualizar dados</button></header>
    {(erro || aviso) && <div className={`mt-6 border-2 p-3 text-sm font-semibold ${erro ? "border-escarlate text-escarlate" : "border-verde text-verde"}`} role={erro ? "alert" : "status"}>{erro ?? aviso}<button type="button" className="float-right underline" onClick={() => { setErro(null); setAviso(null); }}>Fechar</button></div>}

    <section className="mt-8 grid gap-3 sm:grid-cols-3"><Indicador titulo="Investido no período" valor={moeda(totalInvestido)} /><Indicador titulo="Lançamentos" valor={investimentos.length.toLocaleString("pt-BR")} /><Indicador titulo="Meses com investimento" valor={mesesRegistrados.toLocaleString("pt-BR")} /></section>

    <section className="mt-8 border-2 border-tinta bg-superficie p-5 shadow-tinta md:p-7"><div><p className="text-xs font-bold uppercase tracking-wider text-suave">Novo lançamento</p><h2 className="largo mt-1 text-2xl font-extrabold">Investimento por origem</h2><p className="mt-1 text-sm text-suave">Um registro por origem e mês. Salvar novamente a mesma combinação atualiza o valor.</p></div>
      <form onSubmit={(e) => void salvar(e)} className="mt-5 grid gap-4 md:grid-cols-[1.2fr_0.8fr_1fr_auto] md:items-end">
        <label className="bloco-campo"><span>Origem / canal</span><select className="campo-crm" required value={origemId} onChange={(e) => setOrigemId(e.target.value)}><option value="">Selecione uma origem</option>{origens.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select></label>
        <label className="bloco-campo"><span>Mês</span><input className="campo-crm" required type="month" value={mes} onChange={(e) => setMes(e.target.value)} /></label>
        <label className="bloco-campo"><span>Valor investido (R$)</span><input className="campo-crm" required inputMode="decimal" placeholder="0,00" value={valor} onChange={(e) => setValor(e.target.value)} /></label>
        <button type="submit" className="botao-principal" disabled={salvando || carregando || !origens.length}>{salvando ? "Salvando…" : "Salvar investimento"}</button>
      </form>
      {!carregando && !origens.length && <p className="mt-3 text-sm text-escarlate">Cadastre pelo menos uma origem em Configurações antes de lançar investimentos.</p>}
    </section>

    <section className="mt-8 border-2 border-tinta bg-superficie p-5 shadow-tinta md:p-7"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wider text-suave">Consulta de mídia</p><h2 className="largo mt-1 text-2xl font-extrabold">Investimentos registrados</h2></div><div className="flex flex-wrap gap-3"><label className="bloco-campo"><span className="text-xs">De</span><input type="date" className="campo-crm" value={de} onChange={(e) => setDe(e.target.value)} /></label><label className="bloco-campo"><span className="text-xs">Até</span><input type="date" className="campo-crm" value={ate} onChange={(e) => setAte(e.target.value)} /></label><button type="button" className="botao-secundario self-end" onClick={() => void carregar()}>Filtrar</button></div></div>
      {carregando ? <p className="py-8 text-center text-sm text-suave">Carregando investimento e custos…</p> : investimentos.length === 0 ? <p className="py-8 text-center text-sm text-suave">Nenhum investimento lançado no período.</p> : <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[34rem] text-left text-sm"><thead><tr className="border-b-2 border-tinta"><th className="py-3 pr-3">Origem</th><th className="py-3 pr-3">Mês</th><th className="py-3 pr-3 text-right">Investido</th><th className="py-3 text-right">Ação</th></tr></thead><tbody>{investimentos.map((item, i) => <tr key={`${item.origem_id}-${item.mes}-${i}`} className="border-b border-tinta"><td className="py-3 pr-3 font-semibold">{item.origem}</td><td className="py-3 pr-3 capitalize">{formatarMes(item.mes)}</td><td className="py-3 pr-3 text-right tabular-nums">{moeda(item.valor)}</td><td className="py-3 text-right"><button type="button" disabled={salvando} className="text-xs font-bold text-escarlate underline" onClick={() => void excluir(item)}>Excluir</button></td></tr>)}</tbody></table></div>}
    </section>

    <section className="mt-8 border-2 border-tinta bg-superficie p-5 shadow-tinta md:p-7"><div><p className="text-xs font-bold uppercase tracking-wider text-suave">Resultado de aquisição</p><h2 className="largo mt-1 text-2xl font-extrabold">CPL e custo por cliente</h2><p className="mt-1 text-sm text-suave">Indicadores retornados pela view de aquisição do backend. Use os mesmos meses e origens para comparar investimento e resultado.</p></div>
      {carregando ? <p className="py-8 text-center text-sm text-suave">Calculando…</p> : <TabelaDinamica itens={custos} vazio="Ainda não há dados de custo de aquisição neste período." />}
    </section>
    <p className="mt-5 text-xs text-suave">Os valores são lançados manualmente. A API atual não importa campanhas nem gastos diretamente de Google Ads, Meta Ads ou outras plataformas.</p>
  </main>;
}

function Indicador({ titulo, valor }: { titulo: string; valor: string }) { return <div className="border-2 border-tinta bg-superficie p-4"><p className="text-sm text-suave">{titulo}</p><p className="largo mt-1 text-2xl font-extrabold tabular-nums">{valor}</p></div>; }
function TabelaDinamica({ itens, vazio }: { itens: RegistroCRM[]; vazio: string }) {
  if (!itens.length) return <p className="py-7 text-center text-sm text-suave">{vazio}</p>;
  const colunas = Array.from(new Set(itens.flatMap((item) => Object.keys(item))));
  return <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[42rem] text-left text-sm"><thead><tr className="border-b-2 border-tinta">{colunas.map((c) => <th key={c} className="px-2 py-3 first:pl-0">{rotulo(c)}</th>)}</tr></thead><tbody>{itens.map((item, i) => <tr key={String(item.id ?? i)} className="border-b border-tinta">{colunas.map((c) => <td key={c} className="px-2 py-3 first:pl-0">{valorCelula(c, item[c])}</td>)}</tr>)}</tbody></table></div>;
}
function rotulo(valor: string) { return valor.replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()); }
function valorCelula(chave: string, valor: unknown) { if (valor === null || valor === undefined || valor === "") return "—"; if (typeof valor === "number" && /(valor|invest|custo|cpl|cac|receita)/i.test(chave)) return moeda(valor); if (typeof valor === "object") return JSON.stringify(valor); if (typeof valor === "number") return valor.toLocaleString("pt-BR"); return String(valor); }
