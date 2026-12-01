const { Router } = require("express");
const { createAuthController } = require("../controllers/auth.controller");
const { validateBody } = require("../middleware/validate");
const { requireAuth } = require("../middleware/auth");
const { methodNotAllowed, requireJson } = require("../middleware/errorHandler");
const { loginSchema } = require("../dto/auth.dto");
const { createLoginLimiter } = require("../middleware/loginLimiter");

function createAuthRouter(usersRepo, { jwtSecret, loginLimiter = createLoginLimiter() }) {
  const router = Router();
  const controller = createAuthController(usersRepo, { jwtSecret });

  // 5 intentos fallidos por IP y correo cada 15 minutos; después responde 429.
  router
    .route("/login")
    .post(requireJson, loginLimiter, validateBody(loginSchema), controller.login)
    .all(methodNotAllowed("POST"));
  router.route("/me").get(requireAuth(jwtSecret), controller.me).all(methodNotAllowed("GET"));

  return router;
}

module.exports = { createAuthRouter };
