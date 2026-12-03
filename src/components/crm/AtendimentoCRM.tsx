"use client";

import { useCallback, useEffect, useState } from "react";
import { chamarCRM, extrairLista, idCampo, textoCampo, type RegistroCRM } from "@/lib/crm-client";
import { useSessao } from "@/components/SessaoProvider";

type FormInteracao = { tipo: string; direcao: string; resumo: string; proximo: string };
const FORM_INICIAL: FormInteracao = { tipo: "whatsapp", direcao: "saida", resumo: "", proximo: "" };

function dataHora(valor: string) {
  if (!valor) return "Não informado";
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? valor : data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}
function dataSo(valor: string) {
  if (!valor) return "";
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? valor : data.toLocaleDateString("pt-BR");
}
function idLead(lead: RegistroCRM) {
  return textoCampo(lead, ["id", "lead_id"], "");
}
function rotuloTipo(tipo: string) {
  const rotulos: Record<string, string> = { whatsapp: "WhatsApp", telefone: "Ligação", email: "E-mail", reuniao: "Reunião", nota: "Nota interna" };
  return rotulos[tipo.toLowerCase()] ?? tipo;
}
function rotuloDirecao(direcao: string) {
  return direcao.toLowerCase() === "entrada" ? "Recebido do lead" : "Enviado pela equipe";
}

