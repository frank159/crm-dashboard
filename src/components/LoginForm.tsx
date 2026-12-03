"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";

export function LoginForm({ destino }: { destino: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const controles = useAnimationControls();
  const reduzirMovimento = useReducedMotion();

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    setErro(null);
    setEnviando(true);
    try {
      const r = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, senha }),
      });
      if (r.ok) {
        router.replace(destino); // o botão continua travado até a próxima tela abrir
        router.refresh();
        return;
      }
      const dados = await r.json().catch(() => null);
      setErro(dados?.detail ?? "Não foi possível entrar. Tente de novo.");
      if (!reduzirMovimento) controles.start({ x: [0, -8, 8, -5, 5, 0], transition: { duration: 0.4 } });
    } catch {
      setErro("Sem conexão com o servidor. Verifique sua internet e tente de novo.");
    }
    setEnviando(false);
  }

  const campo =
    "w-full border-2 border-tinta bg-superficie px-3 py-3 text-base outline-none transition-shadow " +
    "focus:border-azul focus:shadow-azul";

  return (
    <motion.form onSubmit={enviar} animate={controles} noValidate className="space-y-5" aria-busy={enviando}>
      <div className="space-y-1.5">
        <label htmlFor="email" className="block text-sm font-semibold">
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-describedby={erro ? "erro-login" : undefined}
          className={campo}
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <label htmlFor="senha" className="block text-sm font-semibold">
            Senha
          </label>
          <button
            type="button"
            onClick={() => setVerSenha((v) => !v)}
            aria-pressed={verSenha}
            className="text-sm font-semibold text-azul underline underline-offset-2"
          >
            {verSenha ? "Ocultar senha" : "Mostrar senha"}
          </button>
        </div>
        <input
          id="senha"
          name="senha"
          type={verSenha ? "text" : "password"}
          autoComplete="current-password"
          required
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          aria-describedby={erro ? "erro-login" : undefined}
          className={campo}
        />
      </div>

      {erro && (
        <p id="erro-login" role="alert" className="border-2 border-escarlate bg-superficie px-3 py-2.5 text-sm font-medium">
          {erro}
        </p>
      )}

      <button
        type="submit"
        disabled={enviando || !email || !senha}
        className="flex w-full items-center justify-center gap-3 border-2 border-tinta bg-tinta px-4 py-3 text-base font-bold text-papel shadow-escarlate transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-60"
      >
        {enviando && <span className="h-4 w-4 animate-spin rounded-full border-2 border-papel/40 border-t-papel" aria-hidden="true" />}
        {enviando ? "Validando acesso e carregando o CRM…" : "Entrar"}
      </button>
      {enviando && <p role="status" aria-live="polite" className="text-center text-xs text-suave">Estamos aguardando a confirmação do servidor e preparando sua área de trabalho.</p>}
    </motion.form>
  );
}
