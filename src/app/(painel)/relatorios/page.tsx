import { exigirPapeis } from "@/lib/acesso";
import type { Metadata } from "next";
import { RelatoriosCRM } from "@/components/crm/RelatoriosCRM";
export const metadata: Metadata = { title: "Relatórios" };
export default async function RelatoriosPage() { await exigirPapeis(['admin', 'coordenador', 'marketing'], '/agenda'); return <RelatoriosCRM />; }
