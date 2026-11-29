import { useSyncExternalStore } from "react";

export const CURSOS = ["Matemáticas", "CyL", "Medio Social", "Medio natural", "Expresión Artística", "Educación Física", "Inglés", "Idioma Maya", "Computación", "Música", "Lectura", "Formación Ciudadana", "Emprendimiento", "Caligrafía", "Valores", "Contabilidad", "Química", "Biología", "FIFU", "Receso"] as const;
export type Curso = (typeof CURSOS)[number];

export const CRITERIOS = [
  { key: "agilidad", label: "Agilidad y precisión" },
  { key: "actitud", label: "Actitud" },
  { key: "participacion", label: "Participación" },
  { key: "concentracion", label: "Concentración" },
  { key: "instrucciones", label: "Seguimiento de instrucciones" },
] as const;
export type CriterioKey = (typeof CRITERIOS)[number]["key"];

export interface Reporte {
  id: string;
  alumno: string;
  edad: number;
  fecha: string;
  institucion: string;
  grado: string;
  nombreEncargado: string;
  parentescoEncargado: string;
  correoEncargado: string;
  telefonoEncargado: string;
  carnet: string;
  tutor: string;
  cursos: Curso[];
  observaciones: string;
  comentarios: string;
  recomendaciones: string;
  criterios: Record<CriterioKey, number>;
  creadoPor: string;
  creadoEn: string;
}

export type ReporteInput = Omit<Reporte, "id" | "creadoEn" | "creadoPor">;

export type AccionAutorizada = "editar" | "eliminar";

export interface AutorizacionResultado {
  ok: boolean;
  autorizado: boolean;
  accion: AccionAutorizada;
  llave: string;
}

const API_URL = "http://localhost:8000/api";
let reportesCache: Reporte[] = [];
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((l) => l());
}

async function sincronizarReportes() {
  try {
    const res = await fetch(`${API_URL}/reportes`);
    if (res.ok) {
      reportesCache = await res.json();
      notifyListeners();
    }
  } catch (error) {
    console.error("Error al sincronizar reportes con el backend:", error);
  }
}

function subscribe(l: () => void) {
  listeners.add(l);
  sincronizarReportes();
  return () => {
    listeners.delete(l);
  };
}

const SERVER_SNAPSHOT: Reporte[] = [];
export function useReportes(): Reporte[] {
  return useSyncExternalStore(subscribe, () => reportesCache, () => SERVER_SNAPSHOT);
}

export function alumnosUnicos(lista: Reporte[]): string[] {
  return Array.from(new Set(lista.map((r) => r.alumno))).sort((a, b) => a.localeCompare(b, "es"));
}

export function reportesDe(lista: Reporte[], alumno: string) {
  return lista.filter((r) => r.alumno === alumno).sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export const api = {
  async listar(): Promise<Reporte[]> {
    await sincronizarReportes();
    return reportesCache;
  },

  async obtener(id: string): Promise<Reporte | undefined> {
    await sincronizarReportes();
    return reportesCache.find((r) => r.id === id);
  },

  async crear(data: ReporteInput, usuario: string): Promise<Reporte> {
    const payload = { ...data, creadoPor: usuario };
    const res = await fetch(`${API_URL}/reportes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error("Error al crear el reporte en el servidor");
    const nuevoReporte: Reporte = await res.json();
    await sincronizarReportes();
    return nuevoReporte;
  },

  async actualizar(id: string, data: ReporteInput): Promise<Reporte | undefined> {
    const res = await fetch(`${API_URL}/reportes/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!res.ok) throw new Error("Error al actualizar el reporte en el servidor");
    const reporteActualizado: Reporte = await res.json();
    await sincronizarReportes();
    return reporteActualizado;
  },

  async eliminar(id: string): Promise<void> {
    const res = await fetch(`${API_URL}/reportes/${id}`, {
      method: "DELETE",
    });

    if (!res.ok) throw new Error("Error al eliminar el reporte en el servidor");
    await sincronizarReportes();
  },
};

export async function autorizarAccion(
  password: string,
  accion: AccionAutorizada,
  reporteId?: string
): Promise<AutorizacionResultado> {
  const res = await fetch(`${API_URL}/autorizar-accion`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      password,
      accion,
      reporte_id: reporteId,
    }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.detail || "Clave de autorización incorrecta");
  }

  return data;
}

const SESSION_KEY = "habilit_sesion";

export type LoginResultado = { ok: true; usuario: string } | { ok: false; error: "usuario" | "password" };

export async function iniciarSesion(usuario: string, password: string): Promise<LoginResultado> {
  try {
    const res = await fetch(`${API_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usuario, password }),
    });

    if (!res.ok) return { ok: false, error: "usuario" };
    const data = await res.json();

    if (!data.ok) {
      return { ok: false, error: data.error };
    }

    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(SESSION_KEY, data.usuario);
    }
    return { ok: true, usuario: data.usuario };
  } catch (error) {
    console.error("Error en la conexión de inicio de sesión:", error);
    return { ok: false, error: "usuario" };
  }
}

export function usuarioActual(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(SESSION_KEY);
}

export function cerrarSesion() {
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem(SESSION_KEY);
  }
}

export function formatearFecha(f: string) {
  const [y = 2000, m = 1, d = 1] = f.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-GT", { day: "2-digit", month: "long", year: "numeric" });
}