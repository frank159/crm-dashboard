"use client";

import { createContext, useContext } from "react";

export type PapelCRM = "admin" | "coordenador" | "marketing" | "atendente";
export type UsuarioSessaoCRM = { id: number; nome: string; email: string; papel: PapelCRM };
const ContextoSessao = createContext<UsuarioSessaoCRM | null>(null);

export function SessaoProvider({ usuario, children }: { usuario: UsuarioSessaoCRM | null; children: React.ReactNode }) {
  return <ContextoSessao.Provider value={usuario}>{children}</ContextoSessao.Provider>;
}

export function useSessao() {
  const usuario = useContext(ContextoSessao);
  if (!usuario) throw new Error("useSessao precisa estar dentro de SessaoProvider.");
  return usuario;
}
