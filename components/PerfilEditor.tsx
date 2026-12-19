"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  MAX_LINKS_REDE,
  MAX_TITULO_REDE,
  MAX_URL_REDE,
  NICKNAME_MAX,
  TOP_LIMITE,
  normalizarNickname,
  perfilHref,
  type LinkRede,
  type PadrinhoPerfilEditavel,
} from "@/lib/padrinhos-perfil-shared";
import { trackOnboardingTop5Ok } from "@/lib/analytics";
import type { TipoBuscaDeezer } from "@/lib/deezer-busca";
import { PAGE_SHELL } from "@/lib/page-shell";
import { avaliarCompletudePerfil } from "@/lib/perfil-completude";
import { ContaExclusao } from "./ContaExclusao";
import { ContaLinksLegais } from "./ContaLinksLegais";
import { TemaConta } from "./TemaConta";
import { DeezerAutocomplete } from "./DeezerAutocomplete";
import { PadrinhoAvatar } from "./PadrinhoAvatar";
import { PerfilCompletudeBarra } from "./PerfilCompletudeBarra";
import { useToast } from "./Toast";

function topCompleto(bandas: string[], albuns: string[], musicas: string[]) {
  const cheio = (xs: string[]) =>
    xs.filter((x) => x.trim()).length >= TOP_LIMITE;
  return cheio(bandas) && cheio(albuns) && cheio(musicas);
}

type Props = {
  inicial: PadrinhoPerfilEditavel;
};

type LinhaRede = LinkRede & { id: string };

function linhasDe(redes: LinkRede[]): LinhaRede[] {
  return redes.map((rede, i) => ({
    id: `salvo-${i}`,
    titulo: rede.titulo,
    url: rede.url,
  }));
}

function slots(lista: string[]): string[] {
  const next = [...lista];
  while (next.length < TOP_LIMITE) next.push("");
  return next.slice(0, TOP_LIMITE);
}

async function redimensionarFoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const max = 320;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível processar a foto.");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.84);
}

function TopEditor({
  titulo,
  valores,
  onChange,
  placeholder,
  tipo,
}: {
  titulo: string;
  valores: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  tipo: TipoBuscaDeezer;
}) {
  function setAt(i: number, value: string) {
    const next = [...valores];
    next[i] = value;
    onChange(next);
  }

  function mover(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= valores.length) return;
    const next = [...valores];
    const tmp = next[i]!;
    next[i] = next[j]!;
    next[j] = tmp;
    onChange(next);
  }

  return (
    <fieldset className="space-y-2">
      <legend className="font-display text-xl tracking-wide">{titulo}</legend>
      <ol className="space-y-1.5">
        {valores.map((v, i) => (
          <li key={i} className="flex items-center gap-1.5">
            <span className="w-6 shrink-0 text-right font-display text-sm text-cmm-muted">
              {i + 1}
            </span>
            <DeezerAutocomplete
              tipo={tipo}
              value={v}
              onChange={(next) => setAt(i, next)}
              placeholder={placeholder}
              label={`${titulo}, posição ${i + 1}`}
            />
            {v && (
              <button
                type="button"
                onClick={() => setAt(i, "")}
                className="rounded border border-cmm-border px-1.5 py-1 text-xs text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
                aria-label={`Limpar item ${i + 1}`}
              >
                ×
              </button>
            )}
            <button
              type="button"
              onClick={() => mover(i, -1)}
              disabled={i === 0}
              className="rounded border border-cmm-border px-1.5 py-1 text-xs text-cmm-muted disabled:opacity-30"
              aria-label={`Subir item ${i + 1}`}
            >
              ↑
            </button>
            <button
              type="button"
              onClick={() => mover(i, 1)}
              disabled={i === valores.length - 1}
              className="rounded border border-cmm-border px-1.5 py-1 text-xs text-cmm-muted disabled:opacity-30"
              aria-label={`Descer item ${i + 1}`}
            >
              ↓
            </button>
          </li>
        ))}
      </ol>
    </fieldset>
  );
}

