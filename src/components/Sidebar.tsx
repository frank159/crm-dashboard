"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { TELAS } from "@/lib/telas";
import { LogoutButton } from "./LogoutButton";
import { usePersonalizacao } from "./PersonalizacaoProvider";
import type { PapelCRM } from "./SessaoProvider";

const ACESSO: Record<PapelCRM, string[]> = {
  admin: ["*"],
  coordenador: ["funil", "leads", "agenda", "relatorios", "contatos", "configuracoes", "auditoria"],
  marketing: ["relatorios", "marketing"],
  atendente: ["funil", "leads", "agenda", "contatos"],
};

export function Sidebar({ nome, email, papel, expiraEm }: { nome: string; email: string; papel: PapelCRM; expiraEm: string | null }) {
  const pathname = usePathname();
  const { personalizacao } = usePersonalizacao();
  const [ate, setAte] = useState<string | null>(null);
  const permitidas = ACESSO[papel] ?? [];
  const pode = (slug: string) => permitidas.includes("*") || permitidas.includes(slug);
  const grupos = [
    [...(papel === "atendente" ? [] : [{ href: "/", nome: "Visão geral" }]), ...TELAS.filter((t) => t.grupo === "dia" && pode(t.slug)).map((t) => ({ href: `/${t.slug}`, nome: t.nome }))],
    [...TELAS.filter((t) => t.grupo === "gestao" && pode(t.slug)).map((t) => ({ href: `/${t.slug}`, nome: t.nome })), ...(papel !== "marketing" ? [{ href: "/manual", nome: "Manual da equipe" }] : [])],
    TELAS.filter((t) => t.grupo === "cadastros" && pode(t.slug)).map((t) => ({ href: `/${t.slug}`, nome: t.nome })),
  ].filter((grupo) => grupo.length);

  useEffect(() => {
    if (expiraEm) setAte(new Date(expiraEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }));
  }, [expiraEm]);

  const ativo = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));
  const nomePapel: Record<PapelCRM, string> = { admin: "Administrador", coordenador: "Coordenador", marketing: "Marketing", atendente: "Atendente" };

  return (
    <aside className="border-b-2 border-tinta bg-superficie md:sticky md:top-0 md:flex md:h-screen md:flex-col md:border-b-0 md:border-r-2">
      <div className="flex items-center justify-between gap-4 px-4 pt-4 md:block md:px-5 md:pt-6">
        <Link href={papel === "atendente" ? "/agenda" : "/"} className="flex items-center gap-2">
          {personalizacao.logo ? <img src={personalizacao.logo} alt="" className="h-8 max-w-12 object-contain" /> : null}
          <span className="largo text-xl font-extrabold">{personalizacao.nome || "CRM"}</span>
        </Link>
        <div className="flex items-center gap-2 md:hidden"><Link href="/minha-conta" className="border border-tinta px-2 py-1 text-xs font-semibold">Minha conta</Link><LogoutButton /></div>
      </div>
      <nav aria-label="Telas do CRM" className="flex gap-1 overflow-x-auto px-3 py-3 md:flex-1 md:flex-col md:gap-0 md:overflow-y-auto md:px-3 md:py-6">
        {grupos.map((grupo, i) => <ul key={i} className="flex shrink-0 gap-1 md:flex-col md:gap-0.5 md:[&:not(:first-child)]:mt-5 md:[&:not(:first-child)]:border-t-2 md:[&:not(:first-child)]:border-tinta md:[&:not(:first-child)]:pt-5">
          {grupo.map((item) => <li key={item.href}><Link href={item.href} aria-current={ativo(item.href) ? "page" : undefined} className={"block whitespace-nowrap border-2 px-3 py-2 text-sm font-semibold transition-colors " + (ativo(item.href) ? "border-tinta bg-tinta text-papel" : "border-transparent hover:border-tinta")}>{item.nome}</Link></li>)}
        </ul>)}
      </nav>
      <div className="hidden border-t-2 border-tinta p-5 md:block">
        <p className="truncate font-bold">{nome}</p><p className="truncate text-sm text-suave">{email}</p>
        <p className="mt-1 text-xs text-suave">{nomePapel[papel]}</p>
        {ate && <p className="mt-1 text-xs text-suave">Sessão válida até {ate}</p>}
        <div className="mt-3 flex items-center gap-3"><Link href="/minha-conta" className="text-sm font-semibold text-azul underline">Minha conta</Link><LogoutButton /></div>
      </div>
    </aside>
  );
}
