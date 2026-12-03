import type { Metadata } from "next";
import { EsqueciSenhaForm } from "@/components/AcessoForms";
export const metadata: Metadata = { title: "Recuperar senha", robots: { index: false, follow: false } };
export default function Page() { return <main className="flex min-h-screen items-center justify-center p-6"><EsqueciSenhaForm /></main>; }
