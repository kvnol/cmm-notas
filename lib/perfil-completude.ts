import { TOP_LIMITE, type LinkRede } from "@/lib/padrinhos-perfil-shared";

export type CampoCompletude =
  | "foto"
  | "nickname"
  | "redes"
  | "top_bandas"
  | "top_albuns"
  | "top_musicas";

export const CAMPOS_COMPLETUDE: CampoCompletude[] = [
  "foto",
  "nickname",
  "redes",
  "top_bandas",
  "top_albuns",
  "top_musicas",
];

export const ROTULO_CAMPO_COMPLETUDE: Record<CampoCompletude, string> = {
  foto: "foto",
  nickname: "nickname",
  redes: "rede social",
  top_bandas: "Top 5 bandas",
  top_albuns: "Top 5 álbuns",
  top_musicas: "Top 5 músicas",
};

export type CompletudePerfil = {
  percentual: number;
  preenchidos: number;
  total: number;
  faltando: CampoCompletude[];
  completo: boolean;
};

function topCheio(lista: string[] | null | undefined): boolean {
  if (!Array.isArray(lista)) return false;
  return lista.filter((x) => typeof x === "string" && x.trim()).length >= TOP_LIMITE;
}

function temRede(redes: unknown): boolean {
  if (!Array.isArray(redes)) return false;
  return (redes as LinkRede[]).some(
    (r) => typeof r?.url === "string" && r.url.trim().length > 0
  );
}

/** Completude do perfil público editável (nome/telefone não contam — já vêm do cadastro). */
export function avaliarCompletudePerfil(p: {
  foto_url?: string | null;
  nickname?: string | null;
  redes?: unknown;
  top_bandas?: string[] | null;
  top_albuns?: string[] | null;
  top_musicas?: string[] | null;
}): CompletudePerfil {
  const ok: Record<CampoCompletude, boolean> = {
    foto: Boolean(p.foto_url?.trim()),
    nickname: Boolean(p.nickname?.trim()),
    redes: temRede(p.redes),
    top_bandas: topCheio(p.top_bandas),
    top_albuns: topCheio(p.top_albuns),
    top_musicas: topCheio(p.top_musicas),
  };

  const faltando = CAMPOS_COMPLETUDE.filter((c) => !ok[c]);
  const total = CAMPOS_COMPLETUDE.length;
  const preenchidos = total - faltando.length;
  const percentual = Math.round((100 * preenchidos) / total);

  return {
    percentual,
    preenchidos,
    total,
    faltando,
    completo: faltando.length === 0,
  };
}
