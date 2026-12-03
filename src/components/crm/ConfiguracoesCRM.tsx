"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarCRM, extrairLista, idCampo, ativoCampo, textoCampo, type RegistroCRM } from "@/lib/crm-client";
import { PALETAS, type CoresCRM } from "@/lib/personalizacao";
import { usePersonalizacao } from "@/components/PersonalizacaoProvider";

type EstadoSecao<T> = { itens: T[]; erro: string | null; carregando: boolean };
const vazio = <T,>(): EstadoSecao<T> => ({ itens: [], erro: null, carregando: true });
const CAMPOS_COR: { chave: keyof CoresCRM; nome: string; ajuda: string }[] = [
  { chave: "papel", nome: "Fundo da página", ajuda: "Fundo geral do painel" },
  { chave: "superficie", nome: "Superfície", ajuda: "Cartões, tabelas e campos" },
  { chave: "tinta", nome: "Texto e contornos", ajuda: "Texto principal e bordas" },
  { chave: "suave", nome: "Texto secundário", ajuda: "Descrições e informações auxiliares" },
  { chave: "destaque", nome: "Cor de destaque", ajuda: "Ações principais e alertas" },
  { chave: "azul", nome: "Links e foco", ajuda: "Foco de teclado e links" },
  { chave: "verde", nome: "Indicadores positivos", ajuda: "Ganhos e conversões" },
];

function NomeOpcao({ item }: { item: RegistroCRM }) {
  return <span>{textoCampo(item, ["nome", "titulo", "descricao", "label", "name"], "Sem nome")}</span>;
}

