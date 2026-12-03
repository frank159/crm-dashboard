import { NextResponse, type NextRequest } from "next/server";
import { API_URL, COOKIE } from "@/lib/config";
import { origemConfiavel } from "@/lib/origem";

/**
 * Servidor intermediário: o navegador chama /api/crm/<rota da API> e este arquivo repassa para a
 * crm-api com o token do cookie httpOnly no header Authorization. Assim o token nunca passa pelo
 * JavaScript da página e não existe CORS entre o navegador e a API.
 * Exemplo: fetch("/api/crm/leads?per_page=20") → GET {CRM_API_URL}/leads?per_page=20
 */
type Ctx = { params: Promise<{ path: string[] }> };

const BLOQUEADAS = [/^auth\/login$/, /^public(\/|$)/]; // login tem rota própria; /public não passa por aqui

async function repassar(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  if (path.some((s) => s === "." || s === ".." || s.includes("/") || s.includes("\\"))) {
    return NextResponse.json({ detail: "Rota inválida." }, { status: 404 });
  }
  const alvo = path.map(encodeURIComponent).join("/");
  if (BLOQUEADAS.some((r) => r.test(alvo))) {
    return NextResponse.json({ detail: "Rota não disponível." }, { status: 404 });
  }

  const leitura = req.method === "GET" || req.method === "HEAD";
  if (!leitura && !origemConfiavel(req)) {
    return NextResponse.json({ detail: "Origem não permitida." }, { status: 403 });
  }

  const token = req.cookies.get(COOKIE)?.value;
  if (!token) return NextResponse.json({ detail: "Faça login para continuar." }, { status: 401 });

  const headers = new Headers({ Authorization: `Bearer ${token}` });
  const tipo = req.headers.get("content-type");
  if (tipo) headers.set("Content-Type", tipo); // preserva o boundary do multipart (anexos)
  const aceita = req.headers.get("accept");
  if (aceita) headers.set("Accept", aceita);

  const init: RequestInit = { method: req.method, headers, cache: "no-store", redirect: "manual" };
  if (!leitura) init.body = await req.arrayBuffer();

  let r: Response;
  try {
    r = await fetch(`${API_URL}/${alvo}${req.nextUrl.search}`, init);
  } catch {
    return NextResponse.json({ detail: "Não foi possível falar com a API." }, { status: 502 });
  }

  const saida = new Headers();
  for (const h of ["content-type", "content-disposition", "retry-after"]) {
    const v = r.headers.get(h);
    if (v) saida.set(h, v);
  }
  const resposta = new NextResponse(r.status === 204 ? null : r.body, { status: r.status, headers: saida });
  if (r.status === 401) resposta.cookies.delete(COOKIE); // sessão expirada ou encerrada na API
  return resposta;
}

export { repassar as GET, repassar as POST, repassar as PUT, repassar as PATCH, repassar as DELETE };
