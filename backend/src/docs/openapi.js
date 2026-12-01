// Documentación de la API en formato OpenAPI 3.0. Swagger UI la muestra en /api/docs
// y el JSON queda en /api/docs.json (se puede importar en Postman).

const error = (status, nombre, mensaje) => ({
  description: `${status} ${nombre}`,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Error" },
      example: { success: false, status, error: nombre, message: mensaje },
    },
  },
});

const respuestas = {
  400: error(400, "Bad Request", "El id debe ser un entero positivo"),
  400.1: {
    description: "400 Bad Request · datos que no cumplen el DTO (Zod)",
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/ErrorValidacion" },
        example: {
          success: false,
          status: 400,
          error: "Bad Request",
          message: "Datos inválidos",
          errors: [{ field: "price", message: "El precio debe ser mayor que cero" }],
        },
      },
    },
  },
  401: {
    ...error(401, "Unauthorized", "Inicia sesión para realizar esta acción"),
    headers: { "WWW-Authenticate": { schema: { type: "string" }, description: 'Bearer realm="catalogo"' } },
  },
  403: error(403, "Forbidden", "No tienes permiso para realizar esta acción"),
  404: error(404, "Not Found", "Producto no encontrado"),
  405: {
    ...error(405, "Method Not Allowed", "El método PATCH no está permitido en esta ruta. Usa: GET, PUT, DELETE"),
    headers: { Allow: { schema: { type: "string" }, description: "Métodos válidos para la ruta" } },
  },
  413: error(413, "Payload Too Large", "El cuerpo de la petición es demasiado grande (máximo 10 KB)"),
  415: error(415, "Unsupported Media Type", "El cuerpo debe enviarse como JSON (Content-Type: application/json)"),
  429: {
    ...error(429, "Too Many Requests", "Demasiados intentos de inicio de sesión. Intenta de nuevo más tarde."),
    headers: { "Retry-After": { schema: { type: "integer" }, description: "Segundos que hay que esperar" } },
  },
  500: error(500, "Internal Server Error", "Error interno del servidor"),
  503: {
    ...error(503, "Service Unavailable", "La base de datos no está disponible en este momento. Intenta de nuevo en unos segundos"),
    headers: { "Retry-After": { schema: { type: "integer" }, description: "Segundos sugeridos antes de reintentar" } },
  },
};

const r = (...codigos) => Object.fromEntries(codigos.map((c) => [String(Math.trunc(c)), respuestas[c]]));
const idParam = {
  name: "id",
  in: "path",
  required: true,
  description: "Identificador del producto (entero positivo)",
  schema: { type: "integer", minimum: 1, example: 1 },
};
const productoBody = {
  required: true,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/ProductoEntrada" },
      example: { name: "Teclado mecánico", price: 1599.9, image: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600" },
    },
  },
};
const productoOk = (status, descripcion) => ({
  [status]: {
    description: descripcion,
    content: {
      "application/json": {
        schema: { type: "object", properties: { success: { type: "boolean", example: true }, data: { $ref: "#/components/schemas/Producto" } } },
      },
    },
  },
});

