# Evidencias

| Archivo | Qué muestra |
|---|---|
| `jest-supertest.png` | `npm test`: 31 pruebas automatizadas en verde (HU01–HU04 e INV01). |
| `postman-newman.png` | Ejecución de la colección de Postman con Newman contra la API local con PostgreSQL: 11 peticiones y 12 aserciones correctas. |

Las capturas de la aplicación publicada se agregan en el pull request de HU05.

## Verificación del 26 de noviembre de 2026

Ejecución local en Windows PowerShell con `npm.cmd test` desde `backend`: **5/5 suites y 35/35 pruebas aprobadas** en 6.97 s. Se probaron autenticación y las operaciones GET, POST, PUT y DELETE. La captura de Jest de la tabla corresponde a la ejecución anterior de 31 pruebas.

## Verificación del 30 de noviembre de 2026

- `npm test`: **6 suites y 61 pruebas aprobadas** (se agregaron los códigos de error estándar, `/api/health` con la base de datos y la documentación Swagger).
- Colección de Postman ejecutada con Newman contra la API local con PostgreSQL 16: **30 peticiones y 49 aserciones, 0 fallas** (`newman-30-nov.txt`).
- Con PostgreSQL detenido, la API responde 503 y sigue en ejecución; al reiniciar la base vuelve a responder 200 sin reiniciar Node.
