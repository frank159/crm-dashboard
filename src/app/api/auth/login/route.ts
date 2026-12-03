import { NextResponse, type NextRequest } from "next/server";
import { API_URL, COOKIE, opcoesCookie } from "@/lib/config";
import { ipDoVisitante, origemConfiavel } from "@/lib/origem";

export async function POST(req: NextRequest) {
  if (!origemConfiavel(req)) {
    return NextResponse.json({ detail: "Origem não permitida." }, { status: 403 });
  }

  let corpo: { email?: unknown; senha?: unknown };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ detail: "Requisição inválida." }, { status: 400 });
  }
  if (typeof corpo.email !== "string" || typeof corpo.senha !== "string") {
    return NextResponse.json({ detail: "Informe e-mail e senha." }, { status: 400 });
  }

  // A API limita tentativas por IP: repassamos o IP real do visitante (veja PROXY_SALTOS no README da API).
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const ip = ipDoVisitante(req);
  if (ip) headers["X-Forwarded-For"] = ip;

  let r: Response;
  try {
    r = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers,
      body: JSON.stringify({ email: corpo.email, senha: corpo.senha }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ detail: "Não foi possível falar com a API. Tente de novo em instantes." }, { status: 502 });
  }

  const dados = await r.json().catch(() => null);

  if (!r.ok) {
    const resposta = NextResponse.json(
      { detail: dados?.detail ?? "Não foi possível entrar." },
      { status: r.status },
    );
    const espera = r.headers.get("retry-after");
    if (espera) resposta.headers.set("Retry-After", espera);
    return resposta;
  }

  const resposta = NextResponse.json({ usuario: dados.usuario });
  resposta.cookies.set(COOKIE, dados.access_token, opcoesCookie(dados.expires_in));
  return resposta;
}
