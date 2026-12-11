import { describe, expect, it } from "vitest";
import {
  albumJaExiste,
  lerGeneros,
  normalizarSlugAlbum,
  slugDisponivel,
} from "@/lib/albuns-admin";
import {
  dadosAlbumDeezer,
  extrairIdDeezer,
  sugestoesAlbumDeezer,
} from "@/lib/deezer-album-admin";
import { albumAdminCreateSchema, albumAdminSchema } from "@/lib/validators";

const existente = {
  slug: "iron-maiden-powerslave",
  episodio: 12,
  banda: "Iron Maiden",
  album: "Powerslave",
  planilha_slug: "iron-maiden-powerslave",
  planilha_episodio: 12,
  planilha_banda: "Iron Maiden",
  planilha_album: "Powerslave",
};

describe("albumJaExiste", () => {
  it("reconhece o slug original da planilha depois de uma edição", () => {
    expect(
      albumJaExiste(
        {
          slug: "iron-maiden-powerslave",
          episodio: 12,
          banda: "Iron Maiden",
          album: "Powerslave",
        },
        [
          {
            ...existente,
            slug: "maiden-powerslave-editado",
            banda: "Maiden",
            album: "Powerslave (editado)",
          },
        ]
      )
    ).toBe(true);
  });

  it("reconhece o álbum pelos nomes atuais quando ainda não foi editado", () => {
    expect(
      albumJaExiste(
        {
          slug: "outro-slug",
          episodio: 12,
          banda: "Iron Maiden",
          album: "Powerslave",
        },
        [
          {
            slug: "slug-antigo",
            episodio: 12,
            banda: "Iron Maiden",
            album: "Powerslave",
          },
        ]
      )
    ).toBe(true);
  });

  it("trata linha nova como inexistente", () => {
    expect(
      albumJaExiste(
        {
          slug: "metallica-ride-the-lightning",
          episodio: 40,
          banda: "Metallica",
          album: "Ride the Lightning",
        },
        [existente]
      )
    ).toBe(false);
  });
});

describe("slugDisponivel", () => {
  it("mantém o slug livre e desvia de colisão", () => {
    expect(slugDisponivel("novo-album", new Set(), 3)).toBe("novo-album");
    expect(
      slugDisponivel("novo-album", new Set(["novo-album"]), 3)
    ).toBe("novo-album-ep3");
  });
});

describe("edição de álbum", () => {
  it("normaliza gêneros e slug", () => {
    expect(lerGeneros("Metal, Thrash, metal")).toEqual(["Metal", "Thrash"]);
    expect(normalizarSlugAlbum("Iron Maiden / Powerslave")).toBe(
      "iron-maiden-powerslave"
    );
  });

  it("aceita os campos editáveis e recusa nota inválida", () => {
    const ok = albumAdminSchema.safeParse({
      slug: "iron-maiden-powerslave",
      episodio: "12",
      banda: "Iron Maiden",
      album: "Powerslave",
      nota_podcast: "9,5",
      capa_url: "",
      ano: "1984",
      generos: "Metal, Heavy Metal",
      deezer_album_id: "123",
      ativo: true,
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.nota_podcast).toBe(9.5);
      expect(ok.data.capa_url).toBeNull();
      expect(ok.data.deezer_album_id).toBe(123);
    }

    const ruim = albumAdminSchema.safeParse({
      slug: "x",
      banda: "Iron Maiden",
      album: "Powerslave",
      nota_podcast: 11,
    });
    expect(ruim.success).toBe(false);
  });

  it("permite cadastro sem slug informado", () => {
    const ok = albumAdminCreateSchema.safeParse({
      slug: "",
      banda: "Iron Maiden",
      album: "Powerslave",
      nota_podcast: "8.0",
    });
    expect(ok.success).toBe(true);
  });
});

describe("dados do Deezer para o admin", () => {
  it("lê ID e link do álbum", () => {
    expect(extrairIdDeezer("302127")).toBe(302127);
    expect(extrairIdDeezer("https://www.deezer.com/br/album/302127")).toBe(
      302127
    );
    expect(extrairIdDeezer("Iron Maiden Powerslave")).toBeNull();
  });

  it("monta os campos do álbum a partir do Deezer", () => {
    const dados = dadosAlbumDeezer({
      id: 302127,
      title: "Discovery",
      release_date: "2001-03-07",
      cover_xl: "https://cdn-images.dzcdn.net/images/cover/abc/1000x1000.jpg",
      artist: { name: "Daft Punk" },
      genres: { data: [{ name: "Electro" }, { name: "Pop" }] },
    });
    expect(dados).toEqual({
      deezer_album_id: 302127,
      banda: "Daft Punk",
      album: "Discovery",
      ano: 2001,
      generos: ["Electro", "Pop"],
      capa_url: "https://cdn-images.dzcdn.net/images/cover/abc/1000x1000.jpg",
    });
  });

  it("lista sugestões de álbum com artista", () => {
    expect(
      sugestoesAlbumDeezer({
        data: [
          {
            id: 10,
            title: "Discovery",
            cover_medium: "https://cdn-images.dzcdn.net/images/cover/abc/250x250.jpg",
            artist: { name: "Daft Punk" },
          },
        ],
      })
    ).toEqual([
      {
        id: 10,
        artista: "Daft Punk",
        titulo: "Discovery",
        capa: "https://cdn-images.dzcdn.net/images/cover/abc/250x250.jpg",
      },
    ]);
  });
});
