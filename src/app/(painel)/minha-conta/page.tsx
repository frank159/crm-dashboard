import type { Metadata } from "next";
import { exigirPapeis } from "@/lib/acesso";
import { MinhaContaCRM } from "@/components/MinhaContaCRM";

export const metadata: Metadata = { title: "Minha conta" };
export default async function MinhaContaPage() {
  await exigirPapeis(["admin", "coordenador", "marketing", "atendente"], "/login");
  return <MinhaContaCRM />;
}
