import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { API_URL, COOKIE } from "./config";

export type Resultado<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; mensagem: string };

export type Usuario = { id: number; nome: string; email: string; papel: "admin" | "coordenador" | "marketing" | "atendente" };
export type Eu = { metodo: "jwt" | "api_key"; usuario: Usuario | null };

export type Resumo = {
  periodo: { de: string; ate: string };
  total_leads: number;
  em_aberto: number;
  ganhos: number;
  perdidos: number;
  conversao_pct: number;
  receita: number;
  pipeline_estimado: number;
  aguardando_resposta: number;
};

export async function tokenAtual(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE)?.value;
}

/** Chama a crm-api (só em Server Components) com o token do cookie. */
export async function api<T>(caminho: string): Promise<Resultado<T>> {
  const token = await tokenAtual();
  if (!token) return { ok: false, status: 401, mensagem: "Faça login para continuar." };
  try {
    const r = await fetch(`${API_URL}${caminho}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const corpo = await r.json().catch(() => null);
    if (!r.ok) {
      return { ok: false, status: r.status, mensagem: corpo?.detail ?? `A API respondeu ${r.status}.` };
    }
    return { ok: true, data: corpo as T };
  } catch {
    return { ok: false, status: 0, mensagem: "Não foi possível falar com a API." };
  }
}

/** `cache` do React: layout e página pedem o usuário, mas a API é chamada uma vez por renderização. */
export const getEu = cache(() => api<Eu>("/auth/eu"));

/** Momento em que o token expira (só para mostrar na tela; a API é quem valida). */
export async function expiracaoDaSessao(): Promise<Date | null> {
  const token = await tokenAtual();
  if (!token) return null;
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    return typeof payload.exp === "number" ? new Date(payload.exp * 1000) : null;
  } catch {
    return null;
  }
}
