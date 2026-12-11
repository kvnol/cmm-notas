import nodemailer from "nodemailer";

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+(?:\.[A-Z0-9.-]+)?/i;

function limparValor(valor: string): string {
  let raw = valor.trim().replace(/^\uFEFF/, "");
  raw = raw.replace(/&lt;/gi, "<").replace(/&gt;/gi, ">");
  raw = raw.replace(/^mailto:/i, "").trim();
  if (
    (raw.startsWith('"') && raw.endsWith('"')) ||
    (raw.startsWith("'") && raw.endsWith("'"))
  ) {
    raw = raw.slice(1, -1).trim();
  }
  return raw;
}

function nomeSeguro(valor: string): string {
  return valor
    .replace(/[<>"'(),:;@]/g, " ")
    .replace(/[^\p{L}\p{N} ._-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normaliza o remetente para `email@dominio.com` ou `Nome <email@dominio.com>`.
 * Remove aspas e pontuação que o Resend recusa no nome de exibição.
 */
export function formatarRemetente(
  valor: string | undefined | null
): string | null {
  const raw = limparValor(valor ?? "");
  if (!raw) return null;

  const encontrado = raw.match(EMAIL_RE);
  if (!encontrado || encontrado.index == null) return null;

  const email = encontrado[0];
  const antes = raw.slice(0, encontrado.index);
  const depois = raw.slice(encontrado.index + email.length);
  const nome = nomeSeguro(`${antes} ${depois}`);
  return nome ? `${nome} <${email}>` : email;
}

export function enderecoRemetente(from: string): string {
  const encontrado = from.match(EMAIL_RE);
  return encontrado?.[0] ?? from;
}

function remetenteConfigurado(): string | null {
  const informado = process.env.EMAIL_FROM?.trim();
  if (informado) return formatarRemetente(informado);
  return formatarRemetente("Padrinhos CMM <noreply@localhost>");
}

export function emailConfigurado(): boolean {
  return Boolean(
    process.env.RESEND_API_KEY?.trim() || process.env.SMTP_HOST?.trim()
  );
}

async function enviarPeloResend(
  chave: string,
  from: string,
  opts: { para: string; assunto: string; texto: string }
): Promise<Response> {
  return fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${chave}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [opts.para],
      subject: opts.assunto,
      text: opts.texto,
    }),
  });
}

export async function enviarEmail(opts: {
  para: string;
  assunto: string;
  texto: string;
}): Promise<boolean> {
  const from = remetenteConfigurado();
  if (!from) {
    console.error(
      "[cmm-notas] EMAIL_FROM inválido. Use hannah.h@example.com ou Padrinhos CMM <hannah.h@example.com>."
    );
    return false;
  }
  const resend = process.env.RESEND_API_KEY?.trim();

  if (resend) {
    if (!process.env.EMAIL_FROM?.trim()) {
      console.error(
        "[cmm-notas] EMAIL_FROM não definido. Use um remetente do domínio verificado no Resend, por exemplo Padrinhos CMM <hannah.h@example.com>."
      );
    }

    let res = await enviarPeloResend(resend, from, opts);
    if (!res.ok) {
      const detalhe = await res.text().catch(() => "");
      const bare = enderecoRemetente(from);
      if (
        res.status === 422 &&
        bare !== from &&
        /invalid `from` field/i.test(detalhe)
      ) {
        res = await enviarPeloResend(resend, bare, opts);
        if (res.ok) return true;
        const retry = await res.text().catch(() => "");
        console.error(
          "[cmm-notas] Falha ao enviar e-mail pelo Resend.",
          res.status,
          retry.slice(0, 500)
        );
        return false;
      }
      console.error(
        "[cmm-notas] Falha ao enviar e-mail pelo Resend.",
        res.status,
        detalhe.slice(0, 500)
      );
      return false;
    }
    return true;
  }

  const host = process.env.SMTP_HOST?.trim();
  if (!host) {
    console.warn(
      "[cmm-notas] E-mail de recuperação não enviado: configure RESEND_API_KEY ou SMTP_HOST."
    );
    return false;
  }

  const port = Number(process.env.SMTP_PORT || "587");
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "1" || port === 465,
    auth: process.env.SMTP_USER
      ? {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS ?? "",
        }
      : undefined,
  });

  try {
    await transporter.sendMail({
      from,
      to: opts.para,
      subject: opts.assunto,
      text: opts.texto,
    });
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
}

export function origemRequisicao(req: Request): string {
  const url = new URL(req.url);
  const proto =
    req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  const host =
    req.headers.get("x-forwarded-host") ??
    req.headers.get("host") ??
    url.host;
  return `${proto}://${host}`;
}
