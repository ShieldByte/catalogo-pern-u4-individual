const { sendError } = require("../utils/httpError");

// Manejo centralizado de errores: cada falla conocida se traduce a su código HTTP estándar
// y el cliente nunca recibe detalles internos (trazas, SQL, cadenas de conexión).

// 404: ruta de la API que no existe.
function notFoundApi(req, res) {
  sendError(res, 404, `La ruta ${req.method} ${req.originalUrl} no existe`);
}

// 405: la ruta existe pero no acepta ese método. Allow indica los métodos válidos (RFC 9110 §15.5.6).
function methodNotAllowed(...allowed) {
  return (req, res) => {
    res.set("Allow", allowed.join(", "));
    sendError(res, 405, `El método ${req.method} no está permitido en esta ruta. Usa: ${allowed.join(", ")}`);
  };
}

// 415: POST y PUT sólo aceptan JSON.
function requireJson(req, res, next) {
  if (!req.is("application/json")) {
    return sendError(res, 415, "El cuerpo debe enviarse como JSON (Content-Type: application/json)");
  }
  next();
}

// Códigos de PostgreSQL (SQLSTATE) que indican datos que violan el esquema.
const PG_DATOS_INVALIDOS = new Set(["23502", "23514", "22001", "22003", "22P02"]);
// Códigos que indican que la base de datos no está disponible o mal configurada.
const PG_NO_DISPONIBLE = new Set(["57P01", "57P03", "08000", "08001", "08003", "08004", "08006", "28P01", "3D000"]);
const RED_NO_DISPONIBLE = new Set(["ECONNREFUSED", "ENOTFOUND", "ETIMEDOUT", "ECONNRESET", "EAI_AGAIN"]);

function baseDeDatosNoDisponible(err) {
  if (PG_NO_DISPONIBLE.has(err.code) || RED_NO_DISPONIBLE.has(err.code)) return true;
  // @neondatabase/serverless consulta por HTTP: si no llega a Neon lanza NeonDbError sin código SQL.
  if (err.name === "NeonDbError" && !err.code) return true;
  return RED_NO_DISPONIBLE.has(err.cause?.code);
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Errores del lector de JSON de Express (body-parser).
  if (err.type === "entity.parse.failed") return sendError(res, 400, "El cuerpo no es un JSON válido");
  if (err.type === "entity.too.large") return sendError(res, 413, "El cuerpo de la petición es demasiado grande (máximo 10 KB)");
  if (err.type === "charset.unsupported" || err.type === "encoding.unsupported") {
    return sendError(res, 415, "Codificación no soportada; usa UTF-8");
  }

  // Errores de PostgreSQL.
  if (err.code === "23505") return sendError(res, 409, "Ya existe un registro con esos datos");
  if (PG_DATOS_INVALIDOS.has(err.code)) return sendError(res, 400, "Los datos no cumplen las restricciones de la base de datos");
  if (baseDeDatosNoDisponible(err)) {
    if (process.env.NODE_ENV !== "test") console.error("Base de datos no disponible:", err.message);
    res.set("Retry-After", "30");
    return sendError(res, 503, "La base de datos no está disponible en este momento. Intenta de nuevo en unos segundos");
  }

  // Cualquier otro error: 500 sin detalles.
  if (process.env.NODE_ENV !== "test") console.error(err);
  sendError(res, 500, "Error interno del servidor");
}

module.exports = { notFoundApi, methodNotAllowed, requireJson, errorHandler };
