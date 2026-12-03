export function CarregandoPagina({ mensagem = "Carregando os dados do CRM…" }: { mensagem?: string }) {
  return (
    <main className="mx-auto flex min-h-[55vh] max-w-5xl items-center justify-center px-5 py-12" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="h-12 w-12 animate-spin rounded-full border-4 border-tinta/20 border-t-tinta" aria-hidden="true" />
        <div>
          <p className="font-bold">Só um instante</p>
          <p className="mt-1 text-sm text-suave">{mensagem}</p>
        </div>
      </div>
    </main>
  );
}
