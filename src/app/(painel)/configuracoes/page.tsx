import { exigirPapeis } from "@/lib/acesso";
import type { Metadata } from "next";
import { ConfiguracoesCRM } from "@/components/crm/ConfiguracoesCRM";

export const metadata: Metadata = { title: "Configurações" };

export default async function ConfiguracoesPage() {
  await exigirPapeis(['admin', 'coordenador'], '/agenda');
  return <ConfiguracoesCRM />;
}
