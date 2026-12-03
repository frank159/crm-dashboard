import { redirect } from "next/navigation";
import { getEu } from "@/lib/api";

export type PapelAcesso = "admin" | "coordenador" | "marketing" | "atendente";

/** Proteção de experiência no servidor. A autorização definitiva continua na API em cada endpoint. */
export async function exigirPapeis(permitidos: PapelAcesso[], destino = "/agenda") {
  const eu = await getEu();
  if (!eu.ok && eu.status === 401) redirect("/api/auth/logout");
  if (!eu.ok || !eu.data.usuario) redirect("/login");
  const papel = eu.data.usuario.papel ?? "atendente";
  if (!permitidos.includes(papel)) redirect(destino);
  return eu.data.usuario;
}
