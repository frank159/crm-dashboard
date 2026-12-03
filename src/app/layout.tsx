import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
import { PersonalizacaoProvider } from "@/components/PersonalizacaoProvider";

// Uma família só: a personalidade vem do eixo de largura (títulos largos, interface em largura normal).
// Se o build reclamar de `axes`, apague essa linha: a fonte continua funcionando, só sem a versão larga.
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], display: "swap", variable: "--font-archivo" });

export const metadata: Metadata = {
  title: { default: "CRM · Guará Estúdio", template: "%s · CRM Guará" },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={archivo.variable}>
      <body className="min-h-screen font-sans text-tinta antialiased"><PersonalizacaoProvider>{children}</PersonalizacaoProvider></body>
    </html>
  );
}
