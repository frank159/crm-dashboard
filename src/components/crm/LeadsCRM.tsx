"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarCRM, extrairLista, idCampo, numeroCampo, textoCampo, type RegistroCRM } from "@/lib/crm-client";

type Opcao = { id: string; nome: string };
type FormLead = { nome: string; email: string; telefone: string; motivoId: string; origemId: string; descricao: string };
const FORM_VAZIO: FormLead = { nome: "", email: "", telefone: "", motivoId: "", origemId: "", descricao: "" };
const POR_PAGINA = 10;

function nomeLead(lead: RegistroCRM) {
  return textoCampo(lead, ["nome_completo", "nome", "name", "contato_nome"], "Lead sem nome");
}
function statusLead(lead: RegistroCRM) {
  return textoCampo(lead, ["etapa_nome", "status", "etapa", "situacao", "fase"], "Sem etapa");
}
function origemLead(lead: RegistroCRM) {
  return textoCampo(lead, ["origem_nome", "origem", "canal", "source"], "Não informada");
}
function dataLead(lead: RegistroCRM) {
  return textoCampo(lead, ["criado_em", "created_at", "data_criacao", "criado", "created"], "");
}
function dataFormatada(valor: string) {
  if (!valor) return "—";
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? valor : data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}
function classificarStatus(status: string) {
  const normalizado = status.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/ganh|fechad|concluid/.test(normalizado)) return "ganho";
  if (/perdid|cancelad|descartad/.test(normalizado)) return "perdido";
  return "aberto";
}
function opcoesDe(valor: unknown, chaves: string[]): Opcao[] {
  return extrairLista(valor, chaves).flatMap((item) => {
    const id = idCampo(item);
    const nome = textoCampo(item, ["nome", "titulo", "label", "name"]);
    return id && nome !== "—" ? [{ id, nome }] : [];
  });
}
function classeStatus(status: string) {
  const tipo = classificarStatus(status);
  if (tipo === "ganho") return "bg-papel text-verde";
  if (tipo === "perdido") return "bg-papel text-escarlate";
  return "bg-papel text-azul";
}

