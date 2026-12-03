import { exigirPapeis } from "@/lib/acesso";
import type { Metadata } from "next";
import { ContatosCRM } from "@/components/crm/ContatosCRM";
export const metadata: Metadata = { title: "Contatos" };
export default async function ContatosPage() { await exigirPapeis(["admin", "coordenador", "atendente"], "/relatorios"); return <ContatosCRM />; }
