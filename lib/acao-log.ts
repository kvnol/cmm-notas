import {
  adminAutorizado,
  nivelAcesso,
  type NivelAcesso,
} from "@/lib/admin-auth";
import { getSession } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";

export type CategoriaAcao =
  | "auth"
  | "perfil"
  | "seguranca"
  | "voto"
  | "comentario"
  | "batalha"
  | "conta"
  | "admin";

export type ResultadoAcao = "sucesso" | "erro";

export type AtorTipo =
  | "anon"
  | "padrinho"
  | "editor"
  | "admin"
  | "dono"
  | "sistema"
  | "cron";

export type RegistrarAcaoInput = {
  categoria: CategoriaAcao;
  acao: string;
  resultado: ResultadoAcao;
  detalhe: string;
  ator?: {
    tipo: AtorTipo;
    id?: string | null;
    nome?: string | null;
  };
  alvo?: {
    tipo?: string;
    id?: string;
    rotulo?: string;
  };
  erro?: {
    resumo?: string;
    detalhe?: unknown;
  };
  meta?: Record<string, unknown>;
};

const SENSIVEL =
  /(senha|password|token|secret|totp_secret|service_role|authorization|bearer|cookie|jwt)/i;

export function mascararEmail(email: string): string {
  const t = email.trim().toLowerCase();
  const arroba = t.indexOf("@");
  if (arroba < 1) return "***";
  const local = t.slice(0, arroba);
  const dominio = t.slice(arroba + 1);
  const visivel = local.slice(0, Math.min(2, local.length));
  return `${visivel}***@${dominio}`;
}

export function mascararTelefone(telefone: string): string {
  const d = telefone.replace(/\D/g, "");
  if (d.length < 4) return "****";
  return `***${d.slice(-4)}`;
}

export function sanitizarTextoLog(valor: string, max = 2000): string {
  let s = valor.slice(0, max);
  s = s.replace(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    (m) => mascararEmail(m)
  );
  s = s.replace(/\b\d{10,15}\b/g, (m) => mascararTelefone(m));
  return s;
}

export function sanitizarErroDetalhe(erro: unknown): string {
  let bruto: string;
  if (erro instanceof Error) {
    bruto = `${erro.name}: ${erro.message}`;
    if (erro.cause) {
      bruto += `\nCausa: ${String(erro.cause)}`;
    }
  } else if (typeof erro === "object" && erro && "message" in erro) {
    bruto = String((erro as { message?: unknown }).message ?? erro);
  } else {
    bruto = String(erro);
  }
  bruto = sanitizarTextoLog(bruto, 4000);
  if (SENSIVEL.test(bruto)) {
    return "Detalhe omitido (possível dado sensível).";
  }
  return bruto;
}

export function sanitizarMeta(
  meta: Record<string, unknown> | undefined
): Record<string, unknown> {
  if (!meta) return {};
  const out: Record<string, unknown> = {};
  for (const [chave, valor] of Object.entries(meta)) {
    if (SENSIVEL.test(chave)) continue;
    if (typeof valor === "string") {
      if (chave.includes("email")) {
        out[chave] = mascararEmail(valor);
      } else if (chave.includes("telefone")) {
        out[chave] = mascararTelefone(valor);
      } else if (SENSIVEL.test(valor)) {
        continue;
      } else {
        out[chave] = sanitizarTextoLog(valor, 500);
      }
    } else if (
      typeof valor === "number" ||
      typeof valor === "boolean" ||
      valor === null
    ) {
      out[chave] = valor;
    }
  }
  return out;
}

export function colunaAcoesLogAusente(
  err: { message?: string; code?: string } | null | undefined
): boolean {
  const mensagem = err?.message ?? "";
  if (err?.code === "42P01" || err?.code === "PGRST205") {
    return /acoes_log/i.test(mensagem);
  }
  return /acoes_log|relation.*acoes_log.*does not exist/i.test(mensagem);
}

function nivelParaAtorTipo(nivel: NivelAcesso | null): AtorTipo {
  if (nivel === "dono") return "dono";
  if (nivel === "admin") return "admin";
  if (nivel === "editor") return "editor";
  return "padrinho";
}

/** Resolve quem executou a ação (sessão padrinho ou senha master). */
export async function resolverAtor(
  req: Request,
  senha?: string | null
): Promise<{ tipo: AtorTipo; id?: string; nome?: string }> {
  if (adminAutorizado(req, senha)) {
    return { tipo: "dono", nome: "Master (admin)" };
  }
  const nivel = await nivelAcesso(req, senha);
  if (nivel === "admin" || nivel === "editor") {
    const session = await getSession();
    return {
      tipo: nivelParaAtorTipo(nivel),
      id: session?.sub,
      nome: session?.nome,
    };
  }
  const session = await getSession();
  if (session) {
    return { tipo: "padrinho", id: session.sub, nome: session.nome };
  }
  return { tipo: "anon" };
}

export async function registrarAcao(input: RegistrarAcaoInput): Promise<void> {
  try {
    const supabase = getSupabase();
    const { error } = await supabase.from("acoes_log").insert({
      categoria: input.categoria,
      acao: input.acao.slice(0, 120),
      resultado: input.resultado,
      ator_tipo: input.ator?.tipo ?? "sistema",
      ator_id: input.ator?.id ?? null,
      ator_nome: input.ator?.nome
        ? sanitizarTextoLog(input.ator.nome, 120)
        : null,
      alvo_tipo: input.alvo?.tipo?.slice(0, 60) ?? null,
      alvo_id: input.alvo?.id?.slice(0, 120) ?? null,
      alvo_rotulo: input.alvo?.rotulo
        ? sanitizarTextoLog(input.alvo.rotulo, 240)
        : null,
      detalhe: sanitizarTextoLog(input.detalhe, 500),
      erro_resumo: input.erro?.resumo
        ? sanitizarTextoLog(input.erro.resumo, 240)
        : null,
      erro_detalhe:
        input.resultado === "erro" && input.erro?.detalhe != null
          ? sanitizarErroDetalhe(input.erro.detalhe)
          : null,
      meta: sanitizarMeta(input.meta),
    });
    if (error && !colunaAcoesLogAusente(error)) {
      console.error("[acoes_log]", error);
    }
  } catch (e) {
    console.error("[acoes_log] falha ao registrar", e);
  }
}

export function logAcao(input: RegistrarAcaoInput): void {
  void registrarAcao(input);
}

export type AcaoLogRow = {
  id: string;
  criado_em: string;
  categoria: CategoriaAcao;
  acao: string;
  resultado: ResultadoAcao;
  ator_tipo: AtorTipo;
  ator_id: string | null;
  ator_nome: string | null;
  alvo_tipo: string | null;
  alvo_id: string | null;
  alvo_rotulo: string | null;
  detalhe: string;
  erro_resumo: string | null;
  erro_detalhe: string | null;
  meta: Record<string, unknown>;
};