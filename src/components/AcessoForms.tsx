"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const campo = "w-full border-2 border-tinta bg-superficie px-3 py-3 text-base outline-none focus:border-azul";

export function EsqueciSenhaForm() {
  const [email, setEmail] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState(false);
  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault(); if (enviando) return; setErro(null); setEnviando(true);
    try {
      const resposta = await fetch("/api/auth/acesso/esqueci-senha", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const dados = await resposta.json().catch(() => null);
      if (!resposta.ok) throw new Error(dados?.detail ?? "Não foi possível solicitar a redefinição.");
      setSucesso(true);
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível falar com o servidor."); }
    finally { setEnviando(false); }
  }
  return <div className="w-full max-w-md">
    <h1 className="largo text-3xl font-extrabold">Recuperar senha</h1>
    <p className="mt-2 text-sm text-suave">Informe o e-mail da sua conta. Quando houver uma conta ativa com esse endereço, enviaremos um link temporário.</p>
    {sucesso ? <div className="mt-6 border-2 border-verde bg-superficie p-4 text-sm"><strong>Solicitação recebida.</strong><p className="mt-1 text-suave">Se o endereço estiver cadastrado e ativo, você receberá um e-mail com as instruções. Confira também o spam.</p><Link className="mt-4 inline-block font-bold text-azul underline" href="/login">Voltar ao login</Link></div> : <form onSubmit={(e) => void enviar(e)} className="mt-6 space-y-4">
      <label className="bloco-campo"><span>E-mail</span><input className={campo} type="email" required maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      {erro && <p role="alert" className="border-2 border-escarlate p-3 text-sm text-escarlate">{erro}</p>}
      <button className="botao-principal w-full" type="submit" disabled={enviando || !email.trim()}>{enviando ? "Solicitando…" : "Enviar link de recuperação"}</button>
      <Link className="block text-center text-sm font-semibold text-azul underline" href="/login">Voltar ao login</Link>
    </form>}
  </div>;
}

export function DefinirSenhaForm({ token, modo }: { token: string; modo: "ativar" | "redefinir-senha" }) {
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState(false);
  const ativacao = modo === "ativar";
  useEffect(() => {
    // O token é recebido pelo servidor e mantido apenas em memória no componente.
    // Removemos a query da barra para reduzir vazamento em histórico, prints e compartilhamentos.
    if (typeof window !== "undefined" && window.location.search) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);
  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault(); if (enviando) return; setErro(null);
    if (!token) { setErro("O link está incompleto. Solicite um novo convite ou link de recuperação."); return; }
    if (senha.length < 10) { setErro("A senha precisa ter pelo menos 10 caracteres."); return; }
    if (senha !== confirmacao) { setErro("As senhas não conferem."); return; }
    setEnviando(true);
    try {
      const resposta = await fetch(`/api/auth/acesso/${modo}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, nova_senha: senha }) });
      const dados = await resposta.json().catch(() => null);
      if (!resposta.ok) throw new Error(dados?.detail ?? "Não foi possível concluir a operação.");
      setSucesso(true);
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível falar com o servidor."); }
    finally { setEnviando(false); }
  }
  return <div className="w-full max-w-md">
    <h1 className="largo text-3xl font-extrabold">{ativacao ? "Ativar conta" : "Criar nova senha"}</h1>
    <p className="mt-2 text-sm text-suave">{ativacao ? "Defina sua senha para ativar o acesso individual ao CRM." : "Escolha uma nova senha para sua conta."} Use ao menos 10 caracteres, evite sequências repetidas e não compartilhe a senha com outros colaboradores.</p>
    {sucesso ? <div className="mt-6 border-2 border-verde bg-superficie p-4 text-sm"><strong>Senha definida com sucesso.</strong><p className="mt-1 text-suave">Entre com seu e-mail e a nova senha.</p><Link className="mt-4 inline-block font-bold text-azul underline" href="/login">Ir para o login</Link></div> : <form onSubmit={(e) => void enviar(e)} className="mt-6 space-y-4">
      <label className="bloco-campo"><span>Nova senha</span><input className={campo} required minLength={10} maxLength={128} type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
      <label className="bloco-campo"><span>Repita a senha</span><input className={campo} required minLength={10} maxLength={128} type="password" autoComplete="new-password" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} /></label>
      {erro && <p role="alert" className="border-2 border-escarlate p-3 text-sm text-escarlate">{erro}</p>}
      <button className="botao-principal w-full" type="submit" disabled={enviando || !token}>{enviando ? "Salvando…" : ativacao ? "Ativar acesso" : "Salvar nova senha"}</button>
      <Link className="block text-center text-sm font-semibold text-azul underline" href="/login">Voltar ao login</Link>
    </form>}
  </div>;
}
