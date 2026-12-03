import "server-only";

export const API_URL = (process.env.CRM_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");
export const COOKIE = "crm_token";
export const EM_PRODUCAO = process.env.NODE_ENV === "production";

/** Atributos do cookie de sessão: o JavaScript do navegador não consegue ler (httpOnly). */
export function opcoesCookie(segundos: number) {
  return {
    httpOnly: true,
    secure: EM_PRODUCAO,
    sameSite: "lax" as const,
    path: "/",
    maxAge: segundos,
  };
}