export function PerfilEditor({ inicial }: Props) {
  const { toast } = useToast();
  const router = useRouter();
  const [nome, setNome] = useState(inicial.nome);
  const [nickname, setNickname] = useState(inicial.nickname ?? "");
  const [nicknameSalvo, setNicknameSalvo] = useState(inicial.nickname ?? "");
  const [foto, setFoto] = useState<string | null>(inicial.foto_url);
  const [fotoAlterada, setFotoAlterada] = useState(false);
  const [redes, setRedes] = useState<LinhaRede[]>(() =>
    linhasDe(inicial.redes)
  );
  const proximoId = useRef(0);
  const [topBandas, setTopBandas] = useState(slots(inicial.top_bandas));
  const [topAlbuns, setTopAlbuns] = useState(slots(inicial.top_albuns));
  const [topMusicas, setTopMusicas] = useState(slots(inicial.top_musicas));
  const [salvando, setSalvando] = useState(false);

  const completude = avaliarCompletudePerfil({
    foto_url: foto,
    nickname,
    redes: redes.map(({ titulo, url }) => ({ titulo, url })),
    top_bandas: topBandas,
    top_albuns: topAlbuns,
    top_musicas: topMusicas,
  });

  async function onFoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast("Escolha uma imagem.", "erro");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast("A foto original pode ter no máximo 8 MB.", "erro");
      return;
    }
    try {
      const data = await redimensionarFoto(file);
      setFoto(data);
      setFotoAlterada(true);
    } catch {
      toast("Não foi possível ler a foto.", "erro");
    }
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      const body: Record<string, unknown> = {
        nome,
        nickname,
        redes: redes.map(({ titulo, url }) => ({ titulo, url })),
        top_bandas: topBandas,
        top_albuns: topAlbuns,
        top_musicas: topMusicas,
      };
      if (fotoAlterada) body.foto = foto;
      const res = await fetch("/api/me/perfil", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao salvar perfil.", "erro");
        return;
      }
      toast("Perfil atualizado.");
      setFotoAlterada(false);
      if (Array.isArray(data.perfil?.redes)) {
        setRedes(linhasDe(data.perfil.redes as LinkRede[]));
      }
      const salvo =
        typeof data.perfil?.nickname === "string" ? data.perfil.nickname : "";
      setNickname(salvo);
      setNicknameSalvo(salvo);
      if (topCompleto(topBandas, topAlbuns, topMusicas)) {
        try {
          if (localStorage.getItem("cmm_onboarding_top5_ok") !== "1") {
            localStorage.setItem("cmm_onboarding_top5_ok", "1");
            trackOnboardingTop5Ok();
          }
        } catch {
          trackOnboardingTop5Ok();
        }
      }
      router.refresh();
    } catch {
      toast("Falha de rede ao salvar perfil.", "erro");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className={`${PAGE_SHELL} space-y-8 py-8`}>
    <TemaConta />
    <form
      onSubmit={(e) => void salvar(e)}
      className="space-y-8"
    >
      <PerfilCompletudeBarra completude={completude} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl tracking-wide sm:text-5xl">
            Perfil
          </h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/seguranca"
            className="text-sm text-cmm-muted transition hover:text-cmm-red"
          >
            Segurança
          </Link>
          <Link
            href={perfilHref(inicial.id, nicknameSalvo || null)}
            className="text-sm text-cmm-muted transition hover:text-cmm-red"
          >
            Ver perfil público →
          </Link>
        </div>
      </div>

      <section className="flex flex-wrap items-center gap-4 rounded-lg border border-cmm-border bg-cmm-card p-4">
        <PadrinhoAvatar
          nome={nome || inicial.nome}
          src={foto}
          size={96}
          padrinhoId={inicial.id}
        />
        <div className="space-y-2">
          <label className="block text-xs text-cmm-muted">
            Foto
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void onFoto(e.target.files?.[0])}
              className="mt-1 block w-full text-sm text-cmm-muted file:mr-3 file:rounded file:border-0 file:bg-cmm-red-solid file:px-3 file:py-1.5 file:text-sm file:text-white"
            />
          </label>
          {foto && (
            <button
              type="button"
              onClick={() => {
                setFoto(null);
                setFotoAlterada(true);
              }}
              className="text-xs text-cmm-muted hover:text-cmm-red"
            >
              Remover foto
            </button>
          )}
        </div>
      </section>

      <label className="block text-xs text-cmm-muted">
        Nome
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          minLength={2}
          maxLength={40}
          required
          className="mt-1 w-full rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm text-cmm-text"
        />
      </label>

      <label className="block text-xs text-cmm-muted">
        Nickname
        <input
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          maxLength={NICKNAME_MAX}
          autoComplete="username"
          placeholder="seu-nickname"
          className="mt-1 w-full rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm text-cmm-text"
        />
        <span className="mt-1 block text-xs text-cmm-muted">
          Endereço do perfil: /padrinho/
          {nickname.trim()
            ? normalizarNickname(nickname) || "…"
            : inicial.id}
        </span>
      </label>

      <fieldset className="space-y-3">
        <legend className="font-display text-xl tracking-wide">
          Redes sociais
        </legend>
        {redes.length > 0 && (
          <ul className="space-y-2">
            {redes.map((linha, i) => (
              <li
                key={linha.id}
                className="grid gap-2 rounded-lg border border-cmm-border bg-cmm-card p-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)_auto] sm:items-end"
              >
                <label className="block text-xs text-cmm-muted">
                  Título
                  <input
                    value={linha.titulo}
                    onChange={(e) =>
                      setRedes((prev) =>
                        prev.map((item) =>
                          item.id === linha.id
                            ? { ...item, titulo: e.target.value }
                            : item
                        )
                      )
                    }
                    maxLength={MAX_TITULO_REDE}
                    placeholder="Instagram"
                    className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text"
                  />
                </label>
                <label className="block text-xs text-cmm-muted">
                  Link
                  <input
                    value={linha.url}
                    onChange={(e) =>
                      setRedes((prev) =>
                        prev.map((item) =>
                          item.id === linha.id
                            ? { ...item, url: e.target.value }
                            : item
                        )
                      )
                    }
                    maxLength={MAX_URL_REDE}
                    inputMode="url"
                    placeholder="https://"
                    className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setRedes((prev) => prev.filter((item) => item.id !== linha.id))
                  }
                  className="rounded border border-cmm-border px-3 py-2 text-sm text-cmm-muted transition hover:border-cmm-red hover:text-cmm-text"
                  aria-label={`Remover link ${i + 1}`}
                >
                  Remover
                </button>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() => {
            proximoId.current += 1;
            setRedes((prev) => [
              ...prev,
              { id: `novo-${proximoId.current}`, titulo: "", url: "" },
            ]);
          }}
          disabled={redes.length >= MAX_LINKS_REDE}
          className="rounded border border-cmm-border px-3 py-2 text-sm text-cmm-text transition hover:border-cmm-red disabled:opacity-40"
        >
          Adicionar link
        </button>
      </fieldset>

      <TopEditor
        titulo="Top 5 bandas"
        valores={topBandas}
        onChange={setTopBandas}
        placeholder="Buscar banda"
        tipo="banda"
      />
      <TopEditor
        titulo="Top 5 álbuns"
        valores={topAlbuns}
        onChange={setTopAlbuns}
        placeholder="Buscar álbum"
        tipo="album"
      />
      <TopEditor
        titulo="Top 5 músicas"
        valores={topMusicas}
        onChange={setTopMusicas}
        placeholder="Buscar música"
        tipo="musica"
      />

      <button
        type="submit"
        disabled={salvando}
        className="rounded bg-cmm-red-solid px-4 py-2 text-sm text-white hover:bg-cmm-red-hover disabled:opacity-50"
      >
        {salvando ? "Salvando…" : "Salvar perfil"}
      </button>
    </form>

    <ContaLinksLegais />
    <ContaExclusao />
    </div>
  );
}
