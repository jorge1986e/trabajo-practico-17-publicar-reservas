const express = require("express");
const { entregarTokenApi } = require("../middleware/csrf");

// Montado en /api/auth desde app.js.
// limitarLogin: contador de fallos compartido con el login web.
function crearRouterAuthApi(controladorAuth, limitarLogin) {
  const router = express.Router();

  // Token de la sesión actual (anónima o no). Pedir uno nuevo tras login y logout.
  router.get("/csrf", entregarTokenApi);

  router.post("/registro", controladorAuth.registrarApi);
  router.post("/login", limitarLogin, controladorAuth.ingresarApi);
  router.get("/sesion", controladorAuth.mostrarSesionApi);
  router.post("/salir", controladorAuth.salirApi);

  return router;
}

module.exports = { crearRouterAuthApi };
