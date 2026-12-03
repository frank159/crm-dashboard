"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  CHAVE_PERSONALIZACAO,
  PERSONALIZACAO_PADRAO,
  validarPersonalizacao,
  type PersonalizacaoCRM,
} from "@/lib/personalizacao";

type AlteracoesPersonalizacao = Omit<Partial<PersonalizacaoCRM>, "cores"> & { cores?: Partial<PersonalizacaoCRM["cores"]> };

type ContextoPersonalizacao = {
  personalizacao: PersonalizacaoCRM;
  atualizar: (alteracoes: AlteracoesPersonalizacao) => void;
  restaurar: () => void;
  pronto: boolean;
  erroPersistencia: string | null;
  avisoLeitura: string | null;
};

const Contexto = createContext<ContextoPersonalizacao | null>(null);

export function PersonalizacaoProvider({ children }: { children: React.ReactNode }) {
  const [personalizacao, setPersonalizacao] = useState(PERSONALIZACAO_PADRAO);
  const [pronto, setPronto] = useState(false);
  const [erroPersistencia, setErroPersistencia] = useState<string | null>(null);
  const [avisoLeitura, setAvisoLeitura] = useState<string | null>(null);

  useEffect(() => {
    try {
      const salva = window.localStorage.getItem(CHAVE_PERSONALIZACAO);
      if (salva) setPersonalizacao(validarPersonalizacao(JSON.parse(salva)));
    } catch {
      setAvisoLeitura("O navegador não permitiu ler a personalização anterior. A identidade visual pode ter voltado ao padrão neste dispositivo.");
    } finally {
      setPronto(true);
    }
  }, []);

  useEffect(() => {
    if (!pronto) return;
    const raiz = document.documentElement;
    const tituloDaPagina = document.title.split(" · CRM")[0];
    document.title = `${tituloDaPagina} · CRM ${personalizacao.nome || ""}`.trim();
    const { cores } = personalizacao;
    raiz.style.setProperty("--papel", cores.papel);
    raiz.style.setProperty("--superficie", cores.superficie);
    raiz.style.setProperty("--tinta", cores.tinta);
    raiz.style.setProperty("--tinta-suave", cores.suave);
    raiz.style.setProperty("--escarlate", cores.destaque);
    raiz.style.setProperty("--azul", cores.azul);
    raiz.style.setProperty("--verde", cores.verde);
    try {
      window.localStorage.setItem(CHAVE_PERSONALIZACAO, JSON.stringify(personalizacao));
      setErroPersistencia(null);
    } catch {
      // A interface não deve afirmar que uma alteração foi persistida se a cota/armazenamento falhar.
      setErroPersistencia("Não foi possível salvar a personalização neste navegador. Remova imagens maiores ou libere espaço no armazenamento do site e tente novamente.");
    }
  }, [personalizacao, pronto]);

  const valor = useMemo<ContextoPersonalizacao>(() => ({
    personalizacao,
    atualizar: (alteracoes) => setPersonalizacao((atual) => validarPersonalizacao({ ...atual, ...alteracoes, cores: { ...atual.cores, ...alteracoes.cores } })),
    restaurar: () => setPersonalizacao(PERSONALIZACAO_PADRAO),
    pronto,
    erroPersistencia,
    avisoLeitura,
  }), [personalizacao, pronto, erroPersistencia, avisoLeitura]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function usePersonalizacao() {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error("usePersonalizacao precisa estar dentro de PersonalizacaoProvider.");
  return contexto;
}
