import {
  ROTULO_CAMPO_COMPLETUDE,
  type CompletudePerfil,
} from "@/lib/perfil-completude";

/** Barra de progresso no editor de perfil (sempre visível se incompleto). */
export function PerfilCompletudeBarra({
  completude,
}: {
  completude: CompletudePerfil;
}) {
  if (completude.completo) {
    return (
      <p className="rounded-lg border border-cmm-border/60 bg-cmm-card/40 px-3 py-2 text-sm text-cmm-muted">
        Perfil 100% preenchido.
      </p>
    );
  }

  const lista = completude.faltando
    .map((c) => ROTULO_CAMPO_COMPLETUDE[c])
    .join(", ");

  return (
    <div className="rounded-lg border border-cmm-border/80 bg-cmm-card/50 px-4 py-3">
      <p className="text-sm text-cmm-text">
        Seu perfil está{" "}
        <span className="font-medium text-cmm-red">
          {completude.percentual}%
        </span>{" "}
        preenchido. Complete o cadastro do seu perfil.
      </p>
      <div
        className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-cmm-border"
        role="progressbar"
        aria-valuenow={completude.percentual}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Perfil ${completude.percentual}% preenchido`}
      >
        <div
          className="h-full rounded-full bg-cmm-red"
          style={{ width: `${completude.percentual}%` }}
        />
      </div>
      <p className="mt-1.5 text-xs text-cmm-muted">
        {completude.preenchidos} de {completude.total} · falta: {lista}.
      </p>
    </div>
  );
}
