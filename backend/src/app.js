const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const { createProductsRouter } = require("./routes/products.routes");
const { createAuthRouter } = require("./routes/auth.routes");
const swaggerUi = require("swagger-ui-express");
const { notFoundApi, methodNotAllowed, errorHandler } = require("./middleware/errorHandler");
const { sendError } = require("./utils/httpError");
const { openapi } = require("./docs/openapi");
const { createArcjetMiddleware } = require("./middleware/arcjet");

// createApp recibe sus dependencias (repositorios). Así las pruebas pueden usar
// repositorios en memoria y la aplicación real usa PostgreSQL.
function createApp({ productsRepo, usersRepo, jwtSecret }) {
  if (!jwtSecret) throw new Error("Falta JWT_SECRET");
  const app = express();
  // En Render la app corre detrás de un proxy: así req.ip es la IP real del cliente
  // (la usa el límite de intentos de login).
  if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

  // Las imágenes del catálogo vienen de URLs externas: se permite cargarlas por https.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { "img-src": ["'self'", "data:", "https:"] },
      },
    })
  );
  app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
  // Límite de 10 KB: un producto ocupa menos de 1 KB. Más grande → 413.
  app.use(express.json({ limit: "10kb" }));
  if (process.env.NODE_ENV !== "test") app.use(morgan("dev"));

  // Salud del servicio: 200 si Express y PostgreSQL responden, 503 si la base no está disponible.
  app
    .route("/api/health")
    .get(async (req, res) => {
      try {
        await productsRepo.ping();
        res.json({ success: true, status: "ok", database: "ok" });
      } catch (err) {
        if (process.env.NODE_ENV !== "test") console.error("Health: base de datos no disponible:", err.message);
        res.set("Retry-After", "30");
        sendError(res, 503, "La base de datos no está disponible en este momento", { database: "no disponible" });
      }
    })
    .all(methodNotAllowed("GET"));

  // Documentación de la API (Swagger UI) y especificación OpenAPI en JSON.
  app.get("/api/docs.json", (req, res) => res.json(openapi));
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: "API · Catálogo PERN" }));
  app.use("/api", createArcjetMiddleware(process.env.ARCJET_KEY));
  app.use("/api/auth", createAuthRouter(usersRepo, { jwtSecret }));
  app.use("/api/products", createProductsRouter(productsRepo, { jwtSecret }));

  app.use("/api", notFoundApi);

  // HU05: en producción Express también sirve la compilación de React (mismo origen).
  if (process.env.NODE_ENV === "production") {
    const dist = path.resolve(__dirname, "../../frontend/dist");
    app.use(express.static(dist));
    app.get("/{*splat}", (req, res) => res.sendFile(path.join(dist, "index.html")));
  }

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
