// Punto de entrada para Vercel: exporta una app Express (sin app.listen).
// Hace lo mismo que src/index.js, pero la conexión se prepara en la primera
// solicitud y se reutiliza mientras la función siga "caliente".
const express = require("express");
// Referencia explícita: Express carga "ejs" dinámicamente y Vercel podría no incluirlo.
require("ejs");
const { leerConfiguracion } = require("./src/config/entorno");
const { conectarBaseDatos } = require("./src/config/base-datos");
const { crearAlmacenSesiones } = require("./src/config/sesiones");
const {
  crearServicioReservasMongo,
} = require("./src/servicios/reservas-mongo");
const { crearServicioUsuarios } = require("./src/servicios/usuarios");
const { salasPermitidas, turnosPermitidos } = require("./src/modelos/reserva");
const { Usuario } = require("./src/modelos/usuario");
const { crearApp } = require("./src/crear-app");

const entrada = express();
let preparacion;

async function prepararAplicacion() {
  const { formatoRegistro, esProduccion, secretoSesion } = leerConfiguracion();

  await conectarBaseDatos();
  await Usuario.init();

  // Las sesiones usan el mismo cliente de Mongoose, ya conectado.
  const almacenSesiones = crearAlmacenSesiones();
  const servicioUsuarios = crearServicioUsuarios();
  const servicioReservas = crearServicioReservasMongo({
    salasPermitidas,
    turnosPermitidos,
  });

  // crearApp ya configura el motor EJS y "trust proxy" cuando esProduccion es true.
  return crearApp({
    servicioReservas,
    servicioUsuarios,
    almacenSesiones,
    formatoRegistro,
    secretoSesion,
    esProduccion,
  });
}

entrada.use(async (req, res, next) => {
  if (!preparacion) {
    preparacion = prepararAplicacion().catch((error) => {
      preparacion = undefined; // permite reintentar en la próxima solicitud
      throw error;
    });
  }

  let app;
  try {
    app = await preparacion;
  } catch (error) {
    console.error("Fallo al preparar la aplicación:", error.name);
    if (error.codigo === "CONFIGURACION") {
      console.error(error.message); // no incluye secretos ni la URI
    }
    const mensaje = "Servicio temporalmente no disponible.";
    res.set("Cache-Control", "no-store");
    if (req.path.startsWith("/api/")) {
      return res.status(503).json({ error: mensaje });
    }
    return res.status(503).type("text").send(mensaje);
  }

  return app(req, res, next);
});

module.exports = entrada;
