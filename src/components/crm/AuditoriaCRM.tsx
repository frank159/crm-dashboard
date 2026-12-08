"use client";

import { useCallback, useEffect, useState } from "react";
import { chamarCRM, type RegistroCRM } from "@/lib/crm-client";

type ResultadoAuditoria = { items?: RegistroCRM[]; total?: number; page?: number; per_page?: number; pages?: number };
const POR_PAGINA = 50;

function dataHora(valor: unknown) {
  if (!valor) return "—";
  const d = new Date(String(valor));
  return Number.isNaN(d.getTime()) ? String(valor) : d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "medium" });
}
function valorJson(valor: unknown) {
  if (valor === null || valor === undefined || valor === "") return "—";
  if (typeof valor === "string") return valor;
  try { return JSON.stringify(valor, null, 2); } catch { return String(valor); }
}
function texto(valor: unknown, fallback = "—") { return typeof valor === "string" || typeof valor === "number" ? String(valor) : fallback; }

export function AuditoriaCRM() {
  const [registros, setRegistros] = useState<RegistroCRM[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [paginas, setPaginas] = useState(1);
  const [entidade, setEntidade] = useState("");
  const [entidadeId, setEntidadeId] = useState("");
  const [atorId, setAtorId] = useState("");
  const [acao, setAcao] = useState("");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async (p = pagina, filtros?: { entidade: string; entidadeId: string; atorId: string; acao: string; de: string; ate: string }) => {
    setCarregando(true); setErro(null);
    const f = filtros ?? { entidade, entidadeId, atorId, acao, de, ate };
    const q = new URLSearchParams({ page: String(p), per_page: String(POR_PAGINA) });
    if (f.entidade.trim()) q.set("entidade", f.entidade.trim());
    if (f.entidadeId.trim()) q.set("entidade_id", f.entidadeId.trim());
    if (f.atorId.trim()) q.set("ator_id", f.atorId.trim());
    if (f.acao.trim()) q.set("acao", f.acao.trim());
    if (f.de) q.set("de", f.de);
    if (f.ate) q.set("ate", f.ate);
    try {
      const r = await chamarCRM<ResultadoAuditoria>(`/auditoria?${q.toString()}`);
      setRegistros(Array.isArray(r.items) ? r.items : []);
      setTotal(Number(r.total ?? 0));
      setPagina(Number(r.page ?? p));
      setPaginas(Math.max(1, Number(r.pages ?? 1)));
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível consultar a auditoria."); }
    finally { setCarregando(false); }
  }, [pagina, entidade, entidadeId, atorId, acao, de, ate]);

  useEffect(() => { void carregar(1); }, []);

  function filtrar(evento: React.FormEvent<HTMLFormElement>) { evento.preventDefault(); void carregar(1); }
  function limpar() {
    const vazios = { entidade: "", entidadeId: "", atorId: "", acao: "", de: "", ate: "" };
    setEntidade(""); setEntidadeId(""); setAtorId(""); setAcao(""); setDe(""); setAte(""); setPagina(1);
    void carregar(1, vazios);
  }

  return <main className="mx-auto max-w-7xl px-5 py-8 md:px-10 md:py-12">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-suave">Governança e segurança</p><h1 className="largo mt-1 text-4xl font-extrabold md:text-5xl">Auditoria do CRM</h1><p className="mt-2 max-w-3xl text-sm text-suave">Registro cronológico de acessos e alterações sensíveis, com responsável pela ação, valores anteriores e novos e justificativa quando informada.</p></div><span className="border-2 border-tinta px-3 py-2 text-sm font-bold tabular-nums">{total.toLocaleString("pt-BR")} eventos</span></header>
    <form onSubmit={filtrar} className="mt-7 grid gap-3 border-2 border-tinta bg-superficie p-4 md:grid-cols-3 xl:grid-cols-6">
      <label className="bloco-campo"><span>Entidade</span><select className="campo-crm" value={entidade} onChange={e => setEntidade(e.target.value)}><option value="">Todas</option><option value="lead">Lead</option><option value="contato">Contato</option><option value="usuario">Usuário</option><option value="origens">Origem</option><option value="motivos_contato">Motivo</option><option value="investimento">Investimento</option><option value="autenticacao">Autenticação</option></select></label>
      <label className="bloco-campo"><span>ID da entidade</span><input className="campo-crm" value={entidadeId} onChange={e => setEntidadeId(e.target.value)} placeholder="Ex.: 125" /></label>
      <label className="bloco-campo"><span>ID do colaborador</span><input className="campo-crm" inputMode="numeric" value={atorId} onChange={e => setAtorId(e.target.value)} placeholder="Ex.: 4" /></label>
      <label className="bloco-campo"><span>Ação</span><input className="campo-crm" value={acao} onChange={e => setAcao(e.target.value)} placeholder="Ex.: transferir_responsavel" /></label>
      <label className="bloco-campo"><span>De</span><input className="campo-crm" type="date" value={de} onChange={e => setDe(e.target.value)} /></label>
      <label className="bloco-campo"><span>Até</span><input className="campo-crm" type="date" value={ate} onChange={e => setAte(e.target.value)} /></label>
      <div className="flex gap-2 md:col-span-3 xl:col-span-6"><button type="submit" className="botao-principal" disabled={carregando}>Aplicar filtros</button><button type="button" className="botao-secundario" onClick={limpar}>Limpar</button></div>
    </form>
    {erro && <p role="alert" className="mt-5 border-2 border-escarlate p-4 text-sm text-escarlate">{erro}</p>}
    <section className="mt-7 border-2 border-tinta bg-superficie">
      <div className="flex flex-wrap justify-between gap-2 border-b-2 border-tinta p-4"><h2 className="largo text-xl font-extrabold">Eventos registrados</h2><span className="text-xs text-suave">Mais recentes primeiro · página {pagina} de {paginas}</span></div>
      {carregando ? <p className="p-7 text-sm text-suave">Carregando trilha de auditoria…</p> : registros.length === 0 ? <p className="p-7 text-center text-sm text-suave">Nenhum evento encontrado para os filtros selecionados.</p> : <div className="divide-y divide-tinta">{registros.map((r, i) => <article key={texto(r.id, String(i))} className="p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-bold">{texto(r.acao, "Ação")}</p><p className="mt-1 text-xs text-suave">{texto(r.ator_nome, "Sistema")} · {texto(r.ator_papel, "sistema")} · {dataHora(r.criado_em)}</p></div><span className="border border-tinta px-2 py-1 text-xs font-semibold">{texto(r.entidade)} #{texto(r.entidade_id)}</span></div>
        {Boolean(r.justificativa) && <p className="mt-3 border-l-2 border-tinta pl-3 text-sm"><strong>Justificativa: </strong>{texto(r.justificativa)}</p>}
        {(r.antes_json !== null && r.antes_json !== undefined || r.depois_json !== null && r.depois_json !== undefined) && <div className="mt-3 grid gap-3 md:grid-cols-2">{r.antes_json !== null && r.antes_json !== undefined && <details className="min-w-0 border border-tinta bg-papel p-3"><summary className="cursor-pointer text-sm font-bold">Antes</summary><pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs">{valorJson(r.antes_json)}</pre></details>}{r.depois_json !== null && r.depois_json !== undefined && <details className="min-w-0 border border-tinta bg-papel p-3"><summary className="cursor-pointer text-sm font-bold">Depois</summary><pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs">{valorJson(r.depois_json)}</pre></details>}</div>}
      </article>)}</div>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-tinta p-4"><span className="text-xs text-suave">Exibindo {registros.length} de {total.toLocaleString("pt-BR")} eventos</span><div className="flex gap-2"><button type="button" className="botao-secundario text-xs" disabled={pagina <= 1 || carregando} onClick={() => void carregar(pagina - 1)}>Anterior</button><button type="button" className="botao-secundario text-xs" disabled={pagina >= paginas || carregando} onClick={() => void carregar(pagina + 1)}>Próxima</button></div></div>
    </section>
    <p className="mt-4 text-xs text-suave">A consulta é somente leitura. A retenção, cópia externa e proteção contra alteração direta no banco devem ser definidas na política de segurança da empresa.</p>
  </main>;
}
