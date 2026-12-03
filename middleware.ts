import { NextResponse, type NextRequest } from "next/server";

// Mesmo valor de src/lib/config.ts (o middleware roda no Edge e fica fora de "server-only").
const COOKIE = "crm_token";

/** Só para decidir o redirecionamento: lê o `exp` do JWT sem verificar a assinatura.
 *  Quem de fato valida o token é a API, a cada requisição. */
function aindaValido(token?: string): boolean {
  if (!token) return false;
  try {
    const payload = token.split(".")[1];
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof json.exp === "number" && json.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const logado = aindaValido(req.cookies.get(COOKIE)?.value);
  const rotaLivre = pathname === "/login" || pathname === "/esqueci-senha" || pathname === "/ativar-conta" || pathname === "/redefinir-senha" || pathname.startsWith("/api/auth/");

  if (!logado && !rotaLivre) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ detail: "Faça login para continuar." }, { status: 401 });
    }
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  if (logado && pathname === "/login") {
    const url = req.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // Tudo, menos arquivos estáticos do Next e arquivos com extensão (imagens, favicon...).
  matcher: ["/((?!_next/static|_next/image|.*\\..*).*)"],
};
