// Servicio persistente: habla con Mongoose. No conoce req, res, EJS ni códigos HTTP.
const mongoose = require("mongoose");
const { Reserva } = require("../modelos/reserva");

// Convierte un documento de Mongo en un objeto simple para las vistas y la API.
// El _id (ObjectId) pasa a ser un texto llamado "id".
function representarReserva(documento) {
  return {
    id: documento._id.toString(),
    estudiante: documento.estudiante,
    email: documento.email,
    sala: documento.sala,
    fecha: documento.fecha,
    turno: documento.turno,
    personas: documento.personas,
    estado: documento.estado,
  };
}

function crearError(mensaje, codigo) {
  const error = new Error(mensaje);
  error.codigo = codigo;
  return error;
}

// Propiedad: la sesión entrega el id del usuario como texto. Se valida igual que
// un id de reserva para que nunca llegue un objeto u operador al filtro.
function comprobarUsuario(usuarioId) {
  if (
    typeof usuarioId !== "string" ||
    !mongoose.isObjectIdOrHexString(usuarioId)
  ) {
    throw crearError("Sesión inválida", "SIN_PERMISO");
  }
}

// Un ID mal formado es un error de entrada (400), no un recurso ausente (404).
function comprobarId(id) {
  if (typeof id !== "string" || !mongoose.isObjectIdOrHexString(id)) {
    throw crearError("Identificador inválido", "ID_INVALIDO");
  }
}

