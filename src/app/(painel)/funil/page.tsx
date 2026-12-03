import { exigirPapeis } from "@/lib/acesso";
import type { Metadata } from "next";
import { FunilCRM } from "@/components/crm/FunilCRM";

export const metadata: Metadata = { title: "Funil" };

export default async function FunilPage() {
  await exigirPapeis(['admin', 'coordenador', 'atendente'], '/relatorios');
  return <FunilCRM />;
}
