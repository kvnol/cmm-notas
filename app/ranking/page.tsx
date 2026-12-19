import { DocumentTitle } from "@/components/DocumentTitle";
import { Header } from "@/components/Header";
import {
  RankingClient,
  type RankingDestaque,
} from "@/components/RankingClient";
import { getSession } from "@/lib/auth";
import { pageTitle } from "@/lib/page-title";

const TITULO = pageTitle("Ranking");

export const metadata = {
  title: { absolute: TITULO },
  description: "Estatísticas e rankings do Crazy Metal Mind.",
};

type PageProps = {
  searchParams: Promise<{
    rk?: string;
    ano?: string;
    genero?: string;
    album?: string;
  }>;
};

function parseDestaque(
  searchParams: Awaited<PageProps["searchParams"]>
): RankingDestaque | null {
  const rk = searchParams.rk;
  if (rk !== "geral" && rk !== "ano" && rk !== "genero") return null;
  if (!searchParams.album) return null;
  const anoNum = Number(searchParams.ano);
  return {
    rk,
    album: searchParams.album,
    ano: rk === "ano" && Number.isFinite(anoNum) ? anoNum : null,
    genero:
      rk === "genero" && searchParams.genero?.trim()
        ? searchParams.genero.trim()
        : null,
  };
}

export default async function RankingPage(props: PageProps) {
  const searchParams = await props.searchParams;
  const session = await getSession();
  const destaque = parseDestaque(searchParams);

  return (
    <>
      <DocumentTitle title={TITULO} />
      <Header
        padrinho={session ? { id: session.sub, nome: session.nome } : null}
      />
      <main>
        <RankingClient destaque={destaque} />
      </main>
    </>
  );
}
