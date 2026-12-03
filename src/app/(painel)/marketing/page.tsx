import { exigirPapeis } from "@/lib/acesso";
import type { Metadata } from "next";
import { MarketingCRM } from "@/components/crm/MarketingCRM";
export const metadata: Metadata = { title: "Marketing" };
export default async function MarketingPage() { await exigirPapeis(['admin', 'marketing'], '/relatorios'); return <MarketingCRM />; }
