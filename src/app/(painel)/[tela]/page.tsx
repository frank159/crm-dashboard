import { notFound } from "next/navigation";
import { tela } from "@/lib/telas";

export async function generateMetadata({ params }: { params: Promise<{ tela: string }> }) {
  const { tela: slug } = await params;
  return { title: tela(slug)?.nome ?? "Não encontrada" };
}

export default async function TelaEmConstrucao({ params }: { params: Promise<{ tela: string }> }) {
  const { tela: slug } = await params;
  const t = tela(slug);
  if (!t) notFound();

  return (
    <main className="mx-auto max-w-3xl px-5 py-8 md:px-10 md:py-12">
      <h1 className="largo text-4xl font-extrabold md:text-5xl">{t.nome}</h1>
      <p className="mb-8 mt-2 max-w-xl text-suave">{t.resumo}</p>

      <div className="border-2 border-dashed border-tinta bg-superficie p-5">
        <p className="mb-3 font-bold">Esta tela ainda não foi construída.</p>
        <p className="mb-2 text-sm text-suave">A API já tem as rotas para ela:</p>
        <ul className="space-y-1 text-sm">
          {t.rotas.map((r) => (
            <li key={r}>
              <code className="bg-papel px-1.5 py-0.5">{r}</code>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
