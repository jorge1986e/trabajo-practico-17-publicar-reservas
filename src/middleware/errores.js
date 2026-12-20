// Las rutas /api y /api/... responden siempre JSON.
function esRutaApi(req) {
  return req.path === "/api" || req.path.startsWith("/api/");
}

function tituloDeError(esPermiso, esEntrada) {
  if (esPermiso) return "Acceso denegado";
  return esEntrada ? "Solicitud inválida" : "Error del servicio";
}

function crearManejadorErrores({ salasPermitidas, turnosPermitidos }) {
  // Express reconoce un middleware de errores por sus CUATRO parámetros.
  return function manejarErrores(error, req, res, next) {
    if (res.headersSent) {
      return next(error);
    }

    const esValidacion = error.name === "ValidationError";
    const esJsonInvalido = error.type === "entity.parse.failed";

    const esEntrada =
      esValidacion ||
      esJsonInvalido ||
      error.codigo === "ID_INVALIDO" ||
      error.codigo === "FILTRO_INVALIDO" ||
      error.codigo === "CRITERIOS_INVALIDOS" ||
      error.codigo === "ENTRADA_INVALIDA";

    // Autorización: la sesión existe pero la cuenta no puede hacer esto (reserva
    // ajena) o falta/no coincide el token CSRF. Es 403, no un error de entrada.
    const esPermiso =
      error.codigo === "SIN_PERMISO" || error.codigo === "CSRF_INVALIDO";

    let estado = 500;
    if (esPermiso) {
      estado = 403;
    } else if (esEntrada) {
      estado = 400;
    }

    let mensaje = esEntrada
      ? "Revisá los datos enviados."
      : "No se pudo completar la operación.";

    if (error.codigo === "SIN_PERMISO") {
      mensaje = "No tenés permiso para operar sobre esta reserva.";
    } else if (error.codigo === "CSRF_INVALIDO") {
      mensaje =
        "Falta el token de seguridad o ya no es válido. Recargá el formulario e intentá de nuevo.";
    } else if (esJsonInvalido) {
      mensaje = "El cuerpo de la solicitud contiene un JSON inválido.";
    } else if (error.codigo === "ID_INVALIDO") {
      mensaje = "El identificador debe tener 24 caracteres hexadecimales.";
    } else if (error.codigo === "CRITERIOS_INVALIDOS") {
      // Mensaje propio, redactado en leerCriterios: no incluye el valor recibido.
      mensaje = error.message;
    } else if (error.codigo === "FILTRO_INVALIDO") {
      mensaje = "El filtro de sala debe ser un único texto no vacío.";
    }

    // Diagnóstico sin secretos: solo identificador de solicitud y nombre del error.
    console.error("Solicitud fallida:", res.locals.solicitudId, error.name);

    if (esRutaApi(req)) {
      return res.status(estado).json({
        error: mensaje,
        campos: esValidacion ? Object.keys(error.errors) : [],
      });
    }

    // Validación del modelo durante la edición: vuelve a editar con los textos
    // recibidos. Va antes de la rama de creación.
    if (esValidacion && req.method === "POST" && res.locals.edicion) {
      return res.status(400).render("reservas/editar", {
        ...res.locals.edicion,
        errores: Object.values(error.errors).map((detalle) => detalle.message),
      });
    }

    // Validación del modelo durante el cambio de estado: vuelve a esa pantalla.
    if (esValidacion && req.method === "POST" && res.locals.cambioEstado) {
      return res.status(400).render("reservas/estado", {
        ...res.locals.cambioEstado,
        errores: Object.values(error.errors).map((detalle) => detalle.message),
      });
    }

    // Validación del modelo durante un POST del formulario: se vuelve a mostrar.
    if (esValidacion && req.method === "POST") {
      return res.status(400).render("reservas/nueva", {
        titulo: "Nueva reserva",
        salasPermitidas,
        turnosPermitidos,
        valores: {},
        errores: Object.values(error.errors).map((detalle) => detalle.message),
      });
    }

    return res.status(estado).render("no-encontrado", {
      titulo: tituloDeError(esPermiso, esEntrada),
      mensaje,
      codigo: estado,
    });
  };
}

module.exports = { crearManejadorErrores, esRutaApi };
