import { z } from "zod";

export const telefoneSchema = z.object({
  telefone: z.string().min(8, "Informe um telefone válido."),
});

export const registerSchema = z.object({
  telefone: z.string().min(8, "Informe um telefone válido."),
  nome: z
    .string()
    .trim()
    .min(2, "Nome deve ter entre 2 e 40 caracteres.")
    .max(40, "Nome deve ter entre 2 e 40 caracteres."),
  codigo: z.string().optional(),
});

export const perfilSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Nome deve ter entre 2 e 40 caracteres.")
    .max(40, "Nome deve ter entre 2 e 40 caracteres."),
});

const topListaSchema = z
  .array(z.string().trim().max(160, "Item do top 5 muito longo."))
  .max(5, "O top 5 aceita no máximo 5 itens.")
  .optional();

export const perfilCompletoSchema = z.object({
  nome: perfilSchema.shape.nome,
  nickname: z
    .string()
    .max(80, "Nickname muito longo.")
    .optional()
    .nullable(),
  redes: z
    .array(
      z.object({
        titulo: z.string().max(60, "Título do link muito longo."),
        url: z.string().max(300, "Link muito longo."),
      })
    )
    .max(20, "Você pode adicionar no máximo 20 links.")
    .optional(),
  top_bandas: topListaSchema,
  top_albuns: topListaSchema,
  top_musicas: topListaSchema,
  /** data URL JPEG/PNG/WebP, ou null para remover */
  foto: z
    .union([z.string().max(450_000, "Foto muito grande."), z.null()])
    .optional(),
});

export const notaSchema = z.object({
  nota: z
    .number({ invalid_type_error: "Nota deve ser um número." })
    .min(0, "Nota mínima é 0.")
    .max(10, "Nota máxima é 10.")
    .refine((n) => Math.round(n * 10) / 10 === n, {
      message: "Nota deve ter no máximo 1 casa decimal.",
    }),
});

export const capaSchema = z.object({
  // string vazia / null = remover capa (para o sync buscar de novo)
  capa_url: z
    .union([z.string().url("URL inválida."), z.literal(""), z.null()])
    .transform((v) => (v === "" || v == null ? null : v)),
});

const textoOpcional = (max: number) =>
  z
    .union([z.string().max(max), z.number(), z.null()])
    .optional()
    .transform((v) => {
      if (v == null) return null;
      const t = String(v).trim();
      return t ? t : null;
    });

export const albumAdminSchema = z.object({
  slug: z.string().trim().min(1, "Informe o slug.").max(180, "Slug muito longo."),
  episodio: z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((v, ctx) => {
      if (v == null || v === "") return null;
      const n = typeof v === "number" ? v : Number(String(v).trim());
      if (!Number.isInteger(n) || n < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Episódio inválido.",
        });
        return z.NEVER;
      }
      return n;
    }),
  banda: z.string().trim().min(1, "Informe a banda.").max(200, "Banda muito longa."),
  album: z.string().trim().min(1, "Informe o álbum.").max(200, "Álbum muito longo."),
  nota_podcast: z
    .union([z.number(), z.string()])
    .transform((v) =>
      typeof v === "number" ? v : Number(String(v).trim().replace(",", "."))
    )
    .refine((n) => Number.isFinite(n) && n >= 0 && n <= 10, {
      message: "A nota do podcast deve estar entre 0 e 10.",
    })
    .refine((n) => Math.round(n * 10) / 10 === n, {
      message: "A nota deve ter no máximo 1 casa decimal.",
    }),
  capa_url: z
    .union([z.string().url("URL da capa inválida."), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v == null ? null : v)),
  ano: z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((v, ctx) => {
      if (v == null || v === "") return null;
      const n = typeof v === "number" ? v : Number(String(v).trim());
      if (!Number.isInteger(n) || n < 1900 || n > 2100) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Ano inválido.",
        });
        return z.NEVER;
      }
      return n;
    }),
  generos: z.union([z.array(z.string()), z.string(), z.null()]).optional(),
  deezer_album_id: z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((v, ctx) => {
      if (v == null || v === "") return null;
      const n = typeof v === "number" ? v : Number(String(v).trim());
      if (!Number.isInteger(n) || n <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "ID do Deezer inválido.",
        });
        return z.NEVER;
      }
      return n;
    }),
  ativo: z.boolean().optional(),
  senha: textoOpcional(200),
});