const openapi = {
  openapi: "3.0.3",
  info: {
    title: "API del Catálogo PERN",
    version: "1.0.0",
    description:
      "API REST del catálogo de productos (Unidad 4, Ingeniería de Software · TecNM Celaya).\n\n" +
      "**Permisos:** consultar es público; crear, editar y eliminar requieren el rol `admin`.\n\n" +
      "**Cómo probar las rutas protegidas:** ejecuta `POST /api/auth/login` con `admin@catalogo.test` / `Admin123!`, " +
      "copia `data.token`, pulsa **Authorize** y pégalo.\n\n" +
      "**Errores:** todas las fallas responden con el código HTTP estándar y el mismo formato: " +
      "`{ success: false, status, error, message }`. Las comprobaciones siguen este orden: " +
      "identidad (401) → rol (403) → formato JSON (415) → datos (400) → existencia (404).",
  },
  servers: [{ url: "/", description: "Este servidor" }],
  tags: [
    { name: "Productos", description: "HU01–HU04: consultar, crear, editar y eliminar" },
    { name: "Autenticación", description: "INV01: inicio de sesión y sesión actual" },
    { name: "Estado", description: "Salud del servicio y de la base de datos" },
  ],
  paths: {
    "/api/products": {
      get: {
        tags: ["Productos"],
        summary: "Listar productos (HU01)",
        description: "Público. Con la tabla vacía responde 200 con `data: []`.",
        responses: {
          200: {
            description: "Lista de productos (más recientes primero)",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { success: { type: "boolean", example: true }, data: { type: "array", items: { $ref: "#/components/schemas/Producto" } } },
                },
              },
            },
          },
          ...r(405, 500, 503),
        },
      },
      post: {
        tags: ["Productos"],
        summary: "Crear producto (HU02)",
        description: "Sólo `admin`. Valida el DTO con Zod: nombre sin espacios sobrantes (1–120), precio positivo con hasta dos decimales y URL http(s) de imagen.",
        security: [{ bearerAuth: [] }],
        requestBody: productoBody,
        responses: { ...productoOk(201, "Producto creado"), ...r(400.1, 401, 403, 413, 415, 500, 503) },
      },
    },
    "/api/products/{id}": {
      parameters: [idParam],
      get: {
        tags: ["Productos"],
        summary: "Consultar un producto (HU03)",
        responses: { ...productoOk(200, "Producto encontrado"), ...r(400, 404, 405, 500, 503) },
      },
      put: {
        tags: ["Productos"],
        summary: "Editar un producto (HU03)",
        description: "Sólo `admin`. Recibe el formulario completo.",
        security: [{ bearerAuth: [] }],
        requestBody: productoBody,
        responses: { ...productoOk(200, "Producto actualizado"), ...r(400.1, 401, 403, 404, 413, 415, 500, 503) },
      },
      delete: {
        tags: ["Productos"],
        summary: "Eliminar un producto (HU04)",
        description: "Sólo `admin`. Devuelve el producto eliminado.",
        security: [{ bearerAuth: [] }],
        responses: { ...productoOk(200, "Producto eliminado"), ...r(400, 401, 403, 404, 500, 503) },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Autenticación"],
        summary: "Iniciar sesión (INV01)",
        description: "Devuelve un JWT válido por 2 horas. Tras 5 intentos fallidos con el mismo correo e IP responde 429 durante 15 minutos.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Login" },
              example: { email: "admin@catalogo.test", password: "Admin123!" },
            },
          },
        },
        responses: {
          200: {
            description: "Sesión iniciada",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    data: { type: "object", properties: { token: { type: "string" }, user: { $ref: "#/components/schemas/Usuario" } } },
                  },
                },
              },
            },
          },
          400: respuestas[400.1],
          401: error(401, "Unauthorized", "Correo o contraseña incorrectos"),
          ...r(405, 413, 415, 429, 500, 503),
        },
      },
    },
    "/api/auth/me": {
      get: {
        tags: ["Autenticación"],
        summary: "Usuario de la sesión actual",
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: "Usuario autenticado",
            content: {
              "application/json": {
                schema: { type: "object", properties: { success: { type: "boolean", example: true }, data: { $ref: "#/components/schemas/Usuario" } } },
              },
            },
          },
          ...r(401, 405, 500, 503),
        },
      },
    },
    "/api/health": {
      get: {
        tags: ["Estado"],
        summary: "Salud del servicio",
        description: "Comprueba que Express responde y que PostgreSQL acepta consultas.",
        responses: {
          200: {
            description: "Servicio y base de datos disponibles",
            content: { "application/json": { example: { success: true, status: "ok", database: "ok" } } },
          },
          503: respuestas[503],
        },
      },
    },
  },
  components: {
    securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
    schemas: {
      Producto: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "Audífonos inalámbricos" },
          price: { type: "number", example: 899 },
          image: { type: "string", format: "uri", example: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      ProductoEntrada: {
        type: "object",
        required: ["name", "price", "image"],
        properties: {
          name: { type: "string", minLength: 1, maxLength: 120 },
          price: { type: "number", exclusiveMinimum: true, minimum: 0, maximum: 99999999.99, multipleOf: 0.01 },
          image: { type: "string", format: "uri", maxLength: 500, description: "URL http o https" },
        },
      },
      Login: {
        type: "object",
        required: ["email", "password"],
        properties: { email: { type: "string", format: "email" }, password: { type: "string" } },
      },
      Usuario: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "Administrador" },
          email: { type: "string", example: "admin@catalogo.test" },
          role: { type: "string", enum: ["admin", "consulta"] },
        },
      },
      Error: {
        type: "object",
        properties: {
          success: { type: "boolean", example: false },
          status: { type: "integer", description: "Código HTTP" },
          error: { type: "string", description: "Nombre estándar del código (RFC 9110)" },
          message: { type: "string", description: "Explicación de la falla en español" },
        },
      },
      ErrorValidacion: {
        allOf: [
          { $ref: "#/components/schemas/Error" },
          {
            type: "object",
            properties: {
              errors: {
                type: "array",
                items: { type: "object", properties: { field: { type: "string" }, message: { type: "string" } } },
              },
            },
          },
        ],
      },
    },
  },
};

module.exports = { openapi };
