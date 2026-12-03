const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const inteiro = new Intl.NumberFormat("pt-BR");
const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const dinheiro = (v: number | string) => moeda.format(Number(v));
export const numero = (v: number | string) => inteiro.format(Number(v));
export const percentual = (v: number | string) => `${decimal.format(Number(v))}%`;

/** "2026-12-02" → "02/12/2026" (sem passar por Date, para não deslocar o dia por fuso). */
export function dataBR(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

export function horaBR(d: Date): string {
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0];
