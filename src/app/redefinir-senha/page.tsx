import type { Metadata } from "next";
import { DefinirSenhaForm } from "@/components/AcessoForms";

export const metadata: Metadata = {
  title: "Redefinir senha",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Props = { searchParams: Promise<{ token?: string }> };
export default async function Page({ searchParams }: Props) {
  const { token } = await searchParams;
  return <main className="flex min-h-screen items-center justify-center p-6"><DefinirSenhaForm token={typeof token === "string" ? token : ""} modo="redefinir-senha" /></main>;
}
