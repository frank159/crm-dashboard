import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KpiLedger } from "@/components/KpiLedger";
import { api, getEu, type Resumo } from "@/lib/api";
import { dataBR, primeiroNome } from "@/lib/formatar";

export const metadata: Metadata = { title: "Visão geral" };

export default async function VisaoGeral() {
  const eu = await getEu();
  if (!eu.ok && eu.status === 401) redirect("/api/auth/logout");
  if (eu.ok && eu.data.usuario?.papel === "atendente") redirect("/agenda");
  const resumo = await api<Resumo>("/relatorios/resumo");
  if (!resumo.ok && resumo.status === 401) redirect("/api/auth/logout");

  const nome = eu.ok && eu.data.usuario ? primeiroNome(eu.data.usuario.nome) : "";

  return (
    <main className="mx-auto max-w-5xl px-5 py-8 md:px-10 md:py-12">
      <h1 className="largo text-4xl font-extrabold md:text-5xl">{nome ? `Olá, ${nome}` : "Visão geral"}</h1>
      <p className="mb-8 mt-2 text-suave">
        {resumo.ok
          ? `Leads criados entre ${dataBR(resumo.data.periodo.de)} e ${dataBR(resumo.data.periodo.ate)}.`
          : "Não foi possível carregar os números agora."}
      </p>

      {resumo.ok ? (
        <KpiLedger r={resumo.data} />
      ) : (
        <div role="alert" className="border-2 border-escarlate bg-superficie p-4">
          <p className="font-bold">Os números da visão geral não carregaram.</p>
          <p className="text-sm text-suave">{resumo.mensagem}</p>
        </div>
      )}
    </main>
  );
}
