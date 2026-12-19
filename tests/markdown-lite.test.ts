import { describe, expect, it } from "vitest";
import {
  encurtarRotuloLink,
  markdownLiteParaHtml,
  scoreRelevancia,
} from "@/lib/markdown-lite";
import { montarArvoreComentarios } from "@/lib/comentarios";

describe("markdownLiteParaHtml", () => {
  it("aplica negrito, itálico e link seguro", () => {
    const html = markdownLiteParaHtml(
      "Olá **mundo** e *metal* em [site](https://example.com)"
    );
    expect(html).toContain("<strong>mundo</strong>");
    expect(html).toContain("<em>metal</em>");
    expect(html).toContain('href="https://example.com/"');
    expect(html).toContain("rel=\"noopener noreferrer nofollow\"");
  });

  it("escapa HTML cru", () => {
    const html = markdownLiteParaHtml('<script>alert(1)</script> **ok**');
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("<strong>ok</strong>");
  });

  it("bloqueia javascript: urls", () => {
    const html = markdownLiteParaHtml("[x](javascript:alert(1))");
    expect(html).not.toContain("javascript:");
    expect(html).toContain("x");
  });

  it("autolinka URL solta e www", () => {
    const html = markdownLiteParaHtml(
      "veja https://example.com/album e www.spotify.com/track"
    );
    expect(html).toContain('href="https://example.com/album"');
    expect(html).toContain('href="https://www.spotify.com/track"');
    expect(html).toContain(">www.spotify.com/track</a>");
  });

  it("encurta rótulo de URL longa e mantém href completo", () => {
    const longa =
      "https://example.com/path/muito/longo/com/varios/segmentos/para/testar/truncamento";
    const html = markdownLiteParaHtml(`olha ${longa}`);
    expect(html).toContain(`href="${longa}"`);
    expect(html).toContain("…</a>");
    expect(html).toContain(`title="${longa}"`);
    expect(html).not.toContain(`>${longa}</a>`);
  });

  it("não reprocessa URL já formatada em markdown", () => {
    const html = markdownLiteParaHtml("[Deezer](https://example.com/x)");
    expect(html).toContain(">Deezer</a>");
    expect(html.match(/<a /g)).toHaveLength(1);
  });
});

describe("encurtarRotuloLink", () => {
  it("mantém textos curtos e corta os longos", () => {
    expect(encurtarRotuloLink("curto")).toBe("curto");
    expect(encurtarRotuloLink("x".repeat(60)).endsWith("…")).toBe(true);
    expect(encurtarRotuloLink("x".repeat(60)).length).toBe(48);
  });
});

describe("score e ordenação", () => {
  it("score combina likes e respostas", () => {
    expect(scoreRelevancia(5, 1, 3)).toBe(5 - 1 + 6);
  });

  it("monta árvore e ordena por relevância", () => {
    const rows = [
      {
        id: "a",
        album_id: "alb",
        padrinho_id: "p1",
        parent_id: null,
        texto: "raiz fraca",
        sessao_jti: "j1",
        criado_em: "2026-01-01T00:00:00Z",
        atualizado_em: "2026-01-01T00:00:00Z",
        editado: false,
        padrinhos: { nome: "A" },
      },
      {
        id: "b",
        album_id: "alb",
        padrinho_id: "p2",
        parent_id: null,
        texto: "raiz forte",
        sessao_jti: "j2",
        criado_em: "2026-01-02T00:00:00Z",
        atualizado_em: "2026-01-02T00:00:00Z",
        editado: false,
        padrinhos: { nome: "B" },
      },
      {
        id: "c",
        album_id: "alb",
        padrinho_id: "p3",
        parent_id: "b",
        texto: "resposta",
        sessao_jti: "j3",
        criado_em: "2026-01-03T00:00:00Z",
        atualizado_em: "2026-01-03T00:00:00Z",
        editado: false,
        padrinhos: { nome: "C" },
      },
    ];

    const likesMap = new Map([
      ["a", { likes: 0, dislikes: 0 }],
      ["b", { likes: 2, dislikes: 0 }],
      ["c", { likes: 0, dislikes: 0 }],
    ]);

    const arvore = montarArvoreComentarios({
      rows,
      likesMap,
      meuVotoMap: new Map(),
      session: { sub: "p2", jti: "j2" },
      ordem: "relevantes",
    });

    expect(arvore[0].id).toBe("b");
    expect(arvore[0].respostas).toHaveLength(1);
    expect(arvore[0].pode_editar).toBe(true);
    expect(arvore[1].pode_editar).toBe(false);
  });

  it("mantém fixados no topo mesmo com ordem recentes", () => {
    const rows = [
      {
        id: "a",
        album_id: "alb",
        padrinho_id: "p1",
        parent_id: null,
        texto: "recente",
        sessao_jti: "j1",
        criado_em: "2026-01-03T00:00:00Z",
        atualizado_em: "2026-01-03T00:00:00Z",
        editado: false,
        fixado_em: null,
        padrinhos: { nome: "A" },
      },
      {
        id: "b",
        album_id: "alb",
        padrinho_id: "p2",
        parent_id: null,
        texto: "fixado antigo",
        sessao_jti: "j2",
        criado_em: "2026-01-01T00:00:00Z",
        atualizado_em: "2026-01-01T00:00:00Z",
        editado: false,
        fixado_em: "2026-01-02T00:00:00Z",
        padrinhos: { nome: "B" },
      },
    ];

    const arvore = montarArvoreComentarios({
      rows,
      likesMap: new Map(),
      meuVotoMap: new Map(),
      session: { sub: "p2", jti: "j2" },
      ordem: "recentes",
      podeFixar: true,
    });

    expect(arvore[0].id).toBe("b");
    expect(arvore[0].fixado).toBe(true);
    expect(arvore[0].pode_fixar).toBe(true);
    expect(arvore[1].id).toBe("a");
    expect(arvore[1].fixado).toBe(false);
  });
});
