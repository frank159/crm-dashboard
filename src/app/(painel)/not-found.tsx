import Link from "next/link";

export default function NaoEncontrada() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-12 md:px-10">
      <h1 className="largo text-4xl font-extrabold">Página não encontrada</h1>
      <p className="mb-6 mt-2 text-suave">Esse endereço não existe no CRM.</p>
      <Link href="/" className="inline-block border-2 border-tinta bg-tinta px-4 py-2 font-bold text-papel">
        Ir para a visão geral
      </Link>
    </main>
  );
}
