import type { Metadata } from "next";
import Link from "next/link";
import { PaginaLegal } from "@/components/PaginaLegal";
import { pageTitle } from "@/lib/page-title";

const TITULO = pageTitle("Termos de uso");

export const metadata: Metadata = {
  title: { absolute: TITULO },
  description:
    "Regras de uso do Padrinhos CMM: conta, notas, comentários e exclusão.",
};

export default function TermosPage() {
  return (
    <PaginaLegal titulo="Termos de uso" tituloAba={TITULO}>
      <section className="space-y-3">
        <h2>O combinado</h2>
        <p>
          O Padrinhos CMM é o catálogo de álbuns do podcast Crazy Metal Mind,
          com a nota do episódio e as notas dos padrinhos. Ao criar conta,
          votar ou comentar, você usa o site nestes termos. O tratamento dos
          dados está na{" "}
          <Link href="/privacidade" className="text-cmm-red hover:text-cmm-red-hover">
            política de privacidade
          </Link>
          .
        </p>
      </section>

      <section className="space-y-3">
        <h2>Conta</h2>
        <ul>
          <li>O acesso é pelo telefone de padrinho</li>
          <li>Quem cadastra senha ou autenticador precisa usá-los para entrar</li>
          <li>O nome que aparece nas notas e comentários é o do seu perfil</li>
          <li>Uma conta por telefone</li>
          <li>
            A equipe pode desativar uma conta que abuse do site (spam, ataque,
            identidade de outra pessoa)
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>Notas, comentários e batalhas</h2>
        <ul>
          <li>Cada padrinho tem uma nota por álbum, de 0 a 10, e pode mudá-la ou tirá-la</li>
          <li>A média dos padrinhos é pública e muda com os votos</li>
          <li>Comentários ficam ligados ao álbum e ao seu nome</li>
          <li>Votos de batalha valem na rodada aberta</li>
          <li>
            Não publique conteúdo ilegal, dado pessoal de terceiros sem
            necessidade, nem tente quebrar o site
          </li>
        </ul>
        <p>
          A nota do podcast vem da planilha do CMM. O áudio do episódio vem do
          feed do podcast. Capas e prévias podem vir do Deezer. Esses materiais
          não são seus para redistribuir.
        </p>
      </section>

      <section className="space-y-3">
        <h2>O que pode ser apagado</h2>
        <p>Você pode apagar a conta quando quiser, em Perfil.</p>
        <ul>
          <li>A exclusão desativa a conta na hora</li>
          <li>Durante 7 dias, entrar de novo cancela o pedido e mantém tudo</li>
          <li>
            Depois de 7 dias some a conta e o que é seu: notas, comentários,
            reações, notas de top, votos de batalha e dados de perfil e
            segurança
          </li>
          <li>Médias e batalhas já encerradas podem continuar sem o seu nome</li>
        </ul>
        <p>
          Também dá para apagar aos poucos: remover um voto, um comentário, a
          foto ou um link, sem encerrar a conta. Limpar os dados do site no
          navegador tira o cache e a fila offline do aparelho.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Disponibilidade</h2>
        <p>
          O site pode ficar fora do ar, mudar de função ou perder um cache
          offline. Notas e textos dependem do banco. Sem rede, dá para rever o
          que já foi aberto e deixar ações na fila; elas só publicam quando a
          conexão volta.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Mudanças</h2>
        <p>
          Estes termos podem ser atualizados nesta página, com a data no topo.
          Seguir usando o site depois de uma mudança vale como aceite da versão
          nova.
        </p>
      </section>
    </PaginaLegal>
  );
}
