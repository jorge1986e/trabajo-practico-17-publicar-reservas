// Token CSRF ligado a la sesión (patrón "synchronizer token").
//
// - El token es un texto aleatorio guardado en req.session.csrfToken (en MongoDB,
//   junto con el resto de la sesión). La cookie solo lleva el id de sesión.
// - Web: campo oculto "_csrf" en cada formulario POST. API: cabecera X-CSRF-Token.
// - Login y logout cambian la sesión (regenerate / destroy): el token anterior
//   deja de valer y hay que pedir uno nuevo en la sesión nueva.
const crypto = require("node:crypto");

const CAMPO_FORMULARIO = "_csrf";
const CABECERA_API = "x-csrf-token";
const METODOS_SEGUROS = ["GET", "HEAD", "OPTIONS"];

// Las rutas /api y /api/... usan la cabecera; el resto, el campo del formulario.
function esSolicitudApi(req) {
  return req.path === "/api" || req.path.startsWith("/api/");
}

// Devuelve el token de la sesión y lo crea si todavía no existe. Crear el token
// modifica la sesión: express-session la guarda y envía la cookie (también a
// quien aún no ingresó, que lo necesita para registrarse o ingresar).
// Sin sesión cargada (error previo al middleware de sesión) devuelve "".
function obtenerToken(req) {
  if (!req.session) {
    return "";
  }

  if (typeof req.session.csrfToken !== "string") {
    req.session.csrfToken = crypto.randomBytes(32).toString("hex");
  }

  return req.session.csrfToken;
}

// Comparación en tiempo constante. Solo se comparan textos de igual longitud.
function tokensIguales(recibido, esperado) {
  if (typeof recibido !== "string" || typeof esperado !== "string") {
    return false;
  }

  const a = Buffer.from(recibido);
  const b = Buffer.from(esperado);

  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function errorCsrf() {
  const error = new Error("Token CSRF ausente o inválido");
  error.codigo = "CSRF_INVALIDO";
  return error;
}

// Va ANTES de la sesión: deja disponible csrf() en las vistas. El token se crea
// recién cuando una vista lo pide (así una visita anónima al listado no crea sesión).
function exponerCsrf(req, res, next) {
  res.locals.csrf = () => obtenerToken(req);
  next();
}

// Va DESPUÉS de la sesión y de los parsers, ANTES de las rutas: toda escritura
// (POST, PUT, PATCH, DELETE) de web y API, incluidos registro, login y logout.
// Orden de respuestas: sin token -> 403; con token válido y sin sesión -> 401 o
// redirección al login, que decide exigirSesion después.
function exigirCsrf(req, res, next) {
  if (METODOS_SEGUROS.includes(req.method)) {
    return next();
  }

  const esperado = req.session?.csrfToken;
  let recibido;

  if (esSolicitudApi(req)) {
    recibido = req.get(CABECERA_API);
  } else {
    recibido = req.body?.[CAMPO_FORMULARIO];

    // Se quita antes de los validadores de cada recurso, que rechazan campos extra.
    if (typeof req.body === "object" && req.body !== null) {
      delete req.body[CAMPO_FORMULARIO];
    }
  }

  if (!tokensIguales(recibido, esperado)) {
    return next(errorCsrf());
  }

  return next();
}

// GET /api/auth/csrf: entrega el token de la sesión actual (la crea si no hay).
function entregarTokenApi(req, res) {
  res.set("Cache-Control", "no-store");
  return res.json({ csrfToken: obtenerToken(req) });
}

module.exports = {
  CAMPO_FORMULARIO,
  exponerCsrf,
  exigirCsrf,
  entregarTokenApi,
  obtenerToken,
};
