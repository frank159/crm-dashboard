import { NextResponse, type NextRequest } from "next/server";
import { API_URL } from "@/lib/config";
import { ipDoVisitante, origemConfiavel } from "@/lib/origem";

type Contexto = { params: Promise<{ acao: string }> };
const ACOES = new Set(["esqueci-senha", "ativar", "redefinir-senha"]);

export async function POST(req: NextRequest, contexto: Contexto) {
  if (!origemConfiavel(req)) return NextResponse.json({ detail: "Origem não permitida." }, { status: 403 });
  const { acao } = await contexto.params;
  if (!ACOES.has(acao)) return NextResponse.json({ detail: "Operação não disponível." }, { status: 404 });

  let corpo: Record<string, unknown>;
  try { corpo = await req.json(); } catch { return NextResponse.json({ detail: "Requisição inválida." }, { status: 400 }); }
  if (acao === "esqueci-senha" && typeof corpo.email !== "string") return NextResponse.json({ detail: "Informe seu e-mail." }, { status: 400 });
  if (acao !== "esqueci-senha" && (typeof corpo.token !== "string" || typeof corpo.nova_senha !== "string")) {
    return NextResponse.json({ detail: "Link ou senha inválidos." }, { status: 400 });
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const ip = ipDoVisitante(req);
  if (ip) headers["X-Forwarded-For"] = ip;
  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/auth/${acao}`, {
      method: "POST", headers, body: JSON.stringify(acao === "esqueci-senha"
        ? { email: corpo.email }
        : { token: corpo.token, nova_senha: corpo.nova_senha }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ detail: "Não foi possível falar com o serviço de autenticação." }, { status: 502 });
  }
  const respostaJson = upstream.status === 204 ? null : await upstream.json().catch(() => null);
  const resposta = new NextResponse(respostaJson ? JSON.stringify(respostaJson) : null, {
    status: upstream.status,
    headers: respostaJson ? { "Content-Type": "application/json" } : undefined,
  });
  const retry = upstream.headers.get("retry-after");
  if (retry) resposta.headers.set("Retry-After", retry);
  resposta.headers.set("Cache-Control", "no-store");
  return resposta;
}
