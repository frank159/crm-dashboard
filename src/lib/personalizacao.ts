export type CoresCRM = {
  papel: string;
  superficie: string;
  tinta: string;
  suave: string;
  destaque: string;
  azul: string;
  verde: string;
};

export type PersonalizacaoCRM = {
  nome: string;
  mensagemLogin: string;
  logo: string;
  imagemLogin: string;
  cores: CoresCRM;
};

export const CHAVE_PERSONALIZACAO = "guara-crm-personalizacao-v1";

export const PERSONALIZACAO_PADRAO: PersonalizacaoCRM = {
  nome: "Guará CRM",
  mensagemLogin: "Leads, funil e atendimento do estúdio num lugar só.",
  logo: "",
  imagemLogin: "",
  cores: {
    papel: "#FAFADC",
    superficie: "#FFFDF0",
    tinta: "#171717",
    suave: "#5A7A8A",
    destaque: "#8B0000",
    azul: "#5A7A8A",
    verde: "#28734D",
  },
};

export const PALETAS = [
  {
    nome: "Guará",
    cores: PERSONALIZACAO_PADRAO.cores,
  },
  {
    nome: "Oceano",
    cores: { papel: "#EDF6F8", superficie: "#FFFFFF", tinta: "#142E3A", suave: "#527887", destaque: "#087E8B", azul: "#2364AA", verde: "#28734D" },
  },
  {
    nome: "Floresta",
    cores: { papel: "#EEF3E8", superficie: "#FBFFF7", tinta: "#1D2C22", suave: "#627966", destaque: "#A34A2A", azul: "#406A54", verde: "#28734D" },
  },
  {
    nome: "Grafite",
    cores: { papel: "#E9E9EC", superficie: "#FFFFFF", tinta: "#202027", suave: "#686873", destaque: "#C43D52", azul: "#4655B5", verde: "#28734D" },
  },
  {
    nome: "Lavanda",
    cores: { papel: "#F2EFF9", superficie: "#FFFFFF", tinta: "#272238", suave: "#766B91", destaque: "#9B416F", azul: "#6251B5", verde: "#28734D" },
  },
] as const;

export function validarPersonalizacao(valor: unknown): PersonalizacaoCRM {
  if (!valor || typeof valor !== "object") return PERSONALIZACAO_PADRAO;
  const dado = valor as Partial<PersonalizacaoCRM>;
  const cores: Partial<CoresCRM> = dado.cores && typeof dado.cores === "object" ? dado.cores : {};
  const corValida = (valor: unknown, padrao: string) =>
    typeof valor === "string" && /^#[0-9a-fA-F]{6}$/.test(valor) ? valor : padrao;
  return {
    nome: typeof dado.nome === "string" ? dado.nome.slice(0, 48) : PERSONALIZACAO_PADRAO.nome,
    mensagemLogin: typeof dado.mensagemLogin === "string" ? dado.mensagemLogin.slice(0, 180) : PERSONALIZACAO_PADRAO.mensagemLogin,
    logo: typeof dado.logo === "string" && dado.logo.startsWith("data:image/") ? dado.logo : "",
    imagemLogin: typeof dado.imagemLogin === "string" && dado.imagemLogin.startsWith("data:image/") ? dado.imagemLogin : "",
    cores: {
      papel: corValida(cores.papel, PERSONALIZACAO_PADRAO.cores.papel),
      superficie: corValida(cores.superficie, PERSONALIZACAO_PADRAO.cores.superficie),
      tinta: corValida(cores.tinta, PERSONALIZACAO_PADRAO.cores.tinta),
      suave: corValida(cores.suave, PERSONALIZACAO_PADRAO.cores.suave),
      destaque: corValida(cores.destaque, PERSONALIZACAO_PADRAO.cores.destaque),
      azul: corValida(cores.azul, PERSONALIZACAO_PADRAO.cores.azul),
      verde: corValida(cores.verde, PERSONALIZACAO_PADRAO.cores.verde),
    },
  };
}
