import { NextResponse, type NextRequest } from "next/server";
import { COOKIE } from "@/lib/config";
import { origemConfiavel } from "@/lib/origem";

/** Botão "Sair": apaga o cookie. */
export async function POST(req: NextRequest) {
  if (!origemConfiavel(req)) {
    return NextResponse.json({ detail: "Origem não permitida." }, { status: 403 });
  }
  const resposta = NextResponse.json({ ok: true });
  resposta.cookies.delete(COOKIE);
  return resposta;
}

/** Usado quando a API recusa o token (sessão encerrada): limpa o cookie e volta ao login. */
export async function GET(req: NextRequest) {
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  const resposta = NextResponse.redirect(url);
  resposta.cookies.delete(COOKIE);
  return resposta;
}
