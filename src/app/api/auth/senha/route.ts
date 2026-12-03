import { NextResponse, type NextRequest } from "next/server";
import { API_URL, COOKIE, opcoesCookie } from "@/lib/config";
import { origemConfiavel } from "@/lib/origem";

export async function POST(req: NextRequest) {
  if (!origemConfiavel(req)) return NextResponse.json({ detail: "Origem não permitida." }, { status: 403 });
  const token = req.cookies.get(COOKIE)?.value;
  if (!token) return NextResponse.json({ detail: "Faça login para continuar." }, { status: 401 });

  let corpo: { senha_atual?: unknown; nova_senha?: unknown };
  try { corpo = await req.json(); } catch { return NextResponse.json({ detail: "Requisição inválida." }, { status: 400 }); }
  if (typeof corpo.senha_atual !== "string" || typeof corpo.nova_senha !== "string") {
    return NextResponse.json({ detail: "Informe a senha atual e a nova senha." }, { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/auth/senha`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ senha_atual: corpo.senha_atual, nova_senha: corpo.nova_senha }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ detail: "Não foi possível falar com o serviço de autenticação." }, { status: 502 });
  }
  const dados = await upstream.json().catch(() => null);
  if (!upstream.ok) {
    const resposta = NextResponse.json({ detail: dados?.detail ?? "Não foi possível alterar a senha." }, { status: upstream.status });
    if (upstream.status === 401) resposta.cookies.delete(COOKIE);
    const retry = upstream.headers.get("retry-after");
    if (retry) resposta.headers.set("Retry-After", retry);
    resposta.headers.set("Cache-Control", "no-store");
    return resposta;
  }

  const resposta = NextResponse.json({ ok: true, usuario: dados?.usuario ?? null });
  resposta.cookies.set(COOKIE, dados.access_token, opcoesCookie(Number(dados.expires_in ?? 28800)));
  resposta.headers.set("Cache-Control", "no-store");
  return resposta;
}
