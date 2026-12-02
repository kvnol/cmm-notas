/**
 * Normaliza telefone BR para E.164 só dígitos (ex.: 5511999998888).
 * Aceita com/sem +55, com/sem 9º dígito, máscaras diversas.
 */
export function normalizarTelefone(entrada: string): string | null {
  const digitos = entrada.replace(/\D/g, "");

  if (!digitos) return null;

  let n = digitos;

  // Remove zeros à esquerda comuns em máscaras
  n = n.replace(/^0+/, "");

  // Já com país 55
  if (n.startsWith("55") && n.length >= 12) {
    // 55 + DDD(2) + número (8 ou 9)
    const resto = n.slice(2);
    if (resto.length === 10 || resto.length === 11) {
      return `55${resto}`;
    }
    // número com 9º dígito faltando ou sobrando — tenta ajustar
    if (resto.length === 12 && resto[2] === "9") {
      // raro; corta o extra
      return `55${resto.slice(0, 11)}`;
    }
  }

  // Sem país: DDD + número (10 ou 11 dígitos)
  if (n.length === 10 || n.length === 11) {
    return `55${n}`;
  }

  // 12–13 dígitos começando com 55
  if (n.startsWith("55") && (n.length === 12 || n.length === 13)) {
    return n.slice(0, 13);
  }

  return null;
}

/** Máscara visual BR: (11) 99999-9999 */
export function mascararTelefone(digitos: string): string {
  const d = digitos.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  }
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Exibição mascarada a partir de E.164: (11) *****-8888 */
export function mascararTelefoneExibicao(e164: string): string {
  const d = e164.replace(/\D/g, "");
  const local = d.startsWith("55") ? d.slice(2) : d;
  if (local.length < 10) return "****";
  const ddd = local.slice(0, 2);
  const fim = local.slice(-4);
  return `(${ddd}) *****-${fim}`;
}
