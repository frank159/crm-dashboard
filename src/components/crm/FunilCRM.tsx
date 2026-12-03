"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarCRM, extrairLista, idCampo, numeroCampo, textoCampo, type RegistroCRM } from "@/lib/crm-client";
import { useSessao } from "@/components/SessaoProvider";

type EtapaKanban = RegistroCRM & { leads?: RegistroCRM[] };
type Movimento = { lead: RegistroCRM; etapa: EtapaKanban };

function moeda(valor: number | null) {
  return (valor ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function dataCurta(valor: string) {
  if (!valor) return "Data não informada";
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? valor : data.toLocaleDateString("pt-BR");
}
function tipoEtapa(etapa: RegistroCRM) {
  return textoCampo(etapa, ["tipo"], "aberto").toLowerCase();
}

export function FunilCRM() {
  const { papel } = useSessao();
  const podeGerirResponsavel = papel === "admin" || papel === "coordenador";
  const [colunas, setColunas] = useState<EtapaKanban[]>([]);
  const [usuarios, setUsuarios] = useState<RegistroCRM[]>([]);
  const [responsavel, setResponsavel] = useState("");
  const [busca, setBusca] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [salvandoResponsavel, setSalvandoResponsavel] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [movimento, setMovimento] = useState<Movimento | null>(null);
  const [valorFechado, setValorFechado] = useState("");
  const [motivoPerda, setMotivoPerda] = useState("");

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    const query = new URLSearchParams({ por_coluna: "200" });
    if (responsavel) query.set("responsavel_id", responsavel);
    const [kanban, equipe] = await Promise.allSettled([
      chamarCRM(`/leads/kanban?${query.toString()}`),
      chamarCRM("/usuarios/responsaveis"),
    ]);
    if (kanban.status === "fulfilled") setColunas(extrairLista<EtapaKanban>(kanban.value, ["etapas", "colunas"]));
    else setErro(kanban.reason instanceof Error ? kanban.reason.message : "Não foi possível carregar o funil.");
    if (equipe.status === "fulfilled") setUsuarios(extrairLista(equipe.value, ["usuarios", "users"]));
    setCarregando(false);
  }, [responsavel, podeGerirResponsavel]);

  useEffect(() => { void carregar(); }, [carregar]);

  const colunasVisiveis = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    if (!termo) return colunas;
    return colunas.map((coluna) => ({
      ...coluna,
      leads: (coluna.leads ?? []).filter((lead) => [
        textoCampo(lead, ["nome_completo"]), textoCampo(lead, ["email"]), textoCampo(lead, ["telefone"]),
        textoCampo(lead, ["origem"]), textoCampo(lead, ["responsavel"]),
      ].join(" ").toLocaleLowerCase("pt-BR").includes(termo)),
    }));
  }, [colunas, busca]);

  function abrirMovimento(lead: RegistroCRM, etapa: EtapaKanban) {
    const etapaAtual = textoCampo(lead, ["etapa_id"], "");
    if (etapaAtual === idCampo(etapa)) return;
    setMovimento({ lead, etapa });
    setValorFechado(numeroCampo(lead, ["valor_fechado"])?.toString() ?? "");
    setMotivoPerda("");
    setErro(null);
  }

  async function salvarMovimento(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!movimento || salvando) return;
    const leadId = idCampo(movimento.lead);
    const etapaId = idCampo(movimento.etapa);
    if (!leadId || !etapaId) return;
    const tipo = tipoEtapa(movimento.etapa);
    const temValorAnterior = numeroCampo(movimento.lead, ["valor_fechado"]) !== null;
    if (tipo === "ganho" && !valorFechado.trim() && !temValorAnterior) {
      setErro("Informe o valor fechado para concluir este lead como ganho.");
      return;
    }
    if (tipo === "perdido" && !motivoPerda.trim()) {
      setErro("Informe o motivo da perda para concluir este lead como perdido.");
      return;
    }

    setSalvando(true);
    setErro(null);
    try {
      await chamarCRM(`/leads/${encodeURIComponent(leadId)}/etapa`, {
        method: "POST",
        body: JSON.stringify({
          etapa_id: Number(etapaId),
          valor_fechado: valorFechado.trim() ? Number(valorFechado.replace(",", ".")) : null,
          motivo_perda: motivoPerda.trim() || null,
        }),
      });
      setAviso(`${textoCampo(movimento.lead, ["nome_completo"], "Lead")} movido para ${textoCampo(movimento.etapa, ["nome"], "a nova etapa")}.`);
      setMovimento(null);
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível movimentar o lead.");
    } finally {
      setSalvando(false);
    }
  }

  async function alterarResponsavel(lead: RegistroCRM, novoResponsavelId: string) {
    const leadId = idCampo(lead);
    if (!leadId || salvandoResponsavel) return;
    const atualResponsavel = textoCampo(lead, ["responsavel_id"], "");
    if (atualResponsavel === novoResponsavelId) return;
    let justificativa: string | null = null;
    if (atualResponsavel) {
      justificativa = window.prompt("Justificativa obrigatória para transferir/remover este responsável:")?.trim() ?? null;
      if (!justificativa) { setAviso("Transferência cancelada: informe uma justificativa para continuar."); return; }
    }
    setSalvandoResponsavel(leadId);
    setErro(null);
    try {
      await chamarCRM(`/leads/${encodeURIComponent(leadId)}`, {
        method: "PATCH",
        body: JSON.stringify({ responsavel_id: novoResponsavelId ? Number(novoResponsavelId) : null, ...(justificativa ? { justificativa_transferencia: justificativa } : {}) }),
      });
      const usuario = usuarios.find((item) => idCampo(item) === novoResponsavelId);
      setAviso(novoResponsavelId
        ? `${textoCampo(lead, ["nome_completo"], "Lead")} atribuído a ${textoCampo(usuario ?? {}, ["nome"], "colaborador")}.`
        : `${textoCampo(lead, ["nome_completo"], "Lead")} ficou sem responsável.`);
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível alterar o responsável.");
    } finally {
      setSalvandoResponsavel(null);
    }
  }

  function aoSoltar(evento: React.DragEvent<HTMLElement>, etapa: EtapaKanban) {
    evento.preventDefault();
    const leadId = evento.dataTransfer.getData("text/plain");
    const lead = colunas.flatMap((c) => c.leads ?? []).find((item) => idCampo(item) === leadId);
    if (lead) abrirMovimento(lead, etapa);
  }

  const totalLeads = colunas.reduce((soma, coluna) => soma + (numeroCampo(coluna, ["total"]) ?? (coluna.leads ?? []).length), 0);
  const valorPipeline = colunas.reduce((soma, coluna) => soma + (tipoEtapa(coluna) === "aberto" ? (numeroCampo(coluna, ["valor_estimado_total"]) ?? 0) : 0), 0);

  return (
    <main className="mx-auto max-w-[1600px] px-5 py-8 md:px-8 md:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-suave">Oportunidades</p>
          <h1 className="largo mt-1 text-4xl font-extrabold md:text-5xl">Funil de vendas</h1>
          <p className="mt-2 max-w-2xl text-suave">Acompanhe cada oportunidade por etapa, altere o responsável direto no cartão e mova os leads conforme o avanço da negociação.</p>
        </div>
        <button type="button" className="botao-secundario" onClick={() => void carregar()} disabled={carregando || salvando}>Atualizar funil</button>
      </div>

      {aviso && <div role="status" className="mt-5 border-2 border-verde bg-superficie p-3 text-sm font-semibold text-verde">{aviso}<button type="button" className="float-right underline" onClick={() => setAviso(null)}>Fechar</button></div>}
      {erro && !movimento && <div role="alert" className="mt-5 border-2 border-escarlate bg-superficie p-3 text-sm font-semibold text-escarlate">{erro}<button type="button" className="float-right underline" onClick={() => setErro(null)}>Fechar</button></div>}

      <div className="mt-7 grid gap-3 sm:grid-cols-2">
        <div className="border-2 border-tinta bg-superficie p-4"><p className="text-xs text-suave">Leads nas colunas retornadas</p><p className="largo mt-1 text-3xl font-extrabold tabular-nums">{totalLeads.toLocaleString("pt-BR")}</p></div>
        <div className="border-2 border-tinta bg-superficie p-4"><p className="text-xs text-suave">Pipeline estimado (etapas abertas)</p><p className="largo mt-1 text-3xl font-extrabold tabular-nums">{moeda(valorPipeline)}</p></div>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="bloco-campo min-w-0 flex-1"><span>Buscar no funil</span><input className="campo-crm" type="search" placeholder="Nome, e-mail, telefone, origem ou responsável" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
        {podeGerirResponsavel && <label className="bloco-campo sm:w-64"><span>Filtrar por responsável</span><select className="campo-crm" value={responsavel} onChange={(e) => setResponsavel(e.target.value)}><option value="">Toda a equipe</option>{usuarios.map((usuario) => <option key={idCampo(usuario)} value={idCampo(usuario) ?? ""}>{textoCampo(usuario, ["nome", "email"])}</option>)}</select></label>}
      </div>

      {carregando ? <div className="mt-7 grid gap-3 md:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((i) => <div key={i} className="h-64 animate-pulse border-2 border-tinta/20 bg-superficie" />)}</div> : erro && colunas.length === 0 ? <div role="alert" className="mt-7 border-2 border-escarlate bg-superficie p-5 text-sm">{erro}</div> : colunasVisiveis.length === 0 ? <p className="mt-7 border-2 border-dashed border-tinta p-8 text-center text-sm text-suave">A API não retornou etapas para o funil.</p> : (
        <div className="mt-7 flex gap-3 overflow-x-auto pb-4">
          {colunasVisiveis.map((coluna, indice) => {
            const etapaId = idCampo(coluna) ?? String(indice);
            const etapaTipo = tipoEtapa(coluna);
            const leads = coluna.leads ?? [];
            const total = numeroCampo(coluna, ["total"]) ?? leads.length;
            return <section key={etapaId} className="w-[min(86vw,330px)] shrink-0 border-2 border-tinta bg-papel" onDragOver={(e) => e.preventDefault()} onDrop={(e) => aoSoltar(e, coluna)}>
              <header className="border-b-2 border-tinta bg-superficie p-4">
                <div className="flex items-start justify-between gap-2"><h2 className="largo text-lg font-extrabold">{textoCampo(coluna, ["nome"], `Etapa ${indice + 1}`)}</h2><span className="border border-tinta px-2 py-0.5 text-xs font-bold tabular-nums">{total}</span></div>
                <div className="mt-2 flex items-center justify-between gap-2 text-xs text-suave"><span className="capitalize">{etapaTipo}</span><span>{moeda(numeroCampo(coluna, ["valor_estimado_total"]))}</span></div>
              </header>
              <div className="min-h-40 space-y-3 p-3">
                {leads.length === 0 ? <p className="border border-dashed border-tinta/50 p-4 text-center text-xs text-suave">Nenhum lead nesta etapa.</p> : leads.map((lead, i) => {
                  const leadId = idCampo(lead) ?? String(i);
                  return <article key={leadId} draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", leadId); e.dataTransfer.effectAllowed = "move"; }} className="border-2 border-tinta bg-superficie p-3 shadow-sm">
                    <div className="flex items-start justify-between gap-2"><p className="font-bold leading-snug">{textoCampo(lead, ["nome_completo"], "Lead sem nome")}</p><span className="shrink-0 text-[10px] text-suave">#{leadId}</span></div>
                    <p className="mt-1 break-all text-xs text-suave">{textoCampo(lead, ["email"], "Sem e-mail")}</p>
                    <p className="mt-1 text-xs text-suave">{textoCampo(lead, ["telefone"], "Sem telefone")}</p>
                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-tinta/30 pt-2 text-xs"><div><span className="block text-suave">Origem</span><strong>{textoCampo(lead, ["origem"], "—")}</strong></div><div><span className="block text-suave">Responsável atual</span><strong>{textoCampo(lead, ["responsavel"], "Sem responsável")}</strong></div></div>
                    {podeGerirResponsavel && <label className="mt-3 block text-xs"><span className="font-semibold">Atribuir / transferir para</span><select className="campo-crm mt-1 py-2 text-xs" value={textoCampo(lead, ["responsavel_id"], "")} disabled={salvandoResponsavel === leadId} onChange={(e) => void alterarResponsavel(lead, e.target.value)} onMouseDown={(e) => e.stopPropagation()} onDragStart={(e) => e.stopPropagation()}><option value="">Sem responsável</option>{textoCampo(lead, ["responsavel_id"], "") && !usuarios.some((usuario) => idCampo(usuario) === textoCampo(lead, ["responsavel_id"], "")) && <option value={textoCampo(lead, ["responsavel_id"], "")}>{textoCampo(lead, ["responsavel"], "Responsável inativo")} (inativo)</option>}{usuarios.map((usuario) => <option key={idCampo(usuario)} value={idCampo(usuario) ?? ""}>{textoCampo(usuario, ["nome", "email"])}</option>)}</select><span className="mt-1 block text-[10px] text-suave">{salvandoResponsavel === leadId ? "Salvando atribuição…" : "Toda transferência exige justificativa e fica na auditoria."}</span></label>}
                    <div className="mt-2 flex items-center justify-between gap-2"><span className="text-xs text-suave">{dataCurta(textoCampo(lead, ["criado_em"], ""))}</span><strong className="text-xs tabular-nums">{moeda(numeroCampo(lead, ["valor_estimado"]))}</strong></div>
                    <button type="button" className="mt-3 w-full border border-tinta px-2 py-2 text-xs font-bold transition-colors hover:bg-tinta hover:text-papel" onClick={() => abrirMovimento(lead, coluna)}>Mover de etapa</button>
                  </article>;
                })}
                {total > leads.length && <p className="px-1 text-xs text-suave">Exibindo {leads.length} de {total}. A API limita a resposta a 200 cartões por etapa; para listas maiores será necessário paginar o endpoint do kanban.</p>}
              </div>
            </section>;
          })}
        </div>
      )}

      {movimento && <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-3 pt-8 sm:p-6 sm:pt-12" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !salvando) setMovimento(null); }}>
        <section role="dialog" aria-modal="true" aria-label="Mover lead de etapa" className="my-auto w-full max-w-xl border-2 border-tinta bg-superficie p-5 shadow-tinta md:p-7">
          <div className="mb-5 flex items-center justify-between gap-3 border-b-2 border-tinta pb-4"><div><p className="text-xs uppercase tracking-wide text-suave">Movimentação do funil</p><h2 className="largo text-2xl font-extrabold">{textoCampo(movimento.lead, ["nome_completo"], "Lead")}</h2></div><button type="button" className="border-2 border-tinta px-3 py-1 font-bold" disabled={salvando} onClick={() => setMovimento(null)} aria-label="Fechar">×</button></div>
          <p className="mb-4 text-sm text-suave">Destino: <strong className="text-tinta">{textoCampo(movimento.etapa, ["nome"])}</strong></p>
          {erro && <p role="alert" className="mb-4 border-2 border-escarlate p-3 text-sm text-escarlate">{erro}</p>}
          <form onSubmit={(e) => void salvarMovimento(e)} className="space-y-4">
            {tipoEtapa(movimento.etapa) === "ganho" && <label className="bloco-campo"><span>Valor fechado (R$) {numeroCampo(movimento.lead, ["valor_fechado"]) === null ? "*" : ""}</span><input className="campo-crm" type="number" min="0" step="0.01" value={valorFechado} onChange={(e) => setValorFechado(e.target.value)} placeholder="Ex.: 4500,00" required={numeroCampo(movimento.lead, ["valor_fechado"]) === null} /></label>}
            {tipoEtapa(movimento.etapa) === "perdido" && <label className="bloco-campo"><span>Motivo da perda *</span><textarea className="campo-crm min-h-24" maxLength={255} value={motivoPerda} onChange={(e) => setMotivoPerda(e.target.value)} required placeholder="Explique por que a oportunidade foi perdida" /></label>}
            <div className="flex justify-end gap-2 border-t border-tinta pt-4"><button type="button" className="botao-secundario" disabled={salvando} onClick={() => setMovimento(null)}>Cancelar</button><button type="submit" className="botao-principal" disabled={salvando}>{salvando ? "Salvando…" : "Confirmar movimentação"}</button></div>
          </form>
        </section>
      </div>}
    </main>
  );
}
