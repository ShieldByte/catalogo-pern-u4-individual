const request = require("supertest");
const { crearAppDePrueba, admin } = require("./helpers/testApp");

const producto = { id: 1, name: "Audífonos inalámbricos", price: "899.00", image: "https://example.com/a.jpg" };
const valido = { name: "Teclado", price: 500, image: "https://example.com/t.jpg" };

// Todas las fallas responden { success: false, status, error, message } con el código HTTP estándar.
function esErrorEstandar(res, status, error) {
  expect(res.status).toBe(status);
  expect(res.body).toMatchObject({ success: false, status, error });
  expect(res.body.message).toEqual(expect.any(String));
}

describe("Códigos de error estándar", () => {
  test("400 · un JSON mal formado no es un error del servidor", async () => {
    const { app, productsRepo } = crearAppDePrueba();
    const res = await request(app)
      .post("/api/products")
      .set(admin())
      .set("Content-Type", "application/json")
      .send('{"name": "Teclado", "price": ');
    esErrorEstandar(res, 400, "Bad Request");
    expect(res.body.message).toBe("El cuerpo no es un JSON válido");
    expect(productsRepo._rows()).toHaveLength(0);
  });

  test("400 · un id que no es entero positivo", async () => {
    const { app } = crearAppDePrueba([producto]);
    const res = await request(app).get("/api/products/abc");
    esErrorEstandar(res, 400, "Bad Request");
  });

  test("401 · sin sesión incluye WWW-Authenticate: Bearer", async () => {
    const { app } = crearAppDePrueba();
    const res = await request(app).post("/api/products").send(valido);
    esErrorEstandar(res, 401, "Unauthorized");
    expect(res.headers["www-authenticate"]).toMatch(/^Bearer/);
  });

  test("401 · un token alterado indica invalid_token", async () => {
    const { app } = crearAppDePrueba();
    const res = await request(app).delete("/api/products/1").set("Authorization", "Bearer abc.def.ghi");
    esErrorEstandar(res, 401, "Unauthorized");
    expect(res.headers["www-authenticate"]).toContain('error="invalid_token"');
  });

  test("404 · ruta de la API inexistente", async () => {
    const { app } = crearAppDePrueba();
    const res = await request(app).get("/api/productos");
    esErrorEstandar(res, 404, "Not Found");
    expect(res.body.message).toContain("/api/productos");
  });

  test.each([
    ["PATCH", "/api/products/1", "GET, PUT, DELETE"],
    ["DELETE", "/api/products", "GET, POST"],
    ["GET", "/api/auth/login", "POST"],
    ["POST", "/api/auth/me", "GET"],
    ["POST", "/api/health", "GET"],
  ])("405 · %s %s responde Allow: %s", async (metodo, ruta, permitidos) => {
    const { app } = crearAppDePrueba([producto]);
    const res = await request(app)[metodo.toLowerCase()](ruta);
    esErrorEstandar(res, 405, "Method Not Allowed");
    expect(res.headers.allow).toBe(permitidos);
  });

  test("413 · un cuerpo mayor a 10 KB", async () => {
    const { app, productsRepo } = crearAppDePrueba();
    const res = await request(app)
      .post("/api/products")
      .set(admin())
      .send({ ...valido, name: "x".repeat(11 * 1024) });
    esErrorEstandar(res, 413, "Payload Too Large");
    expect(productsRepo._rows()).toHaveLength(0);
  });

  test.each([
    ["POST", "/api/products"],
    ["PUT", "/api/products/1"],
    ["POST", "/api/auth/login"],
  ])("415 · %s %s con texto plano en lugar de JSON", async (metodo, ruta) => {
    const { app, productsRepo } = crearAppDePrueba([producto]);
    const res = await request(app)[metodo.toLowerCase()](ruta)
      .set(admin())
      .set("Content-Type", "text/plain")
      .send("name=Teclado&price=500");
    esErrorEstandar(res, 415, "Unsupported Media Type");
    expect(productsRepo._rows()[0].name).toBe("Audífonos inalámbricos");
  });

  test("409 · PostgreSQL rechaza un registro duplicado (23505)", async () => {
    const { app, productsRepo } = crearAppDePrueba();
    productsRepo.create = async () => {
      throw Object.assign(new Error("duplicate key value"), { code: "23505" });
    };
    const res = await request(app).post("/api/products").set(admin()).send(valido);
    esErrorEstandar(res, 409, "Conflict");
  });

  test("400 · PostgreSQL rechaza datos por una restricción CHECK (23514)", async () => {
    const { app, productsRepo } = crearAppDePrueba();
    productsRepo.create = async () => {
      throw Object.assign(new Error("violates check constraint"), { code: "23514" });
    };
    const res = await request(app).post("/api/products").set(admin()).send(valido);
    esErrorEstandar(res, 400, "Bad Request");
    expect(JSON.stringify(res.body)).not.toContain("check constraint");
  });

  test("503 · con la base de datos caída la consulta responde 503 y Retry-After", async () => {
    const { app, productsRepo } = crearAppDePrueba([producto]);
    productsRepo._setDisponible(false);
    const res = await request(app).get("/api/products");
    esErrorEstandar(res, 503, "Service Unavailable");
    expect(res.headers["retry-after"]).toBe("30");
    expect(JSON.stringify(res.body)).not.toContain("ECONNREFUSED");
  });

  test("500 · un error desconocido no revela detalles internos", async () => {
    const { app, productsRepo } = crearAppDePrueba();
    productsRepo.findAll = async () => {
      throw new Error("detalle interno secreto");
    };
    const res = await request(app).get("/api/products");
    esErrorEstandar(res, 500, "Internal Server Error");
    expect(JSON.stringify(res.body)).not.toContain("secreto");
  });
});

