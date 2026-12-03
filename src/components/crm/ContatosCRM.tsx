"use client";

import { useCallback, useEffect, useState } from "react";
import { chamarCRM, extrairLista, idCampo, textoCampo, type RegistroCRM } from "@/lib/crm-client";
import { useSessao } from "@/components/SessaoProvider";

type Contato = RegistroCRM & { id: number; nome_completo: string; email: string; telefone: string; total_leads?: number };
type DetalheContato = Contato & { leads?: RegistroCRM[] };
const POR_PAGINA = 20;

function moeda(valor: unknown) {
  const n = typeof valor === "number" ? valor : Number(valor ?? 0);
  return Number.isFinite(n) ? n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—";
}
function dataBR(valor: unknown) {
  if (!valor) return "—";
  const d = new Date(String(valor));
  return Number.isNaN(d.getTime()) ? String(valor) : d.toLocaleDateString("pt-BR");
}

export function ContatosCRM() {
  const { papel } = useSessao();
  const podeExcluirContato = papel === "admin";
  const [contatos, setContatos] = useState<Contato[]>([]);
  const [busca, setBusca] = useState("");
  const [termo, setTermo] = useState("");
  const [pagina, setPagina] = useState(1);
  const [paginas, setPaginas] = useState(1);
  const [total, setTotal] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [selecionado, setSelecionado] = useState<DetalheContato | null>(null);
  const [carregandoDetalhe, setCarregandoDetalhe] = useState(false);
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState({ nome_completo: "", email: "", telefone: "" });

  const carregar = useCallback(async (p = pagina, q = termo) => {
    setCarregando(true);
    setErro(null);
    try {
      const query = new URLSearchParams({ page: String(p), per_page: String(POR_PAGINA) });
      if (q.trim()) query.set("q", q.trim());
      const resposta = await chamarCRM<Record<string, unknown>>(`/contatos?${query.toString()}`);
      setContatos(extrairLista<Contato>(resposta, ["contatos"]));
      setTotal(Number(resposta.total ?? 0));
      setPaginas(Math.max(1, Number(resposta.pages ?? 1)));
      setPagina(Number(resposta.page ?? p));
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível carregar os contatos.");
    } finally {
      setCarregando(false);
    }
  }, [pagina, termo]);

  useEffect(() => { void carregar(1, ""); }, []); // primeira carga

  async function pesquisar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setTermo(busca.trim());
    setPagina(1);
    await carregar(1, busca.trim());
  }

  async function abrirContato(contato: Contato) {
    const id = idCampo(contato);
    if (!id) return;
    setCarregandoDetalhe(true);
    setErro(null);
    setEditando(false);
    setSelecionado(contato);
    try {
      const detalhe = await chamarCRM<DetalheContato>(`/contatos/${encodeURIComponent(id)}`);
      setSelecionado(detalhe);
      setForm({
        nome_completo: String(detalhe.nome_completo ?? ""),
        email: String(detalhe.email ?? ""),
        telefone: String(detalhe.telefone ?? ""),
      });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível carregar o contato.");
    } finally {
      setCarregandoDetalhe(false);
    }
  }

  async function salvarContato(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!selecionado || salvando) return;
    const id = idCampo(selecionado);
    if (!id) return;
    setSalvando(true);
    setErro(null);
    try {
      await chamarCRM(`/contatos/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({
        nome_completo: form.nome_completo.trim(), email: form.email.trim().toLowerCase(), telefone: form.telefone.trim(),
      }) });
      setAviso("Contato atualizado.");
      setEditando(false);
      await abrirContato({ ...selecionado, ...form });
      await carregar(pagina, termo);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível atualizar o contato.");
    } finally {
      setSalvando(false);
    }
  }

  async function excluirContato() {
    if (!selecionado) return;
    const id = idCampo(selecionado);
    if (!id) return;
    const nome = textoCampo(selecionado, ["nome_completo"], "este contato");
    const confirmado = window.confirm(`Excluir ${nome} e TODOS os leads, anexos, interações e históricos ligados a esse contato? Esta ação é definitiva e atende ao direito de eliminação da LGPD.`);
    if (!confirmado) return;
    setSalvando(true);
    setErro(null);
    try {
      await chamarCRM(`/contatos/${encodeURIComponent(id)}`, { method: "DELETE" });
      setSelecionado(null);
      setAviso("Contato e dados associados excluídos.");
      await carregar(pagina, termo);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível excluir o contato.");
    } finally {
      setSalvando(false);
    }
  }

  const primeiraLinha = total === 0 ? 0 : (pagina - 1) * POR_PAGINA + 1;
  const ultimaLinha = Math.min(pagina * POR_PAGINA, total);

  return (
    <main className="mx-auto max-w-6xl px-5 py-8 md:px-10 md:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-suave">Base de relacionamento</p>
          <h1 className="largo mt-1 text-4xl font-extrabold md:text-5xl">Contatos</h1>
          <p className="mt-2 max-w-2xl text-suave">Uma pessoa pode ter mais de um lead. Consulte os dados cadastrais e o histórico comercial sem perder a relação entre eles.</p>
        </div>
        <div className="border-2 border-tinta bg-superficie px-4 py-3"><p className="text-xs text-suave">Contatos encontrados</p><p className="largo text-2xl font-extrabold tabular-nums">{total.toLocaleString("pt-BR")}</p></div>
      </header>

      {(aviso || erro) && <div className={`mt-6 border-2 p-3 text-sm font-semibold ${erro ? "border-escarlate text-escarlate" : "border-verde text-verde"}`} role={erro ? "alert" : "status"}>{erro ?? aviso}<button className="float-right underline" onClick={() => { setErro(null); setAviso(null); }} type="button">Fechar</button></div>}

      <form onSubmit={(e) => void pesquisar(e)} className="mt-8 flex flex-wrap gap-3 border-2 border-tinta bg-superficie p-4">
        <label className="bloco-campo min-w-[min(100%,18rem)] flex-1"><span>Buscar por nome, e-mail ou telefone</span><input className="campo-crm" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Digite para pesquisar…" /></label>
        <div className="flex items-end gap-2"><button className="botao-principal" type="submit">Buscar</button><button className="botao-secundario" type="button" onClick={() => { setBusca(""); setTermo(""); setPagina(1); void carregar(1, ""); }}>Limpar</button></div>
      </form>

      <section className="mt-5 overflow-hidden border-2 border-tinta bg-superficie">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-tinta p-4"><h2 className="largo text-xl font-extrabold">Pessoas cadastradas</h2><span className="text-xs text-suave">{primeiraLinha}–{ultimaLinha} de {total}</span></div>
        {carregando ? <div className="p-8 text-center text-sm text-suave">Carregando contatos…</div> : contatos.length === 0 ? <div className="p-8 text-center"><p className="font-bold">Nenhum contato encontrado.</p><p className="mt-1 text-sm text-suave">Altere o termo de busca ou aguarde novos leads.</p></div> : <div className="divide-y divide-tinta">
          {contatos.map((contato) => <button key={contato.id} type="button" onClick={() => void abrirContato(contato)} className="grid w-full gap-2 p-4 text-left transition-colors hover:bg-papel md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_minmax(0,1fr)_8rem] md:items-center">
            <span className="min-w-0"><strong className="block truncate">{contato.nome_completo}</strong><small className="block truncate text-suave">{contato.email}</small></span>
            <span className="text-sm">{contato.telefone || "Telefone não informado"}</span>
            <span className="text-sm text-suave">Desde {dataBR(contato.criado_em)}</span>
            <span className="inline-flex w-fit items-center border border-tinta px-2 py-1 text-xs font-bold">{Number(contato.total_leads ?? 0)} lead(s)</span>
          </button>)}
        </div>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-tinta p-4">
          <span className="text-sm text-suave">Página {pagina} de {paginas}</span>
          <div className="flex gap-2"><button type="button" className="botao-secundario" disabled={pagina <= 1 || carregando} onClick={() => { const p = pagina - 1; setPagina(p); void carregar(p, termo); }}>Anterior</button><button type="button" className="botao-secundario" disabled={pagina >= paginas || carregando} onClick={() => { const p = pagina + 1; setPagina(p); void carregar(p, termo); }}>Próxima</button></div>
        </div>
      </section>

      {selecionado && <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-3 pt-8 sm:p-6 sm:pt-12" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelecionado(null); }}>
        <section role="dialog" aria-modal="true" aria-label="Detalhe do contato" className="my-auto w-full max-w-3xl border-2 border-tinta bg-superficie p-5 shadow-tinta md:p-7">
          <div className="mb-5 flex items-center justify-between gap-3 border-b-2 border-tinta pb-4"><div><p className="text-xs font-bold uppercase tracking-wider text-suave">Ficha de relacionamento</p><h2 className="largo text-2xl font-extrabold">{selecionado.nome_completo}</h2></div><button type="button" className="border-2 border-tinta px-3 py-1 font-bold" onClick={() => setSelecionado(null)} aria-label="Fechar">×</button></div>
          {carregandoDetalhe ? <p className="py-8 text-center text-sm text-suave">Carregando detalhes e leads…</p> : <>
            {editando ? <form onSubmit={(e) => void salvarContato(e)} className="grid gap-3 sm:grid-cols-2">
              <label className="bloco-campo sm:col-span-2"><span>Nome completo</span><input className="campo-crm" required minLength={2} maxLength={150} value={form.nome_completo} onChange={(e) => setForm((f) => ({ ...f, nome_completo: e.target.value }))} /></label>
              <label className="bloco-campo"><span>E-mail</span><input className="campo-crm" required type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></label>
              <label className="bloco-campo"><span>Telefone</span><input className="campo-crm" required value={form.telefone} onChange={(e) => setForm((f) => ({ ...f, telefone: e.target.value }))} /></label>
              <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="botao-secundario" onClick={() => setEditando(false)}>Cancelar</button><button type="submit" className="botao-principal" disabled={salvando}>{salvando ? "Salvando…" : "Salvar contato"}</button></div>
            </form> : <div className="grid gap-3 sm:grid-cols-3">
              <Campo rotulo="E-mail" valor={selecionado.email} /><Campo rotulo="Telefone" valor={selecionado.telefone} /><Campo rotulo="Cadastrado em" valor={dataBR(selecionado.criado_em)} />
              <div className="flex flex-wrap gap-2 sm:col-span-3"><button type="button" className="botao-secundario" onClick={() => setEditando(true)}>Editar dados</button>{podeExcluirContato && <button type="button" className="botao-secundario border-escarlate text-escarlate" onClick={() => void excluirContato()} disabled={salvando}>Excluir contato e dados vinculados</button>}</div>
            </div>}
            <div className="mt-7 border-t-2 border-tinta pt-5"><div className="flex flex-wrap items-end justify-between gap-2"><h3 className="largo text-xl font-extrabold">Histórico de oportunidades</h3><span className="text-sm text-suave">{selecionado.leads?.length ?? 0} lead(s)</span></div>
              {!selecionado.leads?.length ? <p className="mt-4 text-sm text-suave">Este contato ainda não possui leads vinculados.</p> : <div className="mt-3 divide-y divide-tinta">{selecionado.leads.map((lead, i) => <div key={idCampo(lead) ?? i} className="grid gap-2 py-3 sm:grid-cols-[1fr_1fr_auto] sm:items-center"><div><strong className="block">Lead #{textoCampo(lead, ["id", "lead_id"], "—")}</strong><small className="text-suave">{dataBR(lead.criado_em)} · {textoCampo(lead, ["origem"], "Origem não informada")}</small></div><div><span className="text-sm">{textoCampo(lead, ["motivo"], "Motivo não informado")}</span><small className="block text-suave">{textoCampo(lead, ["etapa"], "Etapa não informada")}</small></div><div className="text-sm font-bold tabular-nums">{moeda(lead.valor_fechado ?? lead.valor_estimado)}</div></div>)}</div>}
            </div>
          </>}
        </section>
      </div>}
    </main>
  );
}

function Campo({ rotulo, valor }: { rotulo: string; valor: string }) { return <div className="border border-tinta bg-papel p-3"><p className="text-xs text-suave">{rotulo}</p><p className="mt-1 break-words font-semibold">{valor || "—"}</p></div>; }