export function ConfiguracoesCRM() {
  const { personalizacao, atualizar, restaurar } = usePersonalizacao();
  const [motivos, setMotivos] = useState<EstadoSecao<RegistroCRM>>(vazio);
  const [origens, setOrigens] = useState<EstadoSecao<RegistroCRM>>(vazio);
  const [usuarios, setUsuarios] = useState<EstadoSecao<RegistroCRM>>(vazio);
  const [etapas, setEtapas] = useState<EstadoSecao<RegistroCRM>>(vazio);
  const [atualizadoEm, setAtualizadoEm] = useState<string | null>(null);
  const [alterandoUsuario, setAlterandoUsuario] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setMotivos((v) => ({ ...v, carregando: true, erro: null }));
    setOrigens((v) => ({ ...v, carregando: true, erro: null }));
    setUsuarios((v) => ({ ...v, carregando: true, erro: null }));
    setEtapas((v) => ({ ...v, carregando: true, erro: null }));

    const [rMotivos, rOrigens, rUsuarios, rEtapas] = await Promise.allSettled([
      chamarCRM("/motivos-contato"),
      chamarCRM("/origens"),
      chamarCRM("/usuarios"),
      chamarCRM("/etapas"),
    ]);

    setMotivos(rMotivos.status === "fulfilled"
      ? { itens: extrairLista(rMotivos.value, ["motivos", "motivos_contato"]), erro: null, carregando: false }
      : { itens: [], erro: rMotivos.reason instanceof Error ? rMotivos.reason.message : "Não foi possível carregar os motivos.", carregando: false });
    setOrigens(rOrigens.status === "fulfilled"
      ? { itens: extrairLista(rOrigens.value, ["origens"]), erro: null, carregando: false }
      : { itens: [], erro: rOrigens.reason instanceof Error ? rOrigens.reason.message : "Não foi possível carregar as origens.", carregando: false });
    setUsuarios(rUsuarios.status === "fulfilled"
      ? { itens: extrairLista(rUsuarios.value, ["usuarios", "users"]), erro: null, carregando: false }
      : { itens: [], erro: rUsuarios.reason instanceof Error ? rUsuarios.reason.message : "Não foi possível carregar os usuários.", carregando: false });
    setEtapas(rEtapas.status === "fulfilled"
      ? { itens: extrairLista(rEtapas.value, ["etapas"]), erro: null, carregando: false }
      : { itens: [], erro: rEtapas.reason instanceof Error ? rEtapas.reason.message : "Não foi possível carregar as etapas.", carregando: false });
    setAtualizadoEm(new Date().toISOString());
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  const contagemUsuarios = useMemo(() => ({
    ativos: usuarios.itens.filter((u) => ativoCampo(u) === true).length,
    inativos: usuarios.itens.filter((u) => ativoCampo(u) === false).length,
  }), [usuarios.itens]);

  async function alternarUsuario(usuario: RegistroCRM) {
    const id = idCampo(usuario);
    const ativo = ativoCampo(usuario);
    if (!id || ativo === null) return;
    const nome = textoCampo(usuario, ["nome", "name", "email"], `usuário ${id}`);
    const acao = ativo ? "desativar" : "ativar";
    if (!window.confirm(`Deseja ${acao} ${nome}?`)) return;
    setAlterandoUsuario(id);
    setErro(null);
    setMensagem(null);
    try {
      await chamarCRM(`/usuarios/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ ativo: !ativo }) });
      setUsuarios((atual) => ({ ...atual, itens: atual.itens.map((u) => idCampo(u) === id ? { ...u, ativo: !ativo } : u) }));
      setMensagem(`${nome} ${ativo ? "desativado" : "ativado"} com sucesso.`);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível alterar o usuário.");
    } finally {
      setAlterandoUsuario(null);
    }
  }

  async function selecionarImagem(evento: React.ChangeEvent<HTMLInputElement>, campo: "logo" | "imagemLogin") {
    const arquivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!arquivo) return;
    if (!/^image\/(png|jpeg|webp)$/.test(arquivo.type)) {
      setErro("Use uma imagem PNG, JPG ou WebP.");
      return;
    }
    if (arquivo.size > 1024 * 1024) {
      setErro("A imagem deve ter no máximo 1 MB para caber nas configurações deste navegador.");
      return;
    }
    const leitor = new FileReader();
    leitor.onload = () => {
      if (typeof leitor.result === "string") {
        atualizar(campo === "logo" ? { logo: leitor.result } : { imagemLogin: leitor.result });
        setErro(null);
        setMensagem(campo === "logo" ? "Logotipo atualizado." : "Imagem da tela de login atualizada.");
      }
    };
    leitor.onerror = () => setErro("Não foi possível ler essa imagem.");
    leitor.readAsDataURL(arquivo);
  }

  const dataAtualizacao = atualizadoEm
    ? new Date(atualizadoEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <main className="mx-auto max-w-6xl px-5 py-8 md:px-10 md:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-suave">Administração do espaço</p>
          <h1 className="largo mt-1 text-4xl font-extrabold md:text-5xl">Configurações</h1>
          <p className="mt-2 max-w-2xl text-suave">Gerencie cadastros do CRM e personalize a identidade visual apresentada à sua equipe.</p>
        </div>
        <button type="button" onClick={() => void carregar()} className="botao-secundario" disabled={[motivos, origens, usuarios, etapas].some((s) => s.carregando)}>
          Atualizar dados da API
        </button>
      </div>

      {(mensagem || erro) && (
        <div className={`mt-6 border-2 p-3 text-sm font-semibold ${erro ? "border-escarlate bg-superficie text-escarlate" : "border-verde bg-superficie text-verde"}`} role={erro ? "alert" : "status"}>
          {erro ?? mensagem}
          <button type="button" className="float-right ml-4 underline" onClick={() => { setErro(null); setMensagem(null); }}>Fechar</button>
        </div>
      )}

      <section className="mt-8 border-2 border-tinta bg-superficie p-5 shadow-tinta md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-suave">Identidade visual</p>
            <h2 className="largo mt-1 text-2xl font-extrabold">Personalização do CRM</h2>
            <p className="mt-1 max-w-2xl text-sm text-suave">As alterações são salvas neste navegador e aparecem também na tela de login deste dispositivo.</p>
          </div>
          <button type="button" className="botao-secundario" onClick={() => { if (window.confirm("Restaurar a identidade visual padrão?")) { restaurar(); setMensagem("Personalização restaurada."); } }}>Restaurar padrão</button>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.85fr)]">
          <div className="space-y-5">
            <label className="bloco-campo">
              <span>Nome exibido no CRM</span>
              <input className="campo-crm" maxLength={48} value={personalizacao.nome} onChange={(e) => atualizar({ nome: e.target.value })} placeholder="Nome da empresa" />
            </label>
            <label className="bloco-campo">
              <span>Mensagem da tela de login</span>
              <textarea className="campo-crm min-h-24 resize-y" maxLength={180} value={personalizacao.mensagemLogin} onChange={(e) => atualizar({ mensagemLogin: e.target.value })} />
            </label>
            <div>
              <h3 className="font-bold">Paletas prontas</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {PALETAS.map((paleta) => (
                  <button key={paleta.nome} type="button" onClick={() => atualizar({ cores: { ...paleta.cores } })} className="flex items-center gap-2 border-2 border-tinta bg-papel px-3 py-2 text-sm font-semibold hover:-translate-y-0.5">
                    <span className="flex gap-0.5" aria-hidden="true">{[paleta.cores.papel, paleta.cores.destaque, paleta.cores.azul].map((cor) => <i key={cor} className="h-4 w-4 border border-tinta" style={{ backgroundColor: cor }} />)}</span>
                    {paleta.nome}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="border-2 border-tinta bg-papel p-4">
            <h3 className="font-bold">Prévia da identidade</h3>
            <div className="mt-3 overflow-hidden border-2" style={{ borderColor: personalizacao.cores.tinta, backgroundColor: personalizacao.cores.papel, color: personalizacao.cores.tinta }}>
              <div className="flex items-center justify-between p-3" style={{ backgroundColor: personalizacao.cores.destaque, color: "#FFFFFF" }}>
                <strong className="truncate">{personalizacao.nome || "Seu CRM"}</strong><span className="text-xs">Menu</span>
              </div>
              <div className="p-4">
                <p className="text-xs" style={{ color: personalizacao.cores.suave }}>VISÃO GERAL</p>
                <p className="mt-1 text-xl font-extrabold">Olá, equipe!</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="p-3" style={{ backgroundColor: personalizacao.cores.superficie }}><small>Leads</small><strong className="block text-xl">128</strong></div>
                  <div className="p-3" style={{ backgroundColor: personalizacao.cores.superficie }}><small>Conversão</small><strong className="block text-xl" style={{ color: personalizacao.cores.verde }}>24%</strong></div>
                </div>
                <span className="mt-3 inline-block px-3 py-2 text-xs font-bold" style={{ backgroundColor: personalizacao.cores.azul, color: "#FFFFFF" }}>Ação de exemplo</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-7 border-t-2 border-tinta pt-5">
          <h3 className="font-bold">Cores personalizadas</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {CAMPOS_COR.map((campo) => (
              <label key={campo.chave} className="flex items-center gap-3 border border-tinta bg-papel p-3">
                <input type="color" value={personalizacao.cores[campo.chave]} onChange={(e) => atualizar({ cores: { [campo.chave]: e.target.value } })} className="h-10 w-12 cursor-pointer border-0 bg-transparent p-0" aria-label={campo.nome} />
                <span className="min-w-0"><strong className="block text-sm">{campo.nome}</strong><small className="block text-xs text-suave">{campo.ajuda} · {personalizacao.cores[campo.chave]}</small></span>
              </label>
            ))}
          </div>
        </div>

        <div className="mt-7 grid gap-5 border-t-2 border-tinta pt-5 md:grid-cols-2">
          <div>
            <h3 className="font-bold">Logotipo</h3>
            <p className="mt-1 text-sm text-suave">PNG, JPG ou WebP de até 1 MB. Aparece no menu e na tela de login.</p>
            <div className="mt-3 flex min-h-24 items-center justify-between gap-3 border-2 border-dashed border-tinta bg-papel p-3">
              {personalizacao.logo ? <img src={personalizacao.logo} alt="Prévia do logotipo" className="max-h-16 max-w-[180px] object-contain" /> : <span className="text-sm text-suave">Nenhum logotipo enviado</span>}
              <div className="flex flex-col gap-2">
                <label className="botao-secundario cursor-pointer text-center">Enviar imagem<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void selecionarImagem(e, "logo")} /></label>
                {personalizacao.logo && <button type="button" className="text-xs font-semibold text-escarlate underline" onClick={() => atualizar({ logo: "" })}>Remover</button>}
              </div>
            </div>
          </div>
          <div>
            <h3 className="font-bold">Imagem da tela de login</h3>
            <p className="mt-1 text-sm text-suave">Imagem de fundo do painel de boas-vindas. Até 1 MB.</p>
            <div className="mt-3 flex min-h-24 items-center justify-between gap-3 border-2 border-dashed border-tinta bg-papel p-3">
              {personalizacao.imagemLogin ? <img src={personalizacao.imagemLogin} alt="Prévia do fundo de login" className="h-16 w-28 object-cover" /> : <span className="text-sm text-suave">Usando a cor de destaque</span>}
              <div className="flex flex-col gap-2">
                <label className="botao-secundario cursor-pointer text-center">Enviar imagem<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void selecionarImagem(e, "imagemLogin")} /></label>
                {personalizacao.imagemLogin && <button type="button" className="text-xs font-semibold text-escarlate underline" onClick={() => atualizar({ imagemLogin: "" })}>Remover</button>}
              </div>
            </div>
          </div>
        </div>
        <p className="mt-4 text-xs text-suave">Observação: a personalização é local a este navegador. Para compartilhar a marca entre todos os usuários e dispositivos, a API precisa oferecer armazenamento de configurações por empresa.</p>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-suave">Dados conectados</p>
            <h2 className="largo mt-1 text-2xl font-extrabold">Cadastros da API</h2>
            <p className="mt-1 text-sm text-suave">Consulta os dados reais cadastrados no CRM. {dataAtualizacao ? `Última consulta às ${dataAtualizacao}.` : ""}</p>
          </div>
          <span className="text-sm text-suave">{contagemUsuarios.ativos} usuários ativos · {contagemUsuarios.inativos} inativos</span>
        </div>

        <div className="mt-5 grid gap-5 xl:grid-cols-2">
          <ListaSimples titulo="Motivos de contato" subtitulo="Opções usadas nos formulários de leads" estado={motivos} vazio="Nenhum motivo retornado pela API." />
          <ListaSimples titulo="Origens" subtitulo="Canais de aquisição e entrada de leads" estado={origens} vazio="Nenhuma origem retornada pela API." />
          <ListaEtapas estado={etapas} />
          <section className="border-2 border-tinta bg-superficie p-5 shadow-tinta">
            <div className="flex items-start justify-between gap-3">
              <div><h3 className="largo text-xl font-extrabold">Usuários e equipe</h3><p className="mt-1 text-sm text-suave">Ative ou desative o acesso de pessoas ao CRM.</p></div>
              <span className="border border-tinta px-2 py-1 text-xs font-bold">{usuarios.itens.length} cadastrados</span>
            </div>
            {usuarios.carregando ? <p className="mt-5 text-sm text-suave">Carregando usuários…</p> : usuarios.erro ? <p role="alert" className="mt-5 text-sm text-escarlate">{usuarios.erro}</p> : usuarios.itens.length === 0 ? <p className="mt-5 text-sm text-suave">Nenhum usuário retornado pela API.</p> : (
              <div className="mt-4 divide-y divide-tinta">
                {usuarios.itens.map((usuario, i) => {
                  const id = idCampo(usuario);
                  const ativo = ativoCampo(usuario);
                  const nome = textoCampo(usuario, ["nome", "name"], "Usuário sem nome");
                  const email = textoCampo(usuario, ["email"], "");
                  return <div key={id ?? i} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0"><p className="truncate font-bold">{nome}</p><p className="truncate text-xs text-suave">{email || textoCampo(usuario, ["perfil", "papel", "tipo"], "")}</p></div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold ${ativo ? "text-verde" : ativo === false ? "text-escarlate" : "text-suave"}`}>{ativo === null ? "Status desconhecido" : ativo ? "Ativo" : "Inativo"}</span>
                      <button type="button" disabled={!id || ativo === null || alterandoUsuario === id} onClick={() => void alternarUsuario(usuario)} className="botao-secundario text-xs disabled:opacity-40">{alterandoUsuario === id ? "Salvando…" : ativo ? "Desativar" : "Ativar"}</button>
                    </div>
                  </div>;
                })}
              </div>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}

