const express = require("express");

// Montado en /auth desde app.js.
// limitarLogin: contador de fallos compartido con la API (ver limite-intentos.js).
function crearRouterAuth(controladorAuth, limitarLogin) {
  const router = express.Router();

  router.get("/registro", controladorAuth.mostrarRegistro);
  router.post("/registro", controladorAuth.registrarWeb);
  router.get("/login", controladorAuth.mostrarLogin);
  router.post("/login", limitarLogin, controladorAuth.ingresarWeb);
  // Cerrar sesión cambia estado: solo POST (un GET podría dispararse con un enlace).
  router.post("/salir", controladorAuth.salirWeb);

  return router;
}

module.exports = { crearRouterAuth };
