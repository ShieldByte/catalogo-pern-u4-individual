const { Router } = require("express");
const { createProductsController } = require("../controllers/products.controller");
const { validateBody } = require("../middleware/validate");
const { requireAuth, requireRole } = require("../middleware/auth");
const { methodNotAllowed, requireJson } = require("../middleware/errorHandler");
const { productInputSchema } = require("../dto/product.dto");

// Las rutas sólo delegan cada operación a su controlador.
// Matriz de permisos (INV01): consultar es público; crear, editar y eliminar es sólo para admin.
// Orden de comprobaciones: identidad (401) → rol (403) → formato JSON (415) → datos (400) → existencia (404).
function createProductsRouter(productsRepo, { jwtSecret }) {
  const router = Router();
  const controller = createProductsController(productsRepo);
  const soloAdmin = [requireAuth(jwtSecret), requireRole("admin")];

  router
    .route("/")
    .get(controller.getProducts)
    .post(...soloAdmin, requireJson, validateBody(productInputSchema), controller.createProduct)
    .all(methodNotAllowed("GET", "POST"));

  router
    .route("/:id")
    .get(controller.getProduct)
    .put(...soloAdmin, requireJson, validateBody(productInputSchema), controller.updateProduct)
    .delete(...soloAdmin, controller.deleteProduct)
    .all(methodNotAllowed("GET", "PUT", "DELETE"));

  return router;
}

module.exports = { createProductsRouter };
