/**
 * Código de acesso do grupo no 1º cadastro.
 * Se ACCESS_CODE não estiver definido, o cadastro é livre
 * (aviso no console do servidor na 1ª verificação).
 */

let avisouSemCodigo = false;

export function accessCodeConfigurado(): boolean {
  const code = process.env.ACCESS_CODE?.trim();
  return Boolean(code);
}

export function exigeCodigoAcesso(): boolean {
  const exige = accessCodeConfigurado();
  if (!exige && !avisouSemCodigo) {
    avisouSemCodigo = true;
    console.warn(
      "[cmm-notas] ACCESS_CODE não definido: cadastro de padrinhos está livre."
    );
  }
  return exige;
}

/** Compara código informado com ACCESS_CODE (case-sensitive, trim). */
export function codigoAcessoValido(codigo?: string | null): boolean {
  const esperado = process.env.ACCESS_CODE?.trim();
  if (!esperado) return true;
  return (codigo ?? "").trim() === esperado;
}
