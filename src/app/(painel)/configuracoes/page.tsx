import type { Metadata } from "next";
import { ConfiguracoesCRM } from "@/components/crm/ConfiguracoesCRM";

export const metadata: Metadata = { title: "Configurações" };

export default function ConfiguracoesPage() {
  return <ConfiguracoesCRM />;
}
