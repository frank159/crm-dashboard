import { exigirPapeis } from "@/lib/acesso";
import type { Metadata } from "next";
import { AuditoriaCRM } from "@/components/crm/AuditoriaCRM";
export const metadata: Metadata = { title: "Auditoria" };
export default async function Page() { await exigirPapeis(['admin', 'coordenador'], '/agenda'); return <AuditoriaCRM />; }
