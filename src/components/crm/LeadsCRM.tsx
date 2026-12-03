"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarCRM, extrairLista, idCampo, numeroCampo, textoCampo, type RegistroCRM } from "@/lib/crm-client";
import { useSessao } from "@/components/SessaoProvider";

type Opcao = { id: string; nome: string };
type FormLead = { nome: string; email: string; telefone: string; motivoId: string; origemId: string; descricao: string; responsavelId: string; valorEstimado: string };
const FORM_VAZIO: FormLead = { nome: "", email: "", telefone: "", motivoId: "", origemId: "", descricao: "", responsavelId: "", valorEstimado: "" };
const POR_PAGINA = 20;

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
function dataHoraFormatada(valor: string) {
  if (!valor) return "—";
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? valor : data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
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
  const { papel } = useSessao();
  const podeGerirResponsavel = papel === "admin" || papel === "coordenador";
  const podeExcluirLead = papel === "admin";
  const [leads, setLeads] = useState<RegistroCRM[]>([]);
  const [motivos, setMotivos] = useState<Opcao[]>([]);
  const [origens, setOrigens] = useState<Opcao[]>([]);
  const [etapas, setEtapas] = useState<RegistroCRM[]>([]);
  const [responsaveis, setResponsaveis] = useState<Opcao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [filtroResponsavel, setFiltroResponsavel] = useState("todos");
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const [pagina, setPagina] = useState(1);
  const [paginasApi, setPaginasApi] = useState(1);
  const [totalApi, setTotalApi] = useState(0);
  const [modalNovo, setModalNovo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [salvandoResponsavel, setSalvandoResponsavel] = useState(false);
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
  const [valorFechado, setValorFechado] = useState("");
  const [motivoPerda, setMotivoPerda] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    const query = new URLSearchParams({ page: String(pagina), per_page: String(POR_PAGINA), ordenar: "criado_em", direcao: "desc" });
    if (buscaAplicada.trim()) query.set("q", buscaAplicada.trim());
    if (filtroStatus !== "todos") query.set("etapa_id", filtroStatus);
    if (podeGerirResponsavel && filtroResponsavel === "sem_responsavel") query.set("sem_responsavel", "true");
    else if (podeGerirResponsavel && filtroResponsavel !== "todos") query.set("responsavel_id", filtroResponsavel);
    const [rLeads, rMotivos, rOrigens, rEtapas, rUsuarios] = await Promise.allSettled([
      chamarCRM(`/leads?${query.toString()}`),
      chamarCRM("/motivos-contato"),
      chamarCRM("/origens"),
      chamarCRM("/etapas"),
      chamarCRM("/usuarios/responsaveis"),
    ]);
    if (rLeads.status === "fulfilled") {
      const dados = rLeads.value as { total?: number; pages?: number; items?: unknown[] };
      setLeads(extrairLista(rLeads.value, ["leads"]));
      setTotalApi(Number(dados.total ?? 0));
      setPaginasApi(Math.max(1, Number(dados.pages ?? 1)));
    } else {
      setErro(rLeads.reason instanceof Error ? rLeads.reason.message : "Não foi possível carregar os leads.");
    }
    if (rMotivos.status === "fulfilled") setMotivos(opcoesDe(rMotivos.value, ["motivos", "motivos_contato"]));
    if (rOrigens.status === "fulfilled") setOrigens(opcoesDe(rOrigens.value, ["origens"]));
    if (rEtapas.status === "fulfilled") setEtapas(extrairLista(rEtapas.value, ["etapas"]));
    if (rUsuarios.status === "fulfilled") setResponsaveis(opcoesDe(rUsuarios.value, ["usuarios", "users"]));
    setCarregando(false);
  }, [pagina, buscaAplicada, filtroStatus, filtroResponsavel, podeGerirResponsavel]);

  useEffect(() => { void carregar(); }, [carregar]);

  const filtrados = leads;
  const totalPaginas = paginasApi;
  const paginaSegura = Math.min(pagina, totalPaginas);
  const visiveis = filtrados;
  const indicadores = useMemo(() => ({
    total: totalApi,
    abertos: leads.filter((l) => classificarStatus(statusLead(l)) === "aberto").length,
    ganhos: leads.filter((l) => classificarStatus(statusLead(l)) === "ganho").length,
    perdidos: leads.filter((l) => classificarStatus(statusLead(l)) === "perdido").length,
  }), [leads, totalApi]);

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
          ...(podeGerirResponsavel ? { responsavel_id: form.responsavelId ? Number(form.responsavelId) : null } : {}),
          valor_estimado: form.valorEstimado.trim() ? Number(form.valorEstimado.replace(",", ".")) : null,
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
    setEtapaSelecionada("");
    setValorFechado("");
    setMotivoPerda("");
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
      const contatoId = textoCampo(detalhe, ["contato_id"], "");
      if (!contatoId) throw new Error("A API não retornou o contato associado a este lead.");
      await chamarCRM(`/contatos/${encodeURIComponent(contatoId)}`, {
        method: "PATCH",
        body: JSON.stringify({
          nome_completo: textoCampo(detalhe, ["nome_completo", "nome"], ""),
          email: textoCampo(detalhe, ["email"], ""),
          telefone: textoCampo(detalhe, ["telefone"], ""),
        }),
      });
      await chamarCRM(`/leads/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          descricao: textoCampo(detalhe, ["descricao", "mensagem"], "") || null,
          responsavel_id: textoCampo(detalhe, ["responsavel_id"], "") ? Number(textoCampo(detalhe, ["responsavel_id"], "")) : null,
          valor_estimado: textoCampo(detalhe, ["valor_estimado"], "") ? Number(textoCampo(detalhe, ["valor_estimado"], "").replace(",", ".")) : null,
        }),
      });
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

  async function alterarResponsavelDetalhe(novoResponsavelId: string) {
    if (!detalhe || salvandoResponsavel) return;
    const id = idCampo(detalhe);
    if (!id) return;
    const atualResponsavel = textoCampo(detalhe, ["responsavel_id"], "");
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
      const usuario = responsaveis.find((item) => item.id === novoResponsavelId);
      const atualizado = {
        ...detalhe,
        responsavel_id: novoResponsavelId ? Number(novoResponsavelId) : null,
        responsavel: usuario?.nome ?? "Sem responsável",
      };
      setDetalhe(atualizado);
      setSelecionado(atualizado);
      setAviso(novoResponsavelId ? `Responsável alterado para ${atualizado.responsavel}.` : "Lead ficou sem responsável.");
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível atualizar o responsável.");
    } finally {
      setSalvandoResponsavel(false);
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
    const etapaDestino = etapas.find((etapa) => idCampo(etapa) === etapaSelecionada);
    const tipoDestino = textoCampo(etapaDestino ?? {}, ["tipo"], "aberto").toLowerCase();
    if (tipoDestino === "ganho" && !valorFechado.trim() && numeroCampo(detalhe, ["valor_fechado"]) === null) {
      setErro("Informe o valor fechado para mover o lead para uma etapa de ganho.");
      return;
    }
    if (tipoDestino === "perdido" && !motivoPerda.trim()) {
      setErro("Informe o motivo da perda para mover o lead para uma etapa perdida.");
      return;
    }
    setSalvando(true);
    try {
      await chamarCRM(`/leads/${encodeURIComponent(id)}/etapa`, {
        method: "POST",
        body: JSON.stringify({
          etapa_id: Number(etapaSelecionada),
          valor_fechado: valorFechado.trim() ? Number(valorFechado.replace(",", ".")) : null,
          motivo_perda: motivoPerda.trim() || null,
        }),
      });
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
    corpo.set("arquivos", arquivo);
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
        <Indicador titulo="Leads encontrados" valor={indicadores.total} />
        <Indicador titulo="Abertos nesta página" valor={indicadores.abertos} />
        <Indicador titulo="Ganhos nesta página" valor={indicadores.ganhos} />
        <Indicador titulo="Perdidos nesta página" valor={indicadores.perdidos} />
      </div>

      <section className="mt-7 border-2 border-tinta bg-superficie shadow-tinta">
        <div className="flex flex-col gap-3 border-b-2 border-tinta p-4 md:flex-row md:items-end md:justify-between md:p-5">
          <form className="flex min-w-0 flex-1 flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); setPagina(1); setBuscaAplicada(busca); }}>
            <label className="bloco-campo min-w-[14rem] flex-1"><span>Buscar leads</span><input className="campo-crm" type="search" placeholder="Nome, e-mail, telefone…" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
            <button type="submit" className="botao-secundario">Buscar</button>
          </form>
          <div className="grid w-full gap-3 sm:grid-cols-2 md:w-auto md:min-w-[24rem]">
            <label className="bloco-campo"><span>Etapa</span><select className="campo-crm" value={filtroStatus} onChange={(e) => { setFiltroStatus(e.target.value); setPagina(1); }}><option value="todos">Todas as etapas</option>{etapas.map((etapa, i) => <option key={idCampo(etapa) ?? i} value={idCampo(etapa) ?? ""}>{textoCampo(etapa, ["nome", "titulo", "label"], "Etapa")}</option>)}</select></label>
            {podeGerirResponsavel && <label className="bloco-campo"><span>Responsável</span><select className="campo-crm" value={filtroResponsavel} onChange={(e) => { setFiltroResponsavel(e.target.value); setPagina(1); }}><option value="todos">Toda a equipe</option><option value="sem_responsavel">Sem responsável</option>{responsaveis.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</select></label>}
          </div>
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
              <p className="text-xs text-suave">Mostrando {totalApi === 0 ? 0 : (paginaSegura - 1) * POR_PAGINA + 1}–{Math.min(paginaSegura * POR_PAGINA, totalApi)} de {totalApi} leads</p>
              <div className="flex items-center gap-2"><button type="button" className="botao-secundario text-xs" disabled={paginaSegura <= 1} onClick={() => setPagina((p) => Math.max(1, p - 1))}>Anterior</button><span className="text-xs tabular-nums">Página {paginaSegura} de {totalPaginas}</span><button type="button" className="botao-secundario text-xs" disabled={paginaSegura >= totalPaginas} onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}>Próxima</button></div>
            </div>
          </>
        )}
      </section>

      {modalNovo && <Modal titulo="Cadastrar lead" fechar={() => setModalNovo(false)}>
        {erro && <p role="alert" className="mb-4 border-2 border-escarlate bg-papel p-3 text-sm font-semibold text-escarlate">{erro}</p>}
        <form onSubmit={(e) => void criarLead(e)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="bloco-campo sm:col-span-2"><span>Nome completo *</span><input className="campo-crm" required maxLength={150} value={form.nome} onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))} /></label>
            <label className="bloco-campo"><span>E-mail *</span><input className="campo-crm" type="email" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></label>
            <label className="bloco-campo"><span>Telefone *</span><input className="campo-crm" type="tel" required value={form.telefone} onChange={(e) => setForm((f) => ({ ...f, telefone: e.target.value }))} /></label>
            <label className="bloco-campo"><span>Motivo de contato *</span><select className="campo-crm" required value={form.motivoId} onChange={(e) => setForm((f) => ({ ...f, motivoId: e.target.value }))}><option value="">Selecione</option>{motivos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></label>
            <label className="bloco-campo"><span>Origem *</span><select className="campo-crm" required value={form.origemId} onChange={(e) => setForm((f) => ({ ...f, origemId: e.target.value }))}><option value="">Selecione</option>{origens.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select></label>
            <label className="bloco-campo sm:col-span-2"><span>Descrição</span><textarea className="campo-crm min-h-24 resize-y" maxLength={10000} value={form.descricao} onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))} /></label>
            {podeGerirResponsavel ? <label className="bloco-campo"><span>Responsável (opcional)</span><select className="campo-crm" value={form.responsavelId} onChange={(e) => setForm((f) => ({ ...f, responsavelId: e.target.value }))}><option value="">Sem responsável</option>{responsaveis.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</select></label> : <p className="border border-tinta bg-papel p-3 text-sm sm:col-span-1">Este lead será atribuído automaticamente à sua carteira.</p>}
            <label className="bloco-campo"><span>Valor estimado (R$)</span><input className="campo-crm" type="number" min="0" step="0.01" value={form.valorEstimado} onChange={(e) => setForm((f) => ({ ...f, valorEstimado: e.target.value }))} placeholder="Opcional" /></label>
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
            <div className="grid gap-3 border-2 border-tinta bg-papel p-3 sm:grid-cols-[1fr_1.2fr] sm:items-end"><div><p className="text-xs font-bold uppercase tracking-wide text-suave">Responsável atual</p><p className="mt-1 font-bold">{textoCampo(detalhe, ["responsavel"], "Sem responsável")}</p></div>{podeGerirResponsavel && <label className="bloco-campo"><span>Alterar responsável</span><select className="campo-crm" value={textoCampo(detalhe, ["responsavel_id"], "")} disabled={salvandoResponsavel} onChange={(e) => void alterarResponsavelDetalhe(e.target.value)}><option value="">Sem responsável</option>{textoCampo(detalhe, ["responsavel_id"], "") && !responsaveis.some((r) => r.id === textoCampo(detalhe, ["responsavel_id"], "")) && <option value={textoCampo(detalhe, ["responsavel_id"], "")}>{textoCampo(detalhe, ["responsavel"], "Responsável inativo")} (inativo)</option>}{responsaveis.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</select><small className="text-xs text-suave">Toda transferência exige justificativa.</small></label>}</div>
            <div><h4 className="font-bold">Descrição</h4><p className="mt-1 whitespace-pre-wrap border border-tinta bg-papel p-3 text-sm">{textoCampo(detalhe, ["descricao", "mensagem"], "Nenhuma descrição informada.")}</p></div>
            <div className="border-t border-tinta pt-4"><div className="flex items-center justify-between gap-3"><h4 className="font-bold">Histórico de atendimento</h4><span className="text-xs text-suave">{interacoes.length} registros</span></div>
              {carregandoInteracoes ? <p className="mt-3 text-sm text-suave">Carregando histórico…</p> : interacoes.length === 0 ? <p className="mt-3 text-sm text-suave">Nenhuma interação registrada para este lead.</p> : <ol className="mt-3 space-y-3 border-l-2 border-tinta pl-4">{interacoes.map((interacao, i) => <li key={idCampo(interacao) ?? i} className="relative"><span className="absolute -left-[1.42rem] top-1 h-3 w-3 rounded-full border-2 border-tinta bg-superficie" /><div className="flex flex-wrap items-baseline justify-between gap-2"><strong className="text-sm">{textoCampo(interacao, ["tipo", "canal", "titulo"], "Interação")}</strong><time className="text-xs text-suave">{dataHoraFormatada(textoCampo(interacao, ["ocorrido_em", "criado_em", "created_at", "data", "registrado_em"], ""))}</time></div><p className="mt-1 whitespace-pre-wrap text-sm text-suave">{textoCampo(interacao, ["resumo", "descricao", "mensagem", "observacao", "conteudo"], "Sem descrição")}</p></li>)}</ol>}
            </div>
            {etapas.length > 0 && <div className="border-t border-tinta pt-4"><h4 className="font-bold">Mover para outra etapa</h4><div className="mt-2 flex flex-wrap gap-2"><select className="campo-crm min-w-0 flex-1" value={etapaSelecionada} onChange={(e) => { setEtapaSelecionada(e.target.value); setErro(null); }}><option value="">Selecione uma etapa</option>{etapas.map((etapa, i) => <option key={idCampo(etapa) ?? i} value={idCampo(etapa) ?? ""}>{textoCampo(etapa, ["nome", "titulo", "label"])}</option>)}</select><button type="button" className="botao-secundario" onClick={() => void alterarEtapa()} disabled={!etapaSelecionada || salvando}>Mover lead</button></div>{(() => { const destino = etapas.find((etapa) => idCampo(etapa) === etapaSelecionada); const tipo = textoCampo(destino ?? {}, ["tipo"], "").toLowerCase(); return <div className="mt-3 grid gap-3 sm:grid-cols-2">{tipo === "ganho" && <label className="bloco-campo"><span>Valor fechado (R$)</span><input className="campo-crm" type="number" min="0" step="0.01" value={valorFechado} onChange={(e) => setValorFechado(e.target.value)} placeholder={numeroCampo(detalhe, ["valor_fechado"])?.toString() ?? "Obrigatório"} /></label>}{tipo === "perdido" && <label className="bloco-campo sm:col-span-2"><span>Motivo da perda *</span><textarea className="campo-crm min-h-20" maxLength={255} value={motivoPerda} onChange={(e) => setMotivoPerda(e.target.value)} /></label>}</div>; })()}</div>}
            <div className="border-t border-tinta pt-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="font-bold">Arquivos</h4><p className="text-xs text-suave">Documentos e anexos associados a este contato.</p></div><label className="botao-secundario cursor-pointer text-xs">{enviandoArquivo ? "Enviando…" : "Anexar arquivo"}<input type="file" className="sr-only" disabled={enviandoArquivo} onChange={(e) => void anexarArquivo(e)} /></label></div>
              {carregandoArquivos ? <p className="mt-3 text-sm text-suave">Carregando arquivos…</p> : arquivos.length === 0 ? <p className="mt-3 text-sm text-suave">Nenhum arquivo anexado.</p> : <ul className="mt-3 space-y-2">{arquivos.map((arquivo, i) => { const arquivoId = idCampo(arquivo); return <li key={arquivoId ?? i} className="flex items-center justify-between gap-3 border border-tinta bg-papel p-2 text-sm"><span className="truncate">{textoCampo(arquivo, ["nome_original", "nome", "filename", "nome_arquivo"], `Arquivo ${i + 1}`)}</span>{arquivoId && <a className="shrink-0 font-bold text-azul underline" href={`/api/crm/arquivos/${encodeURIComponent(arquivoId)}/download`} download>Baixar</a>}</li>; })}</ul>}
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-t border-tinta pt-4">{podeExcluirLead && <button type="button" className="text-sm font-bold text-escarlate underline" onClick={() => void excluirLead()} disabled={salvando}>Excluir lead</button>}<button type="button" className="botao-principal" onClick={() => setEditando(true)}>Editar dados</button></div>
          </div> : <form onSubmit={(e) => void salvarEdicao(e)} className="space-y-4">
            <label className="bloco-campo"><span>Nome completo</span><input className="campo-crm" value={textoCampo(detalhe, ["nome_completo", "nome"], "")} onChange={(e) => editarCampo("nome_completo", e.target.value)} required /></label>
            <label className="bloco-campo"><span>E-mail</span><input className="campo-crm" type="email" value={textoCampo(detalhe, ["email"], "")} onChange={(e) => editarCampo("email", e.target.value)} required /></label>
            <label className="bloco-campo"><span>Telefone</span><input className="campo-crm" value={textoCampo(detalhe, ["telefone"], "")} onChange={(e) => editarCampo("telefone", e.target.value)} /></label>
            <label className="bloco-campo"><span>Descrição</span><textarea className="campo-crm min-h-28 resize-y" value={textoCampo(detalhe, ["descricao", "mensagem"], "")} onChange={(e) => editarCampo("descricao", e.target.value)} /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              {podeGerirResponsavel && <label className="bloco-campo"><span>Responsável</span><select className="campo-crm" value={textoCampo(detalhe, ["responsavel_id"], "")} onChange={(e) => editarCampo("responsavel_id", e.target.value)}><option value="">Sem responsável</option>{textoCampo(detalhe, ["responsavel_id"], "") && !responsaveis.some((r) => r.id === textoCampo(detalhe, ["responsavel_id"], "")) && <option value={textoCampo(detalhe, ["responsavel_id"], "")}>{textoCampo(detalhe, ["responsavel"], "Responsável inativo")} (inativo)</option>}{responsaveis.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</select></label>}
              <label className="bloco-campo"><span>Valor estimado (R$)</span><input className="campo-crm" type="number" min="0" step="0.01" value={textoCampo(detalhe, ["valor_estimado"], "")} onChange={(e) => editarCampo("valor_estimado", e.target.value)} /></label>
            </div>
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
