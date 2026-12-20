# Trabajo práctico 17 - Reservas de salas publicadas

## Versión publicada

| Dato | Valor |
| --- | --- |
| URL HTTPS | https://trabajo-practico-17-publicar-reserv-three.vercel.app/ |
| Fecha del despliegue | 2026-12-20 |


Aplicación Express + MongoDB (Atlas) para reservar salas, con cuentas, sesiones,
protección CSRF y API JSON.

## Versión publicada

| Dato | Valor |
| --- | --- |
| URL HTTPS | https://COMPLETAR.vercel.app |
| Fecha del despliegue | COMPLETAR (AAAA-MM-DD) |
| Commit | COMPLETAR (hash corto) |

## Arranque local

```bash
npm install
cp .env.example .env   # completar los valores propios
npm run start:local    # http://localhost:3000
npm test               # pruebas de clima
```

Variables de entorno (sin valores reales):

```
MONGODB_URI=mongodb+srv://USUARIO:CLAVE@CLUSTER.mongodb.net/reservas_salas_u16
SESSION_SECRET=al-menos-32-caracteres-aleatorios
CLIMA_MODO=local
```

En Vercel (Production) se cargan esas tres variables. `vercel.json` ejecuta
`npm test` al construir. La entrada es `app.js` (exporta Express).

## Evidencias

### Consulta
- Listado: `GET /reservas` -> COMPLETAR (estado y dato reconocible)
- `GET /api/reservas/consulta` -> estado 200, COMPLETAR (dato reconocible)

### Sesión y escritura
- Alta desde la web (Ana Alba, ana.alba@example.com, Sala Norte, 2 personas, Mañana): ID `COMPLETAR`
- Estado anterior: `pendiente`
- `PATCH /api/reservas/{id}` con `{"estado":"confirmada"}` -> COMPLETAR (estado HTTP y cuerpo)
- Estado al recargar la web: COMPLETAR

### Permisos
- Con otra cuenta de práctica (COMPLETAR@example.com):
  - Sin sesión, el PATCH responde COMPLETAR (401/403)
  - Con la otra cuenta, el PATCH responde COMPLETAR y el estado queda sin cambios en la web

### Integración
- `/clima` y `GET /api/clima` en modo local: valor coincidente COMPLETAR (por ejemplo temperatura), fuente COMPLETAR

> Los datos son ficticios. Credenciales, cookies, tokens y la URI real de Atlas no se incluyen.
