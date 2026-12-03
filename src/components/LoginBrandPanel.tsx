"use client";

import { Carimbo } from "@/components/Carimbo";
import { usePersonalizacao } from "@/components/PersonalizacaoProvider";

export function LoginBrandPanel() {
  const { personalizacao } = usePersonalizacao();
  const imagem = personalizacao.imagemLogin;

  return (
    <section
      className="relative flex min-h-[300px] flex-col justify-between gap-8 overflow-hidden bg-escarlate p-8 text-papel md:min-h-screen md:p-12"
      style={imagem ? { backgroundImage: `linear-gradient(135deg, rgba(20, 15, 15, .58), rgba(20, 15, 15, .25)), url("${imagem}")`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
    >
      <div className="relative z-10 flex items-center gap-3">
        {personalizacao.logo ? (
          // A imagem é um arquivo escolhido pelo próprio administrador e armazenado localmente.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={personalizacao.logo} alt="Logotipo" className="max-h-12 max-w-40 object-contain" />
        ) : null}
        <p className="largo text-2xl font-extrabold">{personalizacao.nome || "CRM"}</p>
      </div>
      <div className="relative z-10 mx-auto">
        <Carimbo className="w-44 md:w-[min(34vw,440px)]" />
      </div>
      <p className="relative z-10 max-w-sm text-lg font-semibold">{personalizacao.mensagemLogin}</p>
    </section>
  );
}