export const albumAdminCreateSchema = albumAdminSchema.extend({
  slug: z
    .string()
    .trim()
    .max(180, "Slug muito longo.")
    .optional()
    .or(z.literal("")),
});

export const adminPadrinhoPatchSchema = z
  .object({
    nome: z
      .string()
      .trim()
      .min(2, "Nome deve ter entre 2 e 40 caracteres.")
      .max(40, "Nome deve ter entre 2 e 40 caracteres.")
      .optional(),
    ativo: z.boolean().optional(),
    eh_caster: z.boolean().optional(),
    senha: z.string().optional(),
  })
  .refine(
    (d) => d.nome != null || d.ativo != null || d.eh_caster != null,
    {
      message: "Informe nome, ativo e/ou eh_caster.",
    }
  );

export const comentarioSchema = z.object({
  texto: z
    .string()
    .trim()
    .min(1, "Escreva um comentário.")
    .max(4000, "Comentário muito longo (máx. 4000)."),
  parent_id: z.string().uuid("Resposta inválida.").optional().nullable(),
  client_id: z.string().uuid("Idempotência inválida.").optional().nullable(),
});

export const comentarioReacaoSchema = z.object({
  valor: z.union([z.literal(1), z.literal(-1), z.literal(0)]),
});

export const comentarioFixarSchema = z.object({
  fixado: z.boolean(),
});

export const comentariosQuerySchema = z.object({
  ordem: z
    .enum(["recentes", "antigos", "relevantes"])
    .optional()
    .default("recentes"),
});

export const albunsQuerySchema = z.object({
  busca: z.string().optional().default(""),
  banda: z.string().optional().default(""),
  genero: z.string().optional().default(""),
  ano: z.coerce.number().int().min(1900).max(2100).optional(),
  ordem: z
    .enum([
      "recentes",
      "podcast",
      "padrinhos",
      "votos",
      "comentarios",
      "az",
    ])
    .optional()
    .default("recentes"),
  pagina: z.coerce.number().int().min(1).optional().default(1),
  por_pagina: z.coerce.number().int().min(1).max(50).optional().default(20),
  nota_min: z.coerce.number().min(0).max(10).optional(),
  nota_max: z.coerce.number().min(0).max(10).optional(),
  filtro_nota: z.enum(["podcast", "padrinhos"]).optional().default("podcast"),
  /** Só álbuns em que o padrinho logado ainda não votou */
  sem_nota: z
    .union([z.literal("1"), z.literal("true"), z.literal("0"), z.literal("")])
    .optional()
    .transform((v) => v === "1" || v === "true"),
});

const batalhaItemSchema = z.object({
  titulo: z
    .string()
    .trim()
    .min(1, "Informe o título do item.")
    .max(200, "Título do item muito longo."),
  imagem_url: z
    .union([z.string().url("URL de imagem inválida."), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v == null ? null : v)),
});

export const criarBatalhaSchema = z.object({
  titulo: z
    .string()
    .trim()
    .min(3, "Título deve ter entre 3 e 120 caracteres.")
    .max(120, "Título deve ter entre 3 e 120 caracteres."),
  encerramento_em: z.string().min(1, "Informe a data de encerramento.").transform(
    (s, ctx) => {
      const d = new Date(s);
      if (Number.isNaN(d.getTime())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Data de encerramento inválida.",
        });
        return z.NEVER;
      }
      return d.toISOString();
    }
  ),
  itens: z
    .array(batalhaItemSchema)
    .length(24, "A batalha precisa de exatamente 24 itens."),
});

export const editarBatalhaSchema = z.object({
  titulo: z
    .string()
    .trim()
    .min(3, "Título deve ter entre 3 e 120 caracteres.")
    .max(120, "Título deve ter entre 3 e 120 caracteres.")
    .optional(),
  encerramento_em: z
    .string()
    .min(1)
    .optional()
    .transform((s, ctx) => {
      if (s == null) return undefined;
      const d = new Date(s);
      if (Number.isNaN(d.getTime())) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Data inválida." });
        return z.NEVER;
      }
      return d.toISOString();
    }),
  senha: z.string().optional(),
});

export const batalhaVotoSchema = z.object({
  item_id: z.string().uuid("Item inválido."),
});
