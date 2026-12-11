import nodemailer from "nodemailer";

export function emailConfigurado(): boolean {
  return Boolean(
    process.env.RESEND_API_KEY?.trim() || process.env.SMTP_HOST?.trim()
  );
}

export async function enviarEmail(opts: {
  para: string;
  assunto: string;
  texto: string;
}): Promise<boolean> {
  const from =
    process.env.EMAIL_FROM?.trim() || "Padrinhos CMM <noreply@localhost>";
  const resend = process.env.RESEND_API_KEY?.trim();

  if (resend) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resend}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [opts.para],
        subject: opts.assunto,
        text: opts.texto,
      }),
    });
    if (!res.ok) {
      console.error("[cmm-notas] Falha ao enviar e-mail pelo Resend.");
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
