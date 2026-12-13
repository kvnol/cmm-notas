import type { Metadata } from "next";
import Link from "next/link";
import { PaginaLegal } from "@/components/PaginaLegal";
import { pageTitle } from "@/lib/page-title";

const TITULO = pageTitle("Privacidade");

export const metadata: Metadata = {
  title: { absolute: TITULO },
  description:
    "O que o Padrinhos CMM guarda, com quem compartilha e como apagar a conta.",
};

export default function PrivacidadePage() {
  return (
    <PaginaLegal titulo="Privacidade" tituloAba={TITULO}>
      <section className="space-y-3">
        <h2>O que é este site</h2>
        <p>
          O Padrinhos CMM guarda as notas do podcast Crazy Metal Mind e as
          notas, comentários e perfis dos padrinhos. Esta página descreve os
          dados que o próprio app trata. Não vendemos cadastro.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Dados da conta</h2>
        <p>Ao entrar ou editar o perfil, podemos guardar:</p>
        <ul>
          <li>Telefone (identificador da conta)</li>
          <li>Nome e nickname</li>
          <li>Foto, links de redes e tops (bandas, álbuns e músicas)</li>
          <li>E-mail, se você cadastrar para recuperar a senha</li>
          <li>Senha só como hash, nunca em texto puro</li>
          <li>
            Segredo do Google Authenticator, se você ativar, guardado cifrado
          </li>
          <li>Papel de staff (admin ou editor), quando houver</li>
          <li>Datas de cadastro, último acesso e, se pedir exclusão, a data do pedido</li>
        </ul>
        <p>
          Nome, nickname, foto, redes, tops e as notas que você dá ficam
          visíveis no perfil público. Telefone, e-mail, senha e autenticador
          não aparecem para os outros padrinhos.
        </p>
      </section>

      <section className="space-y-3">
        <h2>O que você publica</h2>
        <ul>
          <li>Nota de cada álbum (uma por álbum, editável)</li>
          <li>Comentários, respostas, edições e reações</li>
          <li>Notas que você dá no Top 5 de outro padrinho</li>
          <li>Votos em batalhas</li>
        </ul>
        <p>
          Notas de álbum e de batalha entram nas médias e listagens. Comentários
          ficam na página do álbum, com o seu nome.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Sessão, aparelho e analytics</h2>
        <ul>
          <li>
            Cookie <span className="text-cmm-text">cmm_session</span> (HTTP-only,
            até 90 dias) para manter você logado
          </li>
          <li>
            No navegador: preferências locais (aviso de instalar o app, aviso
            de segurança) e, se estiver offline, uma fila das suas ações para
            publicar quando a rede voltar
          </li>
          <li>
            Cache do app (páginas, capas e listas que você abriu) para uso
            offline
          </li>
          <li>
            IP só para limitar tentativas de login, em memória do servidor, sem
            cadastro permanente
          </li>
          <li>
            Google Analytics 4, quando a medição está configurada: páginas
            visitadas e eventos de uso (busca, voto, comentário, instalação).
            Não enviamos telefone, e-mail nem senha para o Analytics
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>Serviços que o app usa</h2>
        <ul>
          <li>
            <span className="text-cmm-text">Supabase</span> — banco onde ficam
            contas, notas e comentários
          </li>
          <li>
            <span className="text-cmm-text">Vercel</span> — hospedagem do site
          </li>
          <li>
            <span className="text-cmm-text">Google Analytics</span> — medição de
            uso, se a tag estiver ativa
          </li>
          <li>
            <span className="text-cmm-text">Deezer</span> — capas, busca de
            tops e player de prévia do álbum
          </li>
          <li>
            <span className="text-cmm-text">Anchor / Spotify for Creators</span>{" "}
            — feed e áudio dos episódios do podcast
          </li>
          <li>
            <span className="text-cmm-text">Resend ou SMTP</span> — e-mail de
            recuperação de senha, se você tiver e-mail cadastrado
          </li>
          <li>
            <span className="text-cmm-text">Dropbox</span> — planilha de notas
            do podcast usada na sincronização do catálogo (não é dado do
            padrinho)
          </li>
        </ul>
        <p>
          Capas e o áudio do episódio são carregados desses serviços quando
          você abre a página. O player do podcast pode continuar tocando
          enquanto você navega no site.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Apagar a conta</h2>
        <p>
          Em <Link href="/perfil" className="text-cmm-red hover:text-cmm-red-hover">Perfil</Link>,
          na zona de perigo, você pode pedir a exclusão a qualquer momento.
        </p>
        <ul>
          <li>A conta fica desativada na hora e a sessão encerra</li>
          <li>
            Por 7 dias, entrar de novo com o mesmo telefone cancela a exclusão
            e devolve notas, comentários e perfil
          </li>
          <li>
            Depois de 7 dias, apagamos a conta e o que é seu: notas de álbum,
            comentários, reações, notas de top, votos de batalha, foto, redes,
            e-mail, senha e autenticador
          </li>
          <li>
            Batalhas que você criou podem permanecer, sem o seu nome como
            criador
          </li>
          <li>
            Cópias em cache no seu aparelho saem ao limpar os dados do site no
            navegador
          </li>
        </ul>
        <p>
          Uma conta desativada pela equipe, fora desse pedido, não volta só
          com o login.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Contato</h2>
        <p>
          Dúvidas sobre estes dados: pelo Crazy Metal Mind, em{" "}
          <a
            href="https://crazymetalmind.com"
            className="text-cmm-red hover:text-cmm-red-hover"
          >
            crazymetalmind.com
          </a>
          .
        </p>
      </section>
    </PaginaLegal>
  );
}
