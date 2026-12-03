import "server-only";
import type { NextRequest } from "next/server";

/** Defesa extra contra CSRF em requisições que alteram dados: a origem precisa ser o próprio dashboard.
 *  (O cookie SameSite=Lax já bloqueia a maioria dos casos; isto fecha o resto.) */
export function origemConfiavel(req: NextRequest): boolean {
  const origem = req.headers.get("origin");
  if (!origem) return false;
  try {
    return new URL(origem).host === req.headers.get("host");
  } catch {
    return false;
  }
}

/** IP do visitante, quando há um proxy na frente do Next (nginx, Vercel...). Sem proxy, devolve null. */
export function ipDoVisitante(req: NextRequest): string | null {
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return null;
}
