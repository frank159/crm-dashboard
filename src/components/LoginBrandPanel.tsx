"use client";

import { useEffect, useState } from "react";
import { Carimbo } from "@/components/Carimbo";
import { usePersonalizacao } from "@/components/PersonalizacaoProvider";

export function LoginBrandPanel() {
  const { personalizacao, pronto } = usePersonalizacao();
  const imagem = pronto ? personalizacao.imagemLogin : "";
  const [imagemFalhou, setImagemFalhou] = useState(false);
  const imagemDisponivel = Boolean(imagem) && !imagemFalhou;

  useEffect(() => { setImagemFalhou(false); }, [imagem]);

  return (
    <section className="relative flex min-h-[300px] flex-col justify-between gap-8 overflow-hidden bg-escarlate p-8 text-papel md:min-h-screen md:p-12">
      {imagemDisponivel && (
        // A imagem escolhida na personalização substitui completamente o carimbo animado.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imagem} alt="Imagem de apresentação do CRM" onError={() => setImagemFalhou(true)} className="absolute inset-0 h-full w-full object-cover" />
      )}
      {imagemDisponivel && <div className="absolute inset-0 bg-gradient-to-br from-black/65 via-black/30 to-black/45" aria-hidden="true" />}

      <div className="relative z-10 flex items-center gap-3">
        {personalizacao.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={personalizacao.logo} alt="Logotipo" className="max-h-12 max-w-40 object-contain" />
        ) : null}
        <p className="largo text-2xl font-extrabold">{personalizacao.nome || "CRM"}</p>
      </div>

      <div className="relative z-10 mx-auto flex w-full flex-1 items-center justify-center py-8">
        {!pronto ? (
          <div className="h-44 w-44 animate-pulse rounded-full border border-papel/30 md:h-64 md:w-64" aria-hidden="true" />
        ) : !imagemDisponivel ? (
          <Carimbo className="w-44 md:w-[min(34vw,440px)]" />
        ) : null}
      </div>

      <p className="relative z-10 max-w-sm text-lg font-semibold">{personalizacao.mensagemLogin}</p>
    </section>
  );
}