export function AtendimentoCRM() {
  const { papel } = useSessao();
  const podeGerirResponsavel = papel === "admin" || papel === "coordenador";
  const podeExcluirInteracao = papel === "admin";
  const [agenda, setAgenda] = useState<RegistroCRM[]>([]);
  const [leads, setLeads] = useState<RegistroCRM[]>([]);
  const [usuarios, setUsuarios] = useState<RegistroCRM[]>([]);
  const [responsavel, setResponsavel] = useState("");
  const [ate, setAte] = useState("");
  const [paginaLeads, setPaginaLeads] = useState(1);
  const [paginasLeads, setPaginasLeads] = useState(1);
  const [totalLeads, setTotalLeads] = useState(0);
  const [busca, setBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [leadAtivo, setLeadAtivo] = useState<RegistroCRM | null>(null);
  const [interacoes, setInteracoes] = useState<RegistroCRM[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [salvandoResponsavel, setSalvandoResponsavel] = useState(false);
  const [excluindo, setExcluindo] = useState<string | null>(null);
  const [form, setForm] = useState(FORM_INICIAL);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    const queryAgenda = new URLSearchParams();
    const queryLeads = new URLSearchParams({ tipo_etapa: "aberto", page: String(paginaLeads), per_page: "20", ordenar: "criado_em", direcao: "desc" });
    if (buscaAplicada) queryLeads.set("q", buscaAplicada);
    if (podeGerirResponsavel && responsavel) {
      queryAgenda.set("responsavel_id", responsavel);
      queryLeads.set("responsavel_id", responsavel);
    }
    // Sem data, a API retorna todos os follow-ups pendentes: atrasados, de hoje e futuros.
    if (ate) queryAgenda.set("ate", `${ate}T23:59:59`);
    const filtroAgenda = queryAgenda.toString();
    const [rAgenda, rLeads, rUsuarios] = await Promise.allSettled([
      chamarCRM(`/agenda${filtroAgenda ? `?${filtroAgenda}` : ""}`),
      chamarCRM(`/leads?${queryLeads.toString()}`),
      chamarCRM("/usuarios/responsaveis"),
    ]);
    if (rAgenda.status === "fulfilled") setAgenda(extrairLista(rAgenda.value, ["agenda", "items"]));
    else setErro(rAgenda.reason instanceof Error ? rAgenda.reason.message : "Não foi possível carregar a agenda.");
    if (rLeads.status === "fulfilled") {
      const dados = rLeads.value as { total?: number; pages?: number };
      setLeads(extrairLista(rLeads.value, ["leads", "items"]));
      setTotalLeads(Number(dados.total ?? 0));
      setPaginasLeads(Math.max(1, Number(dados.pages ?? 1)));
    }
    else setErro((atual) => atual ?? (rLeads.reason instanceof Error ? rLeads.reason.message : "Não foi possível carregar os leads abertos."));
    if (rUsuarios.status === "fulfilled") setUsuarios(extrairLista(rUsuarios.value, ["usuarios", "users"]));
    setCarregando(false);
  }, [responsavel, ate, paginaLeads, podeGerirResponsavel, buscaAplicada]);

  useEffect(() => { void carregar(); }, [carregar]);

  const leadsFiltrados = leads;

  async function abrirAtendimento(lead: RegistroCRM) {
    const id = idLead(lead);
    if (!id) return;
    setLeadAtivo(lead);
    setInteracoes([]);
    setForm(FORM_INICIAL);
    setCarregandoHistorico(true);
    setErro(null);
    try {
      const resposta = await chamarCRM(`/leads/${encodeURIComponent(id)}/interacoes`);
      setInteracoes(extrairLista(resposta, ["interacoes", "items"]));
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível carregar o histórico.");
    } finally {
      setCarregandoHistorico(false);
    }
  }

  async function alterarResponsavel(novoResponsavelId: string) {
    if (!leadAtivo || salvandoResponsavel) return;
    const id = idLead(leadAtivo);
    if (!id) return;
    const atualResponsavel = textoCampo(leadAtivo, ["responsavel_id"], "");
    if (atualResponsavel === novoResponsavelId) return;
    let justificativa: string | null = null;
    if (atualResponsavel) {
      justificativa = window.prompt("Justificativa obrigatória para transferir/remover este responsável:")?.trim() ?? null;
      if (!justificativa) { setAviso("Transferência cancelada: informe uma justificativa para continuar."); return; }
    }
    setSalvandoResponsavel(true);
    setErro(null);
    try {
      await chamarCRM(`/leads/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ responsavel_id: novoResponsavelId ? Number(novoResponsavelId) : null, ...(justificativa ? { justificativa_transferencia: justificativa } : {}) }),
      });
      const usuario = usuarios.find((item) => idCampo(item) === novoResponsavelId);
      const nomeResponsavel = usuario ? textoCampo(usuario, ["nome", "email"]) : "Sem responsável";
      setLeadAtivo((atual) => atual ? {
        ...atual,
        responsavel_id: novoResponsavelId ? Number(novoResponsavelId) : null,
        responsavel: nomeResponsavel,
      } : atual);
      setAviso(novoResponsavelId ? `Lead atribuído a ${nomeResponsavel}.` : "Responsável removido do lead.");
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível atualizar o responsável.");
    } finally {
      setSalvandoResponsavel(false);
    }
  }

  async function registrarInteracao(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!leadAtivo || salvando) return;
    const id = idLead(leadAtivo);
    if (!id) return;
    setSalvando(true);
    setErro(null);
    try {
      const proximo = form.proximo ? (form.proximo.length === 16 ? `${form.proximo}:00` : form.proximo) : null;
      await chamarCRM(`/leads/${encodeURIComponent(id)}/interacoes`, {
        method: "POST",
        body: JSON.stringify({
          tipo: form.tipo,
          direcao: form.tipo === "nota" ? "saida" : form.direcao,
          resumo: form.resumo.trim() || null,
          proximo_contato_em: proximo,
        }),
      });
      setForm(FORM_INICIAL);
      const resposta = await chamarCRM(`/leads/${encodeURIComponent(id)}/interacoes`);
      setInteracoes(extrairLista(resposta, ["interacoes", "items"]));
      setAviso("Interação registrada no histórico do lead.");
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível registrar a interação.");
    } finally {
      setSalvando(false);
    }
  }

  async function excluirInteracao(interacao: RegistroCRM) {
    const id = idCampo(interacao);
    const leadId = leadAtivo ? idLead(leadAtivo) : "";
    if (!id || !leadId || !window.confirm("Excluir esta interação do histórico?")) return;
    setExcluindo(id);
    setErro(null);
    try {
      await chamarCRM(`/interacoes/${encodeURIComponent(id)}`, { method: "DELETE" });
      const resposta = await chamarCRM(`/leads/${encodeURIComponent(leadId)}/interacoes`);
      setInteracoes(extrairLista(resposta, ["interacoes", "items"]));
      setAviso("Interação excluída.");
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível excluir a interação.");
    } finally {
      setExcluindo(null);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-5 py-8 md:px-10 md:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-suave">Relacionamento</p>
          <h1 className="largo mt-1 text-4xl font-extrabold md:text-5xl">Atendimento</h1>
          <p className="mt-2 max-w-2xl text-suave">Organize retornos, registre ligações, e-mails, WhatsApp, reuniões e notas no histórico de cada lead.</p>
        </div>
        <button type="button" className="botao-secundario" onClick={() => void carregar()} disabled={carregando}>Atualizar atendimento</button>
      </div>

      {aviso && <div role="status" className="mt-5 border-2 border-verde bg-superficie p-3 text-sm font-semibold text-verde">{aviso}<button type="button" className="float-right underline" onClick={() => setAviso(null)}>Fechar</button></div>}
      {erro && !leadAtivo && <div role="alert" className="mt-5 border-2 border-escarlate bg-superficie p-3 text-sm font-semibold text-escarlate">{erro}</div>}

      <section className="mt-7 border-2 border-tinta bg-superficie p-4 md:p-5">
        <div className="flex flex-wrap items-end gap-3">
          {podeGerirResponsavel && <label className="bloco-campo min-w-0 flex-1"><span>Filtrar por responsável</span><select className="campo-crm" value={responsavel} onChange={(e) => { setResponsavel(e.target.value); setPaginaLeads(1); }}><option value="">Toda a equipe</option>{usuarios.map((usuario) => <option key={idCampo(usuario)} value={idCampo(usuario) ?? ""}>{textoCampo(usuario, ["nome", "email"])}</option>)}</select></label>}
          {!podeGerirResponsavel && <p className="min-w-0 flex-1 text-sm text-suave">Exibindo sua carteira de atendimento.</p>}
          <label className="bloco-campo w-full sm:w-56"><span>Mostrar retornos até (opcional)</span><input className="campo-crm" type="date" value={ate} onChange={(e) => setAte(e.target.value)} /></label>
          <p className="w-full text-xs text-suave">Sem data, a agenda mostra todos os retornos pendentes: atrasados, de hoje e futuros. Ao escolher uma data, você limita a exibição até o fim daquele dia.</p>
        </div>
      </section>

      <section className="mt-7">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-suave">Agenda de follow-up</p><h2 className="largo mt-1 text-2xl font-extrabold">Retornos pendentes</h2></div><span className="border border-tinta px-3 py-1 text-sm font-bold tabular-nums">{agenda.length} itens</span></div>
        {carregando ? <p className="mt-4 border-2 border-tinta bg-superficie p-6 text-sm text-suave">Carregando os follow-ups…</p> : agenda.length === 0 ? <div className="mt-4 border-2 border-dashed border-tinta p-7 text-center"><p className="font-bold">Nenhum follow-up pendente neste filtro.</p><p className="mt-1 text-sm text-suave">Os leads em aberto continuam na fila abaixo. Para aparecer aqui, a última interação precisa ter uma data e hora de próximo contato agendadas. Atenção: nesta versão, uma nova interação sem reagendamento substitui o retorno anterior. A agenda ainda não é uma lista independente de tarefas.</p></div> : (
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {agenda.map((item, i) => {
              const id = idLead(item) || String(i);
              const lead: RegistroCRM = { ...item, id };
              return <article key={id} className="border-2 border-tinta bg-superficie p-4 shadow-tinta">
                <div className="flex items-start justify-between gap-3"><h3 className="font-bold">{textoCampo(item, ["nome_completo"], "Lead sem nome")}</h3><span className="shrink-0 border border-tinta px-2 py-1 text-xs font-bold">{dataSo(textoCampo(item, ["proximo_contato_em"], ""))}</span></div>
                <p className="mt-1 break-all text-sm text-suave">{textoCampo(item, ["email"], "Sem e-mail")}</p>
                <p className="mt-1 text-sm text-suave">{textoCampo(item, ["telefone"], "Sem telefone")}</p>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-tinta/30 pt-3 text-xs"><div><span className="block text-suave">Horário do retorno</span><strong>{dataHora(textoCampo(item, ["proximo_contato_em"], ""))}</strong></div><div><span className="block text-suave">Responsável</span><strong>{textoCampo(item, ["responsavel"], "Sem responsável")}</strong></div></div>
                <div className="mt-2 flex items-center justify-between gap-2 text-xs"><span className="text-suave">Último contato: {textoCampo(item, ["ultima_interacao_tipo"], "Não informado")} · Etapa: {textoCampo(item, ["etapa"], "—")}</span><strong className={textoCampo(item, ["situacao"], "") === "atrasado" ? "text-escarlate" : "text-verde"}>{textoCampo(item, ["situacao"], "futuro") === "atrasado" ? "Atrasado" : textoCampo(item, ["situacao"], "futuro") === "hoje" ? "Hoje" : "Agendado"}</strong></div>
                <button type="button" className="botao-principal mt-4 w-full" onClick={() => void abrirAtendimento(lead)}>Abrir atendimento</button>
              </article>;
            })}
          </div>
        )}
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-suave">Fila de trabalho</p><h2 className="largo mt-1 text-2xl font-extrabold">Leads em aberto</h2><p className="mt-1 text-sm text-suave">Selecione um lead para registrar o contato ou consultar sua linha do tempo.</p></div><span className="border border-tinta px-3 py-1 text-sm font-bold tabular-nums">{totalLeads} leads em aberto</span></div>
        <form onSubmit={(e) => { e.preventDefault(); setPaginaLeads(1); setBuscaAplicada(busca.trim()); }} className="mt-4 flex max-w-2xl flex-wrap items-end gap-2"><label className="bloco-campo min-w-0 flex-1"><span>Buscar leads em toda a carteira</span><input className="campo-crm" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, e-mail ou telefone" /></label><button className="botao-principal" type="submit">Buscar</button><button className="botao-secundario" type="button" onClick={() => { setBusca(""); setBuscaAplicada(""); setPaginaLeads(1); }}>Limpar</button></form>
        {carregando ? <p className="mt-4 border-2 border-tinta bg-superficie p-6 text-sm text-suave">Carregando a fila de atendimento…</p> : leadsFiltrados.length === 0 ? <p className="mt-4 border-2 border-dashed border-tinta p-7 text-center text-sm text-suave">Nenhum lead em aberto para este filtro.</p> : (
          <div className="mt-4 overflow-x-auto border-2 border-tinta bg-superficie">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="border-b-2 border-tinta bg-papel text-xs uppercase tracking-wide text-suave"><tr><th className="px-4 py-3">Lead</th><th className="px-4 py-3">Etapa</th><th className="px-4 py-3">Responsável</th><th className="px-4 py-3">Criado em</th><th className="px-4 py-3 text-right">Ação</th></tr></thead>
              <tbody className="divide-y divide-tinta">{leadsFiltrados.map((lead, i) => <tr key={idCampo(lead) ?? i} className="hover:bg-papel"><td className="px-4 py-3"><strong>{textoCampo(lead, ["nome_completo"], "Lead sem nome")}</strong><span className="mt-0.5 block text-xs text-suave">{textoCampo(lead, ["email"], "Sem e-mail")} · {textoCampo(lead, ["telefone"], "Sem telefone")}</span></td><td className="px-4 py-3">{textoCampo(lead, ["etapa"], "Aberto")}</td><td className="px-4 py-3">{textoCampo(lead, ["responsavel"], "Sem responsável")}</td><td className="px-4 py-3">{dataSo(textoCampo(lead, ["criado_em"], "")) || "—"}</td><td className="px-4 py-3 text-right"><button type="button" className="font-bold text-azul underline" onClick={() => void abrirAtendimento(lead)}>Atender</button></td></tr>)}</tbody>
            </table>
          </div>
        )}
        {!carregando && totalLeads > 20 && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-2 border-tinta bg-superficie p-3"><span className="text-xs text-suave">Página {paginaLeads} de {paginasLeads} · {totalLeads} leads em aberto</span><div className="flex gap-2"><button type="button" className="botao-secundario text-xs" disabled={paginaLeads <= 1} onClick={() => setPaginaLeads((p) => Math.max(1, p - 1))}>Anterior</button><button type="button" className="botao-secundario text-xs" disabled={paginaLeads >= paginasLeads} onClick={() => setPaginaLeads((p) => Math.min(paginasLeads, p + 1))}>Próxima</button></div></div>}
      </section>

      {leadAtivo && <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-3 pt-5 sm:p-6 sm:pt-10" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !salvando) setLeadAtivo(null); }}>
        <section role="dialog" aria-modal="true" aria-label="Histórico de atendimento do lead" className="my-auto w-full max-w-3xl border-2 border-tinta bg-superficie p-5 shadow-tinta md:p-7">
          <div className="mb-5 flex items-start justify-between gap-3 border-b-2 border-tinta pb-4"><div><p className="text-xs uppercase tracking-wide text-suave">Atendimento do lead #{idLead(leadAtivo)}</p><h2 className="largo text-2xl font-extrabold">{textoCampo(leadAtivo, ["nome_completo"], "Lead")}</h2><p className="mt-1 text-sm text-suave">{textoCampo(leadAtivo, ["email"], "Sem e-mail")} · {textoCampo(leadAtivo, ["telefone"], "Sem telefone")}</p></div><button type="button" className="border-2 border-tinta px-3 py-1 font-bold" disabled={salvando} onClick={() => setLeadAtivo(null)} aria-label="Fechar">×</button></div>
          <div className="mb-5 grid gap-3 border-b-2 border-tinta pb-5 sm:grid-cols-[1fr_1.2fr] sm:items-end">
            <div><p className="text-xs font-bold uppercase tracking-wide text-suave">Responsável atual</p><p className="mt-1 font-bold">{textoCampo(leadAtivo, ["responsavel"], "Sem responsável")}</p><p className="mt-1 text-xs text-suave">A pessoa responsável acompanha o lead e os próximos retornos.</p></div>
            {podeGerirResponsavel && <label className="bloco-campo"><span>Alterar responsável</span><select className="campo-crm" value={textoCampo(leadAtivo, ["responsavel_id"], "")} disabled={salvandoResponsavel} onChange={(e) => void alterarResponsavel(e.target.value)}><option value="">Sem responsável</option>{textoCampo(leadAtivo, ["responsavel_id"], "") && !usuarios.some((usuario) => idCampo(usuario) === textoCampo(leadAtivo, ["responsavel_id"], "")) && <option value={textoCampo(leadAtivo, ["responsavel_id"], "")}>{textoCampo(leadAtivo, ["responsavel"], "Responsável inativo")} (inativo)</option>}{usuarios.map((usuario) => <option key={idCampo(usuario)} value={idCampo(usuario) ?? ""}>{textoCampo(usuario, ["nome", "email"])}</option>)}</select><small className="text-xs text-suave">Trocas registram a justificativa na auditoria.</small></label>}
          </div>
          {erro && <p role="alert" className="mb-4 border-2 border-escarlate bg-papel p-3 text-sm text-escarlate">{erro}</p>}
          <form onSubmit={(e) => void registrarInteracao(e)} className="space-y-4 border-b-2 border-tinta pb-6">
            <div><h3 className="font-bold">Registrar contato ou nota</h3><p className="mt-1 text-xs text-suave">Use esta área para registrar uma conversa realizada ou deixar uma anotação interna.</p></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="bloco-campo"><span>Canal / tipo</span><select className="campo-crm" value={form.tipo} onChange={(e) => setForm((atual) => ({ ...atual, tipo: e.target.value }))}><option value="whatsapp">WhatsApp</option><option value="telefone">Ligação</option><option value="email">E-mail</option><option value="reuniao">Reunião</option><option value="nota">Nota interna</option></select></label>
              {form.tipo !== "nota" ? <fieldset className="bloco-campo"><legend>Quem iniciou o contato?</legend><div className="mt-2 grid gap-2"><label className="flex cursor-pointer items-start gap-2 border border-tinta bg-papel p-2 text-sm"><input className="mt-1" type="radio" name="direcao-interacao" value="saida" checked={form.direcao === "saida"} onChange={() => setForm((atual) => ({ ...atual, direcao: "saida" }))} /><span><strong>A equipe iniciou</strong><small className="block text-xs text-suave">Ligamos, enviamos mensagem ou e-mail.</small></span></label><label className="flex cursor-pointer items-start gap-2 border border-tinta bg-papel p-2 text-sm"><input className="mt-1" type="radio" name="direcao-interacao" value="entrada" checked={form.direcao === "entrada"} onChange={() => setForm((atual) => ({ ...atual, direcao: "entrada" }))} /><span><strong>O lead entrou em contato</strong><small className="block text-xs text-suave">Recebemos ligação, mensagem ou e-mail.</small></span></label></div><p className="mt-2 text-xs text-suave">No indicador de primeira resposta, só conta um contato iniciado pela equipe. Contatos recebidos e notas internas não iniciam esse marcador.</p></fieldset> : <div className="border border-tinta bg-papel p-3 text-sm"><strong>Nota interna</strong><p className="mt-1 text-xs text-suave">É um registro interno, não uma conversa com o lead. Por isso, não precisa informar quem iniciou o contato e ela não conta como primeira resposta.</p></div>}
              <label className="bloco-campo sm:col-span-2"><span>Resumo / observação</span><textarea required className="campo-crm min-h-24 resize-y" maxLength={10000} value={form.resumo} onChange={(e) => setForm((atual) => ({ ...atual, resumo: e.target.value }))} placeholder="Descreva o que foi conversado, combinado ou solicitado…" /></label>
              <label className="bloco-campo sm:col-span-2"><span>Próximo contato (opcional)</span><input className="campo-crm" type="datetime-local" value={form.proximo} onChange={(e) => setForm((atual) => ({ ...atual, proximo: e.target.value }))} /><small className="text-xs text-suave">Ao informar data e hora, o CRM cria um retorno na agenda para este lead.</small></label>
            </div>
            <div className="flex justify-end"><button type="submit" className="botao-principal" disabled={salvando}>{salvando ? "Registrando…" : "Salvar interação"}</button></div>
          </form>
          <div className="pt-5"><div className="flex items-center justify-between gap-3"><h3 className="font-bold">Linha do tempo</h3><span className="text-xs text-suave">{interacoes.length} registros</span></div>
            {carregandoHistorico ? <p className="py-5 text-sm text-suave">Carregando histórico…</p> : interacoes.length === 0 ? <p className="py-5 text-sm text-suave">Ainda não existem interações para este lead.</p> : <ol className="mt-4 space-y-3 border-l-2 border-tinta pl-4">{interacoes.map((item, i) => {
              const interactionId = idCampo(item) ?? String(i);
              return <li key={interactionId} className="relative border-b border-tinta/20 pb-3 last:border-0"><span className="absolute -left-[1.42rem] top-1 h-3 w-3 rounded-full border-2 border-tinta bg-superficie" /><div className="flex flex-wrap items-start justify-between gap-2"><div><strong>{rotuloTipo(textoCampo(item, ["tipo"], "Interação"))}{textoCampo(item, ["tipo"], "").toLowerCase() !== "nota" ? ` · ${rotuloDirecao(textoCampo(item, ["direcao"], "saida"))}` : ""}</strong><p className="text-xs text-suave">{dataHora(textoCampo(item, ["ocorrido_em"], ""))} · {textoCampo(item, ["usuario"], "Usuário não informado")}</p></div>{podeExcluirInteracao && <button type="button" className="text-xs font-semibold text-escarlate underline" disabled={excluindo === interactionId} onClick={() => void excluirInteracao(item)}>{excluindo === interactionId ? "Excluindo…" : "Excluir"}</button>}</div><p className="mt-2 whitespace-pre-wrap text-sm">{textoCampo(item, ["resumo"], "Sem resumo registrado.")}</p>{textoCampo(item, ["proximo_contato_em"], "") && <p className="mt-2 text-xs font-semibold text-azul">Próximo contato: {dataHora(textoCampo(item, ["proximo_contato_em"], ""))}</p>}</li>;
            })}</ol>}
          </div>
        </section>
      </div>}
    </main>
  );
}
