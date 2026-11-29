import React, { useState, useEffect } from "react";
import { autorizarAccion, AccionAutorizada } from "../../lib/reportes";

interface AutorizarModalProps {
  abierto: boolean;
  accion: AccionAutorizada;
  reporteId?: string;
  titulo?: string;
  onCerrar: () => void;
  onAutorizado: () => void;
}

export const AutorizarModal: React.FC<AutorizarModalProps> = ({
  abierto,
  accion,
  reporteId,
  titulo,
  onCerrar,
  onAutorizado,
}) => {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    if (abierto) {
      setPassword("");
      setError(null);
      setCargando(false);
    }
  }, [abierto]);

  if (!abierto) return null;

  const manejarEnvio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError("Ingresa tu clave de administrador");
      return;
    }

    setCargando(true);
    setError(null);

    try {
      await autorizarAccion(password, accion, reporteId);
      setPassword("");
      onAutorizado();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Clave incorrecta");
    } finally {
      setCargando(false);
    }
  };

  const etiquetaAccion = accion === "eliminar" ? "eliminar este reporte" : "editar este reporte";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl border border-slate-200">
        <h2 className="text-lg font-semibold text-slate-900">
          {titulo || "Autorización requerida"}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Ingresa la clave especial para {etiquetaAccion}.
        </p>

        <form onSubmit={manejarEnvio} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Clave especial
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={cargando}
              autoFocus
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCerrar}
              disabled={cargando}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={cargando}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {cargando ? "Validando..." : "Autorizar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};