import { getSupabase } from "@/lib/supabase";

export type StatusSeguranca = {
  disponivel: boolean;
  tem_senha: boolean;
  email: string | null;
  totp_ativo: boolean;
  pendente: boolean;
};

export function colunaSegurancaAusente(
  err: { message?: string } | null
): boolean {
  return /senha_hash|totp_secret|totp_ativo|totp_pendente|senha_recuperacao|padrinhos\.email|email does not exist/i.test(
    err?.message ?? ""
  );
}

export async function carregarStatusSeguranca(
  id: string
): Promise<StatusSeguranca> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("padrinhos")
    .select("email, senha_hash, totp_ativo")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    if (!colunaSegurancaAusente(error)) console.error(error);
    return {
      disponivel: false,
      tem_senha: false,
      email: null,
      totp_ativo: false,
      pendente: false,
    };
  }

  const tem_senha = Boolean(data?.senha_hash);
  const totp_ativo = Boolean(data?.totp_ativo);
  return {
    disponivel: true,
    tem_senha,
    email: typeof data?.email === "string" ? data.email : null,
    totp_ativo,
    pendente: !tem_senha || !totp_ativo,
  };
}
