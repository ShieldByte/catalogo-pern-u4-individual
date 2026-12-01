import axios from "axios";

// En producción el frontend y la API se sirven desde el mismo origen.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 10000,
});

// Mensaje para el usuario a partir de la respuesta de error estándar de la API:
// { success: false, status, error, message } → "Producto no encontrado (404 Not Found)".
export function errorMessage(err, fallback = "Ocurrió un error inesperado") {
  if (!err?.response) return "No se pudo conectar con la API. Revisa tu conexión.";
  const { status, error, message } = err.response.data ?? {};
  const codigo = status && error ? ` (${status} ${error})` : ` (${err.response.status})`;
  return (message || fallback) + codigo;
}
