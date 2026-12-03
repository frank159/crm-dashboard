export function ApiIndisponivel({ mensagem }: { mensagem: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-8">
      <div className="max-w-md border-2 border-tinta bg-superficie p-6 shadow-tinta">
        <h1 className="largo mb-2 text-2xl font-extrabold">A API não respondeu</h1>
        <p className="mb-5 text-suave">{mensagem} Confira se a crm-api está rodando e se CRM_API_URL aponta para ela.</p>
        <a href="/" className="inline-block border-2 border-tinta bg-tinta px-4 py-2 font-bold text-papel">
          Tentar de novo
        </a>
      </div>
    </main>
  );
}
