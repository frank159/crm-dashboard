import type { Resumo } from "@/lib/api";
import { dinheiro, numero, percentual } from "@/lib/formatar";

type Celula = { rotulo: string; valor: string; alerta?: boolean; nota?: string };

export function KpiLedger({ r }: { r: Resumo }) {
  const celulas: Celula[] = [
    { rotulo: "Leads no período", valor: numero(r.total_leads) },
    { rotulo: "Em aberto", valor: numero(r.em_aberto) },
    {
      rotulo: "Aguardando resposta",
      valor: numero(r.aguardando_resposta),
      alerta: r.aguardando_resposta > 0,
      nota: r.aguardando_resposta > 0 ? "Ninguém respondeu ainda" : undefined,
    },
    { rotulo: "Ganhos", valor: numero(r.ganhos) },
    { rotulo: "Perdidos", valor: numero(r.perdidos) },
    { rotulo: "Conversão", valor: percentual(r.conversao_pct) },
    { rotulo: "Receita", valor: dinheiro(r.receita) },
    { rotulo: "Pipeline estimado", valor: dinheiro(r.pipeline_estimado) },
  ];

  return (
    // gap + fundo cor de tinta = as linhas divisórias da grade
    <dl className="grid grid-cols-2 gap-[2px] border-2 border-tinta bg-tinta shadow-tinta md:grid-cols-4">
      {celulas.map((c) => (
        <div key={c.rotulo} className="min-w-0 bg-superficie p-4">
          <dt className="text-sm text-suave">{c.rotulo}</dt>
          <dd
            className={
              "largo mt-1 break-words text-[clamp(1.25rem,2.2vw,1.9rem)] font-extrabold " + (c.alerta ? "text-escarlate" : "")
            }
          >
            {c.valor}
          </dd>
          {c.nota && <p className="mt-1 text-xs font-semibold text-escarlate">{c.nota}</p>}
        </div>
      ))}
    </dl>
  );
}
