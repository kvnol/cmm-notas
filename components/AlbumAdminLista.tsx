"use client";

import {
  AlbumAdminEditor,
  type AlbumEditavel,
} from "@/components/AlbumAdminEditor";

function rotuloNota(nota: number | string | null | undefined): string {
  if (nota == null || nota === "") return "—";
  const n = Number(nota);
  return Number.isFinite(n) ? n.toFixed(1) : String(nota);
}

export function AlbumAdminLista({
  albuns,
  senha,
  slugEditando,
  onEditar,
  onFecharEdicao,
  onSaved,
  onErro,
}: {
  albuns: AlbumEditavel[];
  senha: string;
  slugEditando: string | null;
  onEditar: (slug: string) => void;
  onFecharEdicao: () => void;
  onSaved: (album: AlbumEditavel, slugAnterior: string) => void;
  onErro: (mensagem: string) => void;
}) {
  if (albuns.length === 0) {
    return (
      <p className="mt-4 text-sm text-cmm-muted">Nenhum álbum nesta lista.</p>
    );
  }

  return (
    <div className="mt-4 overflow-x-auto rounded border border-cmm-border">
      <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-cmm-border bg-cmm-bg text-[11px] uppercase tracking-wide text-cmm-muted">
            <th className="px-3 py-2 font-medium">Ep.</th>
            <th className="px-3 py-2 font-medium">Título</th>
            <th className="px-3 py-2 font-medium">Nota</th>
            <th className="px-3 py-2 font-medium">Ano</th>
            <th className="px-3 py-2 font-medium">Status</th>
            <th className="px-3 py-2 font-medium">Slug</th>
          </tr>
        </thead>
        <tbody>
          {albuns.map((a) => {
            const editando = slugEditando === a.slug;
            return (
              <tr
                key={a.slug}
                className={`border-b border-cmm-border last:border-b-0 ${
                  editando ? "bg-cmm-bg/80" : "hover:bg-cmm-bg/50"
                }`}
              >
                {editando ? (
                  <td colSpan={6} className="px-3 py-3">
                    <p className="mb-1 text-xs font-medium text-cmm-muted">
                      Editando: {a.banda} — {a.album}
                    </p>
                    <AlbumAdminEditor
                      album={a}
                      senha={senha}
                      mostrarCapa={false}
                      onSaved={(salvo, slugAnterior) => {
                        onSaved(salvo, slugAnterior);
                        onFecharEdicao();
                      }}
                      onCancel={onFecharEdicao}
                      onErro={onErro}
                    />
                  </td>
                ) : (
                  <>
                    <td className="whitespace-nowrap px-3 py-2.5 text-cmm-muted">
                      {a.episodio ?? "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => onEditar(a.slug)}
                        className="text-left font-medium text-cmm-text hover:text-cmm-red"
                      >
                        {a.banda} — {a.album}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-cmm-muted">
                      {rotuloNota(a.nota_podcast)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-cmm-muted">
                      {a.ano ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      {a.ativo !== false ? (
                        <span className="text-cmm-muted">Ativo</span>
                      ) : (
                        <span className="text-red-300">Inativo</span>
                      )}
                    </td>
                    <td className="max-w-[10rem] truncate px-3 py-2.5 font-mono text-xs text-cmm-muted">
                      {a.slug}
                    </td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
