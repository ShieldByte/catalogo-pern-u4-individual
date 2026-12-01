const { sendError } = require("../utils/httpError");

// Límite de intentos de inicio de sesión (OWASP: protección contra fuerza bruta).
// Cuenta los intentos fallidos por IP + correo dentro de una ventana de tiempo.
// Al superar el máximo responde 429 Too Many Requests hasta que la ventana expire.
// Un inicio de sesión correcto reinicia el contador.
// Se guarda en memoria: suficiente para una sola instancia (Render plan gratuito).
function createLoginLimiter({ max = 5, windowMs = 15 * 60 * 1000, now = () => Date.now() } = {}) {
  const intentos = new Map(); // clave -> { fallos, desde }

  function limiter(req, res, next) {
    const correo = String(req.body?.email || "").trim().toLowerCase();
    const clave = `${req.ip}|${correo}`;
    const t = now();

    let registro = intentos.get(clave);
    if (registro && t - registro.desde > windowMs) {
      intentos.delete(clave);
      registro = undefined;
    }

    if (registro && registro.fallos >= max) {
      const segundos = Math.ceil((registro.desde + windowMs - t) / 1000);
      res.set("Retry-After", String(segundos));
      return sendError(res, 429, "Demasiados intentos de inicio de sesión. Intenta de nuevo más tarde.");
    }

    res.on("finish", () => {
      if (res.statusCode === 200) {
        intentos.delete(clave);
      } else if (res.statusCode === 401) {
        const actual = intentos.get(clave) || { fallos: 0, desde: t };
        actual.fallos += 1;
        intentos.set(clave, actual);
      }
    });

    next();
  }

  limiter.reset = () => intentos.clear();
  return limiter;
}

module.exports = { createLoginLimiter };
