import { redirect } from "next/navigation";
import { ApiIndisponivel } from "@/components/ApiIndisponivel";
import { Sidebar } from "@/components/Sidebar";
import { SessaoProvider, type PapelCRM } from "@/components/SessaoProvider";
import { expiracaoDaSessao, getEu } from "@/lib/api";

// Tudo aqui depende do cookie de sessão: nada de página estática.
export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const eu = await getEu();

  // A API recusou o token (expirou, usuário desativado, senha trocada): limpa o cookie e volta ao login.
  if (!eu.ok && eu.status === 401) redirect("/api/auth/logout");
  if (!eu.ok) return <ApiIndisponivel mensagem={eu.mensagem} />;

  const usuario = eu.data.usuario;
  const expira = await expiracaoDaSessao();

  const usuarioSessao = usuario ? { ...usuario, papel: (usuario.papel ?? "atendente") as PapelCRM } : null;
  return (
    <SessaoProvider usuario={usuarioSessao}>
      <div className="min-h-screen md:grid md:grid-cols-[17rem_minmax(0,1fr)]">
        <Sidebar nome={usuario?.nome ?? "Sistema"} email={usuario?.email ?? ""} papel={(usuario?.papel ?? "atendente") as PapelCRM} expiraEm={expira ? expira.toISOString() : null} />
        <div className="min-w-0">{children}</div>
      </div>
    </SessaoProvider>
  );
}
