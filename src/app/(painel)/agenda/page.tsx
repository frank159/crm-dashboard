import { exigirPapeis } from "@/lib/acesso";
import type { Metadata } from "next";
import { AtendimentoCRM } from "@/components/crm/AtendimentoCRM";

export const metadata: Metadata = { title: "Atendimento" };

export default async function AtendimentoPage() {
  await exigirPapeis(['admin', 'coordenador', 'atendente'], '/relatorios');
  return <AtendimentoCRM />;
}