export function LeadsCRM() {
  const [leads, setLeads] = useState<RegistroCRM[]>([]);
  const [motivos, setMotivos] = useState<Opcao[]>([]);
  const [origens, setOrigens] = useState<Opcao[]>([]);
  const [etapas, setEtapas] = useState<RegistroCRM[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [pagina, setPagina] = useState(1);
  const [modalNovo, setModalNovo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [form, setForm] = useState(FORM_VAZIO);
  const [selecionado, setSelecionado] = useState<RegistroCRM | null>(null);
  const [detalhe, setDetalhe] = useState<RegistroCRM | null>(null);
  const [carregandoDetalhe, setCarregandoDetalhe] = useState(false);
  const [editando, setEditando] = useState(false);
  const [arquivos, setArquivos] = useState<RegistroCRM[]>([]);
  const [carregandoArquivos, setCarregandoArquivos] = useState(false);
  const [interacoes, setInteracoes] = useState<RegistroCRM[]>([]);
  const [carregandoInteracoes, setCarregandoInteracoes] = useState(false);
  const [enviandoArquivo, setEnviandoArquivo] = useState(false);
  const [etapaSelecionada, setEtapaSelecionada] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    const [rLeads, rMotivos, rOrigens, rEtapas] = await Promise.allSettled([
      chamarCRM("/leads?per_page=100"),
      chamarCRM("/motivos-contato"),
      chamarCRM("/origens"),
      chamarCRM("/etapas"),
    ]);
    if (rLeads.status === "fulfilled") {
      setLeads(extrairLista(rLeads.value, ["leads"]));
    } else {
      setErro(rLeads.reason instanceof Error ? rLeads.reason.message : "Não foi possível carregar os leads.");
    }
    if (rMotivos.status === "fulfilled") setMotivos(opcoesDe(rMotivos.value, ["motivos", "motivos_contato"]));
    if (rOrigens.status === "fulfilled") setOrigens(opcoesDe(rOrigens.value, ["origens"]));
    if (rEtapas.status === "fulfilled") setEtapas(extrairLista(rEtapas.value, ["etapas"]));
    setCarregando(false);
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  const statusDisponiveis = useMemo(() => Array.from(new Set(leads.map(statusLead).filter((s) => s !== "Sem etapa"))).sort((a, b) => a.localeCompare(b, "pt-BR")), [leads]);
  const filtrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return leads.filter((lead) => {
      const status = statusLead(lead);
      const correspondeStatus = filtroStatus === "todos" || status === filtroStatus;
      const conteudo = [nomeLead(lead), textoCampo(lead, ["email"]), textoCampo(lead, ["telefone"]), origemLead(lead), textoCampo(lead, ["motivo_nome", "motivo"]), status].join(" ").toLocaleLowerCase("pt-BR");
      return correspondeStatus && (!termo || conteudo.includes(termo));
    }).sort((a, b) => {
      const da = new Date(dataLead(a)).getTime();
      const db = new Date(dataLead(b)).getTime();
      return (Number.isNaN(db) ? 0 : db) - (Number.isNaN(da) ? 0 : da);
    });
  }, [leads, busca, filtroStatus]);

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const paginaSegura = Math.min(pagina, totalPaginas);
  const visiveis = filtrados.slice((paginaSegura - 1) * POR_PAGINA, paginaSegura * POR_PAGINA);
  const indicadores = useMemo(() => ({
    total: leads.length,
    abertos: leads.filter((l) => classificarStatus(statusLead(l)) === "aberto").length,
    ganhos: leads.filter((l) => classificarStatus(statusLead(l)) === "ganho").length,
    perdidos: leads.filter((l) => classificarStatus(statusLead(l)) === "perdido").length,
  }), [leads]);

  async function criarLead(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (salvando) return;
    setSalvando(true);
    setAviso(null);
    try {
      await chamarCRM("/leads", {
        method: "POST",
        body: JSON.stringify({
          nome_completo: form.nome.trim(),
          email: form.email.trim().toLowerCase(),
          telefone: form.telefone.trim(),
          motivo_id: Number(form.motivoId),
          origem_id: Number(form.origemId),
          descricao: form.descricao.trim() || null,
        }),
      });
      setModalNovo(false);
      setForm(FORM_VAZIO);
      setAviso("Lead cadastrado com sucesso.");
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível cadastrar o lead.");
    } finally {
      setSalvando(false);
    }
  }

  async function abrirDetalhe(lead: RegistroCRM) {
    setSelecionado(lead);
    setDetalhe(lead);
    setErro(null);
    setInteracoes([]);
    setEditando(false);
    setCarregandoDetalhe(true);
    setCarregandoArquivos(true);
    setCarregandoInteracoes(true);
    const id = idCampo(lead);
    if (!id) {
      setCarregandoDetalhe(false);
      setCarregandoArquivos(false);
      setCarregandoInteracoes(false);
      return;
    }
    const [rDetalhe, rArquivos, rInteracoes] = await Promise.allSettled([
      chamarCRM(`/leads/${encodeURIComponent(id)}`),
      chamarCRM(`/leads/${encodeURIComponent(id)}/arquivos`),
      chamarCRM(`/leads/${encodeURIComponent(id)}/interacoes`),
    ]);
    if (rDetalhe.status === "fulfilled") {
      const registro = rDetalhe.value as RegistroCRM;
      setDetalhe(registro && typeof registro === "object" && !Array.isArray(registro) ? registro : lead);
    }
    if (rArquivos.status === "fulfilled") setArquivos(extrairLista(rArquivos.value, ["arquivos", "files"]));
    else setArquivos([]);
    if (rInteracoes.status === "fulfilled") setInteracoes(extrairLista(rInteracoes.value, ["interacoes", "historico", "history"]));
    else setInteracoes([]);
    setCarregandoDetalhe(false);
    setCarregandoArquivos(false);
    setCarregandoInteracoes(false);
  }

  async function salvarEdicao(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!detalhe) return;
    const id = idCampo(detalhe);
    if (!id) return;
    setSalvando(true);
    setErro(null);
    try {
      const payload: Record<string, unknown> = {
        nome_completo: textoCampo(detalhe, ["nome_completo", "nome"]),
        email: textoCampo(detalhe, ["email"], ""),
        telefone: textoCampo(detalhe, ["telefone"], ""),
        descricao: textoCampo(detalhe, ["descricao", "mensagem"], ""),
      };
      await chamarCRM(`/leads/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) });
      setAviso("Lead atualizado com sucesso.");
      setEditando(false);
      await carregar();
      const atualizado = await chamarCRM(`/leads/${encodeURIComponent(id)}`) as RegistroCRM;
      setDetalhe(atualizado);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível atualizar o lead.");
    } finally {
      setSalvando(false);
    }
  }

  async function excluirLead() {
    if (!detalhe) return;
    const id = idCampo(detalhe);
    if (!id || !window.confirm(`Excluir permanentemente o lead "${nomeLead(detalhe)}"?`)) return;
    setSalvando(true);
    try {
      await chamarCRM(`/leads/${encodeURIComponent(id)}`, { method: "DELETE" });
      setDetalhe(null);
      setSelecionado(null);
      setAviso("Lead excluído.");
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível excluir o lead.");
    } finally {
      setSalvando(false);
    }
  }

  async function alterarEtapa() {
    if (!detalhe || !etapaSelecionada) return;
    const id = idCampo(detalhe);
    if (!id) return;
    setSalvando(true);
    try {
      await chamarCRM(`/leads/${encodeURIComponent(id)}/etapa`, { method: "POST", body: JSON.stringify({ etapa_id: Number(etapaSelecionada) }) });
      const atualizado = await chamarCRM(`/leads/${encodeURIComponent(id)}`) as RegistroCRM;
      setDetalhe(atualizado);
      setAviso("Etapa do lead atualizada.");
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível mover o lead.");
    } finally {
      setSalvando(false);
    }
  }

  async function anexarArquivo(evento: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0];
    evento.target.value = "";
    const id = detalhe ? idCampo(detalhe) : null;
    if (!arquivo || !id) return;
    const corpo = new FormData();
    corpo.set("arquivo", arquivo);
    setEnviandoArquivo(true);
    try {
      await chamarCRM(`/leads/${encodeURIComponent(id)}/arquivos`, { method: "POST", body: corpo });
      const resposta = await chamarCRM(`/leads/${encodeURIComponent(id)}/arquivos`);
      setArquivos(extrairLista(resposta, ["arquivos", "files"]));
      setAviso("Arquivo anexado ao lead.");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível anexar o arquivo.");
    } finally {
      setEnviandoArquivo(false);
    }
  }

  const editarCampo = (chave: string, valor: string) => setDetalhe((atual) => atual ? { ...atual, [chave]: valor } : atual);

  return (
    <main className="mx-auto max-w-7xl px-5 py-8 md:px-10 md:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-suave">Relacionamento</p>
          <h1 className="largo mt-1 text-4xl font-extrabold md:text-5xl">Leads</h1>
          <p className="mt-2 max-w-2xl text-suave">Acompanhe contatos, encontre oportunidades e mantenha os dados atualizados.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="botao-secundario" onClick={() => void carregar()} disabled={carregando}>Atualizar</button>
          <button type="button" className="botao-principal" onClick={() => { setForm(FORM_VAZIO); setModalNovo(true); }}>+ Novo lead</button>
        </div>
      </div>

      {aviso && <div role="status" className="mt-5 border-2 border-verde bg-superficie p-3 text-sm font-semibold text-verde">{aviso}<button type="button" className="float-right underline" onClick={() => setAviso(null)}>Fechar</button></div>}
      {erro && <div role="alert" className="mt-5 border-2 border-escarlate bg-superficie p-3 text-sm font-semibold text-escarlate">{erro}<button type="button" className="float-right underline" onClick={() => setErro(null)}>Fechar</button></div>}

      <div className="mt-7 grid grid-cols-2 gap-2 md:grid-cols-4">
        <Indicador titulo="Total de leads" valor={indicadores.total} />
        <Indicador titulo="Em aberto" valor={indicadores.abertos} />
        <Indicador titulo="Ganhos" valor={indicadores.ganhos} />
        <Indicador titulo="Perdidos" valor={indicadores.perdidos} />
      </div>

      <section className="mt-7 border-2 border-tinta bg-superficie shadow-tinta">
        <div className="flex flex-col gap-3 border-b-2 border-tinta p-4 md:flex-row md:items-end md:justify-between md:p-5">
          <label className="bloco-campo min-w-0 flex-1"><span>Buscar leads</span><input className="campo-crm" type="search" placeholder="Nome, e-mail, telefone, origem…" value={busca} onChange={(e) => { setBusca(e.target.value); setPagina(1); }} /></label>
          <label className="bloco-campo w-full md:max-w-xs"><span>Etapa</span><select className="campo-crm" value={filtroStatus} onChange={(e) => { setFiltroStatus(e.target.value); setPagina(1); }}><option value="todos">Todas as etapas</option>{statusDisponiveis.map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
        </div>

        {carregando ? <p className="p-8 text-center text-sm text-suave">Carregando leads…</p> : erro && leads.length === 0 ? <p className="p-8 text-center text-sm text-suave">A lista não pôde ser carregada. Verifique a conexão com a API.</p> : filtrados.length === 0 ? <div className="p-10 text-center"><p className="font-bold">Nenhum lead encontrado.</p><p className="mt-1 text-sm text-suave">Ajuste a busca ou cadastre um novo contato.</p></div> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b-2 border-tinta bg-papel text-xs uppercase tracking-wide text-suave"><tr><th className="px-5 py-3">Contato</th><th className="px-4 py-3">Origem</th><th className="px-4 py-3">Etapa</th><th className="px-4 py-3">Criado em</th><th className="px-5 py-3 text-right">Ação</th></tr></thead>
                <tbody className="divide-y divide-tinta">
                  {visiveis.map((lead, i) => {
                    const id = idCampo(lead);
                    const status = statusLead(lead);
                    return <tr key={id ?? i} className="transition-colors hover:bg-papel">
                      <td className="px-5 py-4"><p className="font-bold">{nomeLead(lead)}</p><p className="mt-0.5 text-xs text-suave">{textoCampo(lead, ["email"], "Sem e-mail")} · {textoCampo(lead, ["telefone"], "Sem telefone")}</p></td>
                      <td className="px-4 py-4">{origemLead(lead)}</td>
                      <td className="px-4 py-4"><span className={`inline-flex px-2 py-1 text-xs font-bold ${classeStatus(status)}`}>{status}</span></td>
                      <td className="px-4 py-4 tabular-nums">{dataFormatada(dataLead(lead))}</td>
                      <td className="px-5 py-4 text-right"><button type="button" className="font-bold text-azul underline underline-offset-2" onClick={() => void abrirDetalhe(lead)}>Ver detalhes</button></td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-tinta p-4">
              <p className="text-xs text-suave">Mostrando {(paginaSegura - 1) * POR_PAGINA + 1}–{Math.min(paginaSegura * POR_PAGINA, filtrados.length)} de {filtrados.length} leads filtrados</p>
              <div className="flex items-center gap-2"><button type="button" className="botao-secundario text-xs" disabled={paginaSegura <= 1} onClick={() => setPagina((p) => Math.max(1, p - 1))}>Anterior</button><span className="text-xs tabular-nums">Página {paginaSegura} de {totalPaginas}</span><button type="button" className="botao-secundario text-xs" disabled={paginaSegura >= totalPaginas} onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}>Próxima</button></div>
            </div>
          </>
        )}
      </section>

      {modalNovo && <Modal titulo="Cadastrar lead" fechar={() => setModalNovo(false)}>
        {erro && <p role="alert" className="mb-4 border-2 border-escarlate bg-papel p-3 text-sm font-semibold text-escarlate">{erro}</p>}
        <form onSubmit={(e) => void criarLead(e)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="bloco-campo sm:col-span-2"><span>Nome completo *</span><input className="campo-crm" required maxLength={160} value={form.nome} onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))} /></label>
            <label className="bloco-campo"><span>E-mail *</span><input className="campo-crm" type="email" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></label>
            <label className="bloco-campo"><span>Telefone *</span><input className="campo-crm" type="tel" required value={form.telefone} onChange={(e) => setForm((f) => ({ ...f, telefone: e.target.value }))} /></label>
            <label className="bloco-campo"><span>Motivo de contato *</span><select className="campo-crm" required value={form.motivoId} onChange={(e) => setForm((f) => ({ ...f, motivoId: e.target.value }))}><option value="">Selecione</option>{motivos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></label>
            <label className="bloco-campo"><span>Origem *</span><select className="campo-crm" required value={form.origemId} onChange={(e) => setForm((f) => ({ ...f, origemId: e.target.value }))}><option value="">Selecione</option>{origens.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select></label>
            <label className="bloco-campo sm:col-span-2"><span>Descrição</span><textarea className="campo-crm min-h-24 resize-y" maxLength={10000} value={form.descricao} onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))} /></label>
          </div>
          {(motivos.length === 0 || origens.length === 0) && <p className="text-xs text-escarlate">Os motivos e origens não carregaram. Confira a aba Configurações antes de cadastrar.</p>}
          <div className="flex justify-end gap-2 border-t border-tinta pt-4"><button type="button" className="botao-secundario" onClick={() => setModalNovo(false)}>Cancelar</button><button type="submit" className="botao-principal" disabled={salvando || !motivos.length || !origens.length}>{salvando ? "Salvando…" : "Cadastrar lead"}</button></div>
        </form>
      </Modal>}

      {detalhe && <Modal titulo={editando ? "Editar lead" : "Detalhes do lead"} fechar={() => { setDetalhe(null); setSelecionado(null); setEditando(false); }} largo>
        {erro && <p role="alert" className="mb-4 border-2 border-escarlate bg-papel p-3 text-sm font-semibold text-escarlate">{erro}</p>}
        {carregandoDetalhe ? <p className="p-6 text-sm text-suave">Carregando informações…</p> : <>
          {!editando ? <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-2xl font-extrabold">{nomeLead(detalhe)}</h3><p className="mt-1 text-sm text-suave">{textoCampo(detalhe, ["email"], "Sem e-mail")} · {textoCampo(detalhe, ["telefone"], "Sem telefone")}</p></div><span className={`px-3 py-1 text-xs font-bold ${classeStatus(statusLead(detalhe))}`}>{statusLead(detalhe)}</span></div>
            <div className="grid gap-3 sm:grid-cols-2"><CampoLeitura rotulo="Origem" valor={origemLead(detalhe)} /><CampoLeitura rotulo="Motivo" valor={textoCampo(detalhe, ["motivo_nome", "motivo"])} /><CampoLeitura rotulo="Criado em" valor={dataFormatada(dataLead(detalhe))} /><CampoLeitura rotulo="Valor estimado" valor={numeroCampo(detalhe, ["valor_estimado", "valor", "valor_potencial"])?.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) ?? "Não informado"} /></div>
            <div><h4 className="font-bold">Descrição</h4><p className="mt-1 whitespace-pre-wrap border border-tinta bg-papel p-3 text-sm">{textoCampo(detalhe, ["descricao", "mensagem"], "Nenhuma descrição informada.")}</p></div>
            <div className="border-t border-tinta pt-4"><div className="flex items-center justify-between gap-3"><h4 className="font-bold">Histórico de atendimento</h4><span className="text-xs text-suave">{interacoes.length} registros</span></div>
              {carregandoInteracoes ? <p className="mt-3 text-sm text-suave">Carregando histórico…</p> : interacoes.length === 0 ? <p className="mt-3 text-sm text-suave">Nenhuma interação registrada para este lead.</p> : <ol className="mt-3 space-y-3 border-l-2 border-tinta pl-4">{interacoes.map((interacao, i) => <li key={idCampo(interacao) ?? i} className="relative"><span className="absolute -left-[1.42rem] top-1 h-3 w-3 rounded-full border-2 border-tinta bg-superficie" /><div className="flex flex-wrap items-baseline justify-between gap-2"><strong className="text-sm">{textoCampo(interacao, ["tipo", "canal", "titulo"], "Interação")}</strong><time className="text-xs text-suave">{dataFormatada(textoCampo(interacao, ["criado_em", "created_at", "data", "registrado_em"], ""))}</time></div><p className="mt-1 whitespace-pre-wrap text-sm text-suave">{textoCampo(interacao, ["descricao", "mensagem", "observacao", "conteudo"], "Sem descrição")}</p></li>)}</ol>}
            </div>
            {etapas.length > 0 && <div className="border-t border-tinta pt-4"><h4 className="font-bold">Mover para outra etapa</h4><div className="mt-2 flex flex-wrap gap-2"><select className="campo-crm min-w-0 flex-1" value={etapaSelecionada} onChange={(e) => setEtapaSelecionada(e.target.value)}><option value="">Selecione uma etapa</option>{etapas.map((etapa, i) => <option key={idCampo(etapa) ?? i} value={idCampo(etapa) ?? ""}>{textoCampo(etapa, ["nome", "titulo", "label"])}</option>)}</select><button type="button" className="botao-secundario" onClick={() => void alterarEtapa()} disabled={!etapaSelecionada || salvando}>Mover lead</button></div></div>}
            <div className="border-t border-tinta pt-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="font-bold">Arquivos</h4><p className="text-xs text-suave">Documentos e anexos associados a este contato.</p></div><label className="botao-secundario cursor-pointer text-xs">{enviandoArquivo ? "Enviando…" : "Anexar arquivo"}<input type="file" className="sr-only" disabled={enviandoArquivo} onChange={(e) => void anexarArquivo(e)} /></label></div>
              {carregandoArquivos ? <p className="mt-3 text-sm text-suave">Carregando arquivos…</p> : arquivos.length === 0 ? <p className="mt-3 text-sm text-suave">Nenhum arquivo anexado.</p> : <ul className="mt-3 space-y-2">{arquivos.map((arquivo, i) => { const url = textoCampo(arquivo, ["url", "download_url", "link"], ""); return <li key={idCampo(arquivo) ?? i} className="flex items-center justify-between gap-3 border border-tinta bg-papel p-2 text-sm"><span className="truncate">{textoCampo(arquivo, ["nome", "filename", "nome_arquivo"], `Arquivo ${i + 1}`)}</span>{url && <a className="shrink-0 font-bold text-azul underline" href={url} target="_blank" rel="noreferrer">Abrir</a>}</li>; })}</ul>}
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-t border-tinta pt-4"><button type="button" className="text-sm font-bold text-escarlate underline" onClick={() => void excluirLead()} disabled={salvando}>Excluir lead</button><button type="button" className="botao-principal" onClick={() => setEditando(true)}>Editar dados</button></div>
          </div> : <form onSubmit={(e) => void salvarEdicao(e)} className="space-y-4">
            <label className="bloco-campo"><span>Nome completo</span><input className="campo-crm" value={textoCampo(detalhe, ["nome_completo", "nome"], "")} onChange={(e) => editarCampo("nome_completo", e.target.value)} required /></label>
            <label className="bloco-campo"><span>E-mail</span><input className="campo-crm" type="email" value={textoCampo(detalhe, ["email"], "")} onChange={(e) => editarCampo("email", e.target.value)} required /></label>
            <label className="bloco-campo"><span>Telefone</span><input className="campo-crm" value={textoCampo(detalhe, ["telefone"], "")} onChange={(e) => editarCampo("telefone", e.target.value)} /></label>
            <label className="bloco-campo"><span>Descrição</span><textarea className="campo-crm min-h-28 resize-y" value={textoCampo(detalhe, ["descricao", "mensagem"], "")} onChange={(e) => editarCampo("descricao", e.target.value)} /></label>
            <div className="flex justify-end gap-2 border-t border-tinta pt-4"><button type="button" className="botao-secundario" onClick={() => { setEditando(false); setDetalhe(selecionado); }}>Cancelar</button><button type="submit" className="botao-principal" disabled={salvando}>{salvando ? "Salvando…" : "Salvar alterações"}</button></div>
          </form>}
        </>}
      </Modal>}
    </main>
  );
}

function Indicador({ titulo, valor }: { titulo: string; valor: number }) {
  return <div className="border-2 border-tinta bg-superficie p-4"><p className="text-xs text-suave">{titulo}</p><p className="largo mt-1 text-3xl font-extrabold tabular-nums">{valor.toLocaleString("pt-BR")}</p></div>;
}

function CampoLeitura({ rotulo, valor }: { rotulo: string; valor: string }) {
  return <div className="border border-tinta bg-papel p-3"><p className="text-xs text-suave">{rotulo}</p><p className="mt-1 break-words font-semibold">{valor}</p></div>;
}

function Modal({ titulo, fechar, children, largo = false }: { titulo: string; fechar: () => void; children: React.ReactNode; largo?: boolean }) {
  return <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-3 pt-8 sm:p-6 sm:pt-12" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) fechar(); }}>
    <section role="dialog" aria-modal="true" aria-label={titulo} className={`my-auto w-full border-2 border-tinta bg-superficie p-5 shadow-tinta md:p-7 ${largo ? "max-w-3xl" : "max-w-2xl"}`}>
      <div className="mb-5 flex items-center justify-between gap-3 border-b-2 border-tinta pb-4"><h2 className="largo text-2xl font-extrabold">{titulo}</h2><button type="button" className="border-2 border-tinta px-3 py-1 font-bold" onClick={fechar} aria-label="Fechar">×</button></div>
      {children}
    </section>
  </div>;
}