// El texto del estudiante se busca como fragmento LITERAL: los signos de
// expresión regular (+ [ . * ( ) etc.) se escapan para que sean texto común.
function escaparTextoLiteral(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function crearServicioReservasMongo({
  salasPermitidas = [],
  turnosPermitidos = [],
} = {}) {
  // sala es opcional. Si llega, debe ser un texto no vacío (no un arreglo ni un objeto).
  async function listar(sala) {
    const filtro = {};

    if (sala !== undefined) {
      if (typeof sala !== "string" || sala.trim() === "") {
        throw crearError("Filtro de sala inválido", "FILTRO_INVALIDO");
      }
      filtro.sala = sala;
    }

    const documentos = await Reserva.find(filtro).lean();
    return documentos.map(representarReserva);
  }

  // Devuelve la reserva o null si no existe. Un ID mal formado es un error de entrada.
  async function obtenerPorId(id) {
    comprobarId(id);

    const documento = await Reserva.findById(id).lean();
    return documento ? representarReserva(documento) : null;
  }

  // Se copian solo los seis campos admitidos: nunca "datos" completo.
  // El propietario es el segundo argumento (id de la sesión), no un campo de datos.
  async function crear(datos, usuarioId) {
    comprobarUsuario(usuarioId);

    const documento = await Reserva.create({
      propietario: usuarioId,
      estudiante: datos.estudiante,
      email: datos.email,
      sala: datos.sala,
      fecha: datos.fecha,
      turno: datos.turno,
      personas: datos.personas,
    });

    return representarReserva(documento);
  }

  async function contar() {
    return Reserva.countDocuments();
  }

  function obtenerOpciones() {
    return {
      salasPermitidas: [...salasPermitidas],
      turnosPermitidos: [...turnosPermitidos],
    };
  }

  // Regla común (web y API): la escritura lleva _id Y propietario en el filtro,
  // así que solo la cuenta creadora puede modificar. Si no se escribió nada se
  // distingue por qué: la reserva no existe (null / false -> 404) o existe y es
  // de otra cuenta o no tiene dueño (SIN_PERMISO -> 403).
  async function negarOIgnorar(id) {
    const existe = await Reserva.exists({ _id: id });

    if (existe) {
      throw crearError("Sin permiso sobre la reserva", "SIN_PERMISO");
    }
  }

  // PUT: reemplazo completo con los siete campos editables. El propietario se
  // conserva: el filtro ya lo fija y se repite en el documento de reemplazo.
  // upsert:false: un ID ausente no crea nada (null).
  async function reemplazar(id, datos, usuarioId) {
    comprobarId(id);
    comprobarUsuario(usuarioId);

    const documento = await Reserva.findOneAndReplace(
      { _id: id, propietario: usuarioId },
      {
        estudiante: datos.estudiante,
        email: datos.email,
        sala: datos.sala,
        fecha: datos.fecha,
        turno: datos.turno,
        personas: datos.personas,
        estado: datos.estado,
        propietario: usuarioId,
      },
      { returnDocument: "after", runValidators: true, upsert: false },
    );

    if (!documento) {
      await negarOIgnorar(id);
      return null;
    }

    return representarReserva(documento);
  }

  // PATCH: solo personas y estado, con al menos uno. El $set se arma campo por
  // campo con una lista cerrada: propietario no es editable.
  async function actualizar(id, datos, usuarioId) {
    comprobarId(id);
    comprobarUsuario(usuarioId);

    const cambios = {};
    for (const campo of ["personas", "estado"]) {
      if (Object.hasOwn(datos, campo)) {
        cambios[campo] = datos[campo];
      }
    }

    if (Object.keys(cambios).length === 0) {
      throw crearError("Actualización vacía", "ENTRADA_INVALIDA");
    }

    const documento = await Reserva.findOneAndUpdate(
      { _id: id, propietario: usuarioId },
      { $set: cambios },
      { returnDocument: "after", runValidators: true, upsert: false },
    );

    if (!documento) {
      await negarOIgnorar(id);
      return null;
    }

    return representarReserva(documento);
  }

  // Borrado físico de un solo documento propio. true si lo eliminó, false si no existía.
  async function eliminar(id, usuarioId) {
    comprobarId(id);
    comprobarUsuario(usuarioId);

    const resultado = await Reserva.deleteOne({
      _id: id,
      propietario: usuarioId,
    });

    if (resultado.deletedCount === 1) {
      return true;
    }

    await negarOIgnorar(id);
    return false;
  }

  // Para los GET de formularios (editar, estado, eliminar): devuelve la reserva
  // solo si es de la cuenta activa. null = no existe; SIN_PERMISO = existe y es
  // de otra cuenta. Evita mostrar el formulario con datos ajenos.
  async function obtenerPropia(id, usuarioId) {
    comprobarId(id);
    comprobarUsuario(usuarioId);

    const documento = await Reserva.findOne({
      _id: id,
      propietario: usuarioId,
    }).lean();

    if (documento) {
      return representarReserva(documento);
    }

    await negarOIgnorar(id);
    return null;
  }

  // Detalle público + saber si la cuenta activa es la creadora (para mostrar o
  // no las acciones). No publica el propietario. usuarioId puede ser undefined.
  async function obtenerConPropiedad(id, usuarioId) {
    comprobarId(id);

    const documento = await Reserva.findById(id).lean();

    if (!documento) {
      return null;
    }

    const esPropia =
      typeof usuarioId === "string" &&
      documento.propietario !== undefined &&
      documento.propietario.toString() === usuarioId;

    return { reserva: representarReserva(documento), esPropia };
  }

  // Lectura privada de la cuenta creadora. populate reemplaza el ObjectId guardado
  // en "propietario" por el documento de Usuario, pero con select("email") solo
  // trae el email (el hash tiene select:false y además no se pide).
  // Solo la cuenta propietaria puede leerla: el filtro incluye el propietario.
  async function obtenerCreadora(id, usuarioId) {
    comprobarId(id);
    comprobarUsuario(usuarioId);

    const documento = await Reserva.findOne({
      _id: id,
      propietario: usuarioId,
    })
      .select("propietario")
      .populate({ path: "propietario", select: "email" })
      .lean();

    if (!documento) {
      await negarOIgnorar(id);
      return null;
    }

    // Si la cuenta relacionada ya no existe, populate deja null: se informa la ausencia.
    const cuenta = documento.propietario;

    return {
      reservaId: documento._id.toString(),
      creadora: cuenta
        ? { id: cuenta._id.toString(), email: cuenta.email }
        : null,
    };
  }

  //----------------------------//
  async function consultar(sala, orden = "estudiante", pagina = 1, limite = 2) {
    const filtro = {};

    if (sala !== undefined) {
      filtro.sala = sala.trim();
    }

    const ordenamientos = {
      estudiante: { estudiante: 1, _id: 1 },
      "personas-asc": { personas: 1, _id: 1 },
      "personas-desc": { personas: -1, _id: 1 },
    };

    const salto = (pagina - 1) * limite;

    const total = await Reserva.countDocuments(filtro);

    const documentos = await Reserva.find(filtro)
      .select("estudiante email sala fecha turno personas estado")
      .sort(ordenamientos[orden])
      .skip(salto)
      .limit(limite)
      .lean();

    const datos = documentos.map(representarReserva);

    return {
      datos,
      pagina,
      limite,
      total,
      paginas: Math.ceil(total / limite),
    };
  }

  // TP 13: búsqueda por fragmento de estudiante + sala exacta + orden + páginas.
  // Recibe criterios ya validados por leerCriterios. El filtro se arma aquí:
  // nunca llega un operador de MongoDB desde la URL.
  async function buscar({ q, sala, orden, pagina, limite }) {
    const filtro = {};

    if (q !== "") {
      // Fragmento literal, sin distinguir mayúsculas (las tildes sí cuentan).
      filtro.estudiante = new RegExp(escaparTextoLiteral(q), "i");
    }

    if (sala !== "") {
      filtro.sala = sala;
    }

    const ordenamientos = {
      estudiante: { estudiante: 1, _id: 1 },
      "personas-asc": { personas: 1, _id: 1 },
      "personas-desc": { personas: -1, _id: 1 },
    };

    // El mismo filtro para contar y para buscar.
    const total = await Reserva.countDocuments(filtro);

    const documentos = await Reserva.find(filtro)
      .select("estudiante email sala fecha turno personas estado")
      .sort(ordenamientos[orden])
      .skip((pagina - 1) * limite)
      .limit(limite)
      .lean();

    return {
      datos: documentos.map(representarReserva),
      pagina,
      limite,
      total,
      paginas: Math.ceil(total / limite),
    };
  }

  return {
    listar,
    obtenerPorId,
    crear,
    reemplazar,
    actualizar,
    eliminar,
    contar,
    obtenerOpciones,
    consultar,
    buscar,
    obtenerPropia,
    obtenerConPropiedad,
    obtenerCreadora,
  };
}

module.exports = { crearServicioReservasMongo };
