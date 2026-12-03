"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSessao } from "@/components/SessaoProvider";

export function MinhaContaCRM() {
  const usuario = useSessao();
  const router = useRouter();
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState(false);

  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (salvando) return;
    setErro(null); setSucesso(false);
    if (nova.length < 10) { setErro("A nova senha precisa ter pelo menos 10 caracteres."); return; }
    if (nova.length > 128) { setErro("A nova senha pode ter no máximo 128 caracteres."); return; }
    if (nova !== confirmar) { setErro("A confirmação não corresponde à nova senha."); return; }
    if (atual === nova) { setErro("Escolha uma senha diferente da atual."); return; }
    setSalvando(true);
    try {
      const resposta = await fetch("/api/auth/senha", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senha_atual: atual, nova_senha: nova }),
      });
      const dados = await resposta.json().catch(() => null);
      if (!resposta.ok) throw new Error(dados?.detail ?? "Não foi possível alterar a senha.");
      setAtual(""); setNova(""); setConfirmar(""); setSucesso(true);
      router.refresh();
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível falar com o servidor."); }
    finally { setSalvando(false); }
  }

  const campo = "campo-crm";
  return <main className="mx-auto max-w-3xl px-5 py-8 md:px-10 md:py-12">
    <p className="text-xs font-bold uppercase tracking-[0.14em] text-suave">Segurança da conta</p>
    <h1 className="largo mt-1 text-4xl font-extrabold md:text-5xl">Minha conta</h1>
    <section className="mt-7 border-2 border-tinta bg-superficie p-5">
      <h2 className="font-bold">Dados de acesso</h2>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2 text-sm">
        <div><dt className="text-suave">Colaborador</dt><dd className="font-semibold">{usuario.nome}</dd></div>
        <div><dt className="text-suave">E-mail de acesso</dt><dd className="font-semibold break-all">{usuario.email}</dd></div>
        <div><dt className="text-suave">Perfil</dt><dd className="font-semibold">{usuario.papel}</dd></div>
      </dl>
    </section>
    <section className="mt-6 border-2 border-tinta bg-superficie p-5">
      <h2 className="largo text-xl font-extrabold">Alterar senha</h2>
      <p className="mt-1 text-sm text-suave">A alteração encerra as sessões anteriores desta conta. Este dispositivo recebe uma nova sessão automaticamente.</p>
      {erro && <p role="alert" className="mt-4 border-2 border-escarlate p-3 text-sm text-escarlate">{erro}</p>}
      {sucesso && <p role="status" className="mt-4 border-2 border-verde p-3 text-sm text-verde">Senha alterada. Suas outras sessões foram encerradas.</p>}
      <form onSubmit={(e) => void enviar(e)} className="mt-5 space-y-4">
        <label className="bloco-campo"><span>Senha atual</span><input className={campo} type="password" autoComplete="current-password" required maxLength={256} value={atual} onChange={(e) => setAtual(e.target.value)} /></label>
        <label className="bloco-campo"><span>Nova senha</span><input className={campo} type="password" autoComplete="new-password" required minLength={10} maxLength={128} value={nova} onChange={(e) => setNova(e.target.value)} /><small className="text-xs text-suave">Mínimo de 10 caracteres, sem espaços nas extremidades e sem repetição excessiva.</small></label>
        <label className="bloco-campo"><span>Confirmar nova senha</span><input className={campo} type="password" autoComplete="new-password" required minLength={10} maxLength={128} value={confirmar} onChange={(e) => setConfirmar(e.target.value)} /></label>
        <div className="flex justify-end"><button className="botao-principal" type="submit" disabled={salvando || !atual || !nova || !confirmar}>{salvando ? "Atualizando…" : "Alterar senha"}</button></div>
      </form>
    </section>
  </main>;
}
