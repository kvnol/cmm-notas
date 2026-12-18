export type AlbumStats = {
  id: string;
  slug: string;
  episodio: number | null;
  banda: string;
  album: string;
  nota_podcast: number;
  capa_url: string | null;
  capa_fonte: string | null;
  deezer_album_id?: number | null;
  ativo: boolean;
  criado_em: string;
  atualizado_em: string;
  media_padrinhos: number | null;
  qtd_votos: number;
  qtd_comentarios?: number;
  meu_voto?: number | null;
};

export type VotoPublico = {
  nota: number;
  padrinho_id: string | null;
  padrinho_nome: string;
  atualizado_em: string;
};

export type NotaCasterPublica = {
  id: string;
  nome: string;
  nota: number;
  padrinho_id: string | null;
  foto_url?: string | null;
  nickname?: string | null;
  href?: string | null;
};

export type AlbumDetalhe = AlbumStats & {
  votos: VotoPublico[];
  distribuicao: { faixa: string; qtd: number }[];
  notas_casters?: NotaCasterPublica[];
};

export type SyncLog = {
  id: string;
  executado_em: string;
  origem: "cron" | "manual";
  hash_arquivo: string | null;
  novos: number;
  atualizados: number;
  sem_mudanca: number;
  erros: number;
  detalhes: Record<string, unknown>;
};
