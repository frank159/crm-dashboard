import type { Metadata } from "next";
import Link from "next/link";
import { LoginBrandPanel } from "@/components/LoginBrandPanel";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = { title: "Entrar" };

/** Só aceita caminhos internos como destino depois do login (evita redirecionar para outro site). */
function destinoSeguro(next?: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/";
  if (next.startsWith("/api") || next.startsWith("/login")) return "/";
  return next;
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;

  return (
    <main className="grid min-h-screen md:grid-cols-[1.05fr_1fr]">
      <LoginBrandPanel />

      <section className="flex items-center justify-center p-8 md:p-12">
        <div className="w-full max-w-sm">
          <h1 className="largo mb-2 text-4xl font-extrabold">Entrar</h1>
          <p className="mb-8 text-suave">Use o e-mail e a senha da sua conta na equipe.</p>
          <LoginForm destino={destinoSeguro(next)} />
          <p className="mt-8 text-sm text-suave">Esqueceu a senha? <Link href="/esqueci-senha" className="font-semibold text-azul underline">Solicite um link de recuperação</Link>.</p>
        </div>
      </section>
    </main>
  );
}
