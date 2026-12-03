export type RegistroCRM = Record<string, unknown>;

export async function chamarCRM<T = unknown>(caminho: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const resposta = await fetch(`/api/crm${caminho}`, { ...init, headers, cache: "no-store" });
  const texto = await resposta.text();
  let dados: unknown = null;
  if (texto) {
    try {
      dados = JSON.parse(texto);
    } catch {
      dados = texto;
    }
  }
  if (!resposta.ok) {
    const corpo = dados as { detail?: unknown; mensagem?: unknown } | null;
    const detalhe = corpo && typeof corpo === "object" ? corpo.detail ?? corpo.mensagem : null;
    const mensagem = Array.isArray(detalhe)
      ? detalhe.map((item) => typeof item === "object" && item && "msg" in item ? String(item.msg) : String(item)).join("; ")
      : typeof detalhe === "string" ? detalhe : typeof dados === "string" && dados ? dados : `A API respondeu ${resposta.status}.`;
    throw new Error(mensagem);
  }
  return dados as T;
}

export function extrairLista<T extends RegistroCRM = RegistroCRM>(valor: unknown, chaves: string[] = []): T[] {
  if (Array.isArray(valor)) return valor as T[];
  if (!valor || typeof valor !== "object") return [];
  const registro = valor as Record<string, unknown>;
  for (const chave of [...chaves, "items", "results", "registros", "data"]) {
    const candidato = registro[chave];
    if (Array.isArray(candidato)) return candidato as T[];
    if (candidato && typeof candidato === "object") {
      const interno = extrairLista<T>(candidato, chaves);
      if (interno.length) return interno;
    }
  }
  return [];
}

export function textoCampo(registro: RegistroCRM, chaves: string[], padrao = "—"): string {
  for (const chave of chaves) {
    const valor = registro[chave];
    if (typeof valor === "string" && valor.trim()) return valor.trim();
    if (typeof valor === "number") return String(valor);
    if (valor && typeof valor === "object") {
      const interno = valor as Record<string, unknown>;
      const nome = interno.nome ?? interno.name ?? interno.titulo ?? interno.label;
      if (typeof nome === "string" && nome.trim()) return nome.trim();
    }
  }
  return padrao;
}

export function idCampo(registro: RegistroCRM): string | null {
  const valor = registro.id ?? registro.lead_id ?? registro.usuario_id;
  return typeof valor === "number" || typeof valor === "string" ? String(valor) : null;
}

export function ativoCampo(registro: RegistroCRM): boolean | null {
  for (const chave of ["ativo", "active", "is_active", "habilitado"]) {
    if (typeof registro[chave] === "boolean") return registro[chave] as boolean;
    if (registro[chave] === 1 || registro[chave] === 0) return registro[chave] === 1;
  }
  return null;
}

export function numeroCampo(registro: RegistroCRM, chaves: string[]): number | null {
  for (const chave of chaves) {
    const valor = registro[chave];
    if (typeof valor === "number" && Number.isFinite(valor)) return valor;
    if (typeof valor === "string" && valor.trim() && Number.isFinite(Number(valor))) return Number(valor);
  }
  return null;
}
