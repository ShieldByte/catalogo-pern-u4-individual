import { useEffect, useState } from "react";
import { api } from "../lib/api";

// Consume GET /api/health: indica si la API y PostgreSQL están disponibles.
// Se consulta al abrir la página y cada 60 segundos.
export default function ApiStatus() {
  const [estado, setEstado] = useState("verificando");

  useEffect(() => {
    let activo = true;
    const revisar = async () => {
      try {
        await api.get("/health");
        if (activo) setEstado("ok");
      } catch (err) {
        if (activo) setEstado(err?.response?.status === 503 ? "sin-bd" : "caida");
      }
    };
    revisar();
    const id = setInterval(revisar, 60000);
    return () => {
      activo = false;
      clearInterval(id);
    };
  }, []);

  const vista = {
    verificando: { color: "bg-base-300", texto: "Verificando API" },
    ok: { color: "bg-success", texto: "API en línea" },
    "sin-bd": { color: "bg-warning", texto: "Base de datos no disponible (503)" },
    caida: { color: "bg-error", texto: "API sin conexión" },
  }[estado];

  return (
    <span className="flex items-center gap-1.5 text-xs text-base-content/70" title="GET /api/health">
      <span className={`inline-block size-2 rounded-full ${vista.color}`} />
      <span className="hidden md:inline">{vista.texto}</span>
    </span>
  );
}