describe("GET /api/health", () => {
  test("200 cuando Express y la base de datos responden", async () => {
    const { app } = crearAppDePrueba();
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, status: "ok", database: "ok" });
  });

  test("503 cuando la base de datos no responde", async () => {
    const { app, productsRepo } = crearAppDePrueba();
    productsRepo._setDisponible(false);
    const res = await request(app).get("/api/health");
    esErrorEstandar(res, 503, "Service Unavailable");
    expect(res.body.database).toBe("no disponible");
  });
});

describe("Documentación Swagger", () => {
  test("/api/docs.json documenta todas las rutas y métodos de la API", async () => {
    const { app } = crearAppDePrueba();
    const res = await request(app).get("/api/docs.json");
    expect(res.status).toBe(200);
    expect(res.body.openapi).toMatch(/^3\./);

    const documentadas = Object.entries(res.body.paths).flatMap(([ruta, ops]) =>
      Object.keys(ops)
        .filter((m) => m !== "parameters")
        .map((m) => `${m.toUpperCase()} ${ruta}`)
    );
    expect(documentadas.sort()).toEqual(
      [
        "GET /api/products",
        "POST /api/products",
        "GET /api/products/{id}",
        "PUT /api/products/{id}",
        "DELETE /api/products/{id}",
        "POST /api/auth/login",
        "GET /api/auth/me",
        "GET /api/health",
      ].sort()
    );
  });

  test("cada operación documenta al menos una respuesta de error", async () => {
    const { app } = crearAppDePrueba();
    const { body } = await request(app).get("/api/docs.json");
    for (const ops of Object.values(body.paths)) {
      for (const [metodo, op] of Object.entries(ops)) {
        if (metodo === "parameters") continue;
        const codigos = Object.keys(op.responses).map(Number);
        expect(codigos.some((c) => c >= 400)).toBe(true);
      }
    }
  });

  test("/api/docs sirve la interfaz de Swagger UI", async () => {
    const { app } = crearAppDePrueba();
    const res = await request(app).get("/api/docs/");
    expect(res.status).toBe(200);
    expect(res.text).toContain("swagger-ui");
  });
});