function ListaSimples({ titulo, subtitulo, estado, vazio: textoVazio }: { titulo: string; subtitulo: string; estado: EstadoSecao<RegistroCRM>; vazio: string }) {
  return <section className="border-2 border-tinta bg-superficie p-5 shadow-tinta">
    <h3 className="largo text-xl font-extrabold">{titulo}</h3><p className="mt-1 text-sm text-suave">{subtitulo}</p>
    {estado.carregando ? <p className="mt-5 text-sm text-suave">Carregando…</p> : estado.erro ? <p role="alert" className="mt-5 text-sm text-escarlate">{estado.erro}</p> : estado.itens.length === 0 ? <p className="mt-5 text-sm text-suave">{textoVazio}</p> : <ul className="mt-4 grid gap-2 sm:grid-cols-2">{estado.itens.map((item, i) => <li key={idCampo(item) ?? i} className="flex items-center justify-between gap-2 border border-tinta bg-papel px-3 py-2 text-sm"><NomeOpcao item={item} />{ativoCampo(item) !== null && <span className={`text-xs font-bold ${ativoCampo(item) ? "text-verde" : "text-suave"}`}>{ativoCampo(item) ? "Ativo" : "Inativo"}</span>}</li>)}</ul>}
  </section>;
}

function ListaEtapas({ estado }: { estado: EstadoSecao<RegistroCRM> }) {
  const ordenadas = [...estado.itens].sort((a, b) => Number(a.ordem ?? a.ordem_exibicao ?? 0) - Number(b.ordem ?? b.ordem_exibicao ?? 0));
  return <section className="border-2 border-tinta bg-superficie p-5 shadow-tinta">
    <h3 className="largo text-xl font-extrabold">Etapas do funil</h3><p className="mt-1 text-sm text-suave">Etapas que organizam o andamento dos leads. A edição é feita na administração da API.</p>
    {estado.carregando ? <p className="mt-5 text-sm text-suave">Carregando etapas…</p> : estado.erro ? <p role="alert" className="mt-5 text-sm text-escarlate">{estado.erro}</p> : estado.itens.length === 0 ? <p className="mt-5 text-sm text-suave">Nenhuma etapa retornada pela API.</p> : <ol className="mt-4 space-y-2">{ordenadas.map((etapa, i) => <li key={idCampo(etapa) ?? i} className="flex items-center gap-3 border border-tinta bg-papel px-3 py-2"><span className="flex h-7 w-7 shrink-0 items-center justify-center border border-tinta text-xs font-bold">{i + 1}</span><span className="min-w-0 flex-1 font-semibold">{textoCampo(etapa, ["nome", "titulo", "label", "name"], "Etapa sem nome")}</span><span className="text-xs text-suave">{textoCampo(etapa, ["tipo", "categoria"], "")}</span></li>)}</ol>}
  </section>;
}
