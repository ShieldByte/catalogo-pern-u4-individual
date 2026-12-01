const { STATUS_CODES } = require("http");

// Formato único para todas las respuestas de error de la API.
// status: código HTTP estándar · error: su nombre oficial (RFC 9110) · message: explicación en español.
// Ejemplo: { success: false, status: 404, error: "Not Found", message: "Producto no encontrado" }
function sendError(res, status, message, extra = {}) {
  return res.status(status).json({
    success: false,
    status,
    error: STATUS_CODES[status],
    message,
    ...extra,
  });
}

module.exports = { sendError };
