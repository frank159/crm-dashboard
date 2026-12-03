import { exigirPapeis } from "@/lib/acesso";
import type { Metadata } from "next";
import { LeadsCRM } from "@/components/crm/LeadsCRM";

export const metadata: Metadata = { title: "Leads" };

export default async function LeadsPage() {
  await exigirPapeis(['admin', 'coordenador', 'atendente'], '/relatorios');
  return <LeadsCRM />;
}
