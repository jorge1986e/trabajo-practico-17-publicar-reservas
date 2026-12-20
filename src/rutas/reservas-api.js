const express = require("express");
const { validarActualizacion } = require("../middleware/cambios-reservas");

// Caminos relativos: el router se monta en /api/reservas desde app.js.
// GET públicos; POST, PUT, PATCH y DELETE exigen sesión antes de validar.
// Token CSRF (X-CSRF-Token) y propiedad: ver app.js y servicios/reservas-mongo.js.
function crearRouterReservasApi(
  controladorReservas,
  validarReserva,
  validarReemplazo,
  exigirSesion,
) {
  const router = express.Router();

  router.get("/", controladorReservas.listarApi);
  // "/consulta" va antes de "/:id", si no Express la tomaría como un id.
  router.get("/consulta", controladorReservas.consultarApi);
  // Lectura privada de la cuenta creadora (solo propietario). Antes de "/:id".
  router.get("/:id/autor", exigirSesion, controladorReservas.creadoraApi);
  router.get("/:id", controladorReservas.obtenerApi);
  router.post("/", exigirSesion, validarReserva, controladorReservas.crearApi);
  router.put(
    "/:id",
    exigirSesion,
    validarReemplazo,
    controladorReservas.reemplazarApi,
  );
  router.patch(
    "/:id",
    exigirSesion,
    validarActualizacion,
    controladorReservas.actualizarApi,
  );
  router.delete("/:id", exigirSesion, controladorReservas.eliminarApi);

  return router;
}

module.exports = { crearRouterReservasApi };
