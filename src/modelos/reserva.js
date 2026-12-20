const mongoose = require("mongoose");

const salasPermitidas = ["Sala Norte", "Sala Sur", "Sala Multimedia"];
const turnosPermitidos = ["Mañana", "Tarde", "Noche"];

const esquemaReserva = new mongoose.Schema({
  estudiante: {
    type: String,
    required: [true, "El estudiante es obligatorio"],
    trim: true,
  },
  email: {
    type: String,
    required: [true, "El email es obligatorio"],
    trim: true,
    match: [/@/, "El email debe contener @"],
  },
  sala: {
    type: String,
    required: [true, "La sala es obligatoria"],
    enum: {
      values: salasPermitidas,
      message: "Sala no permitida: {VALUE}",
    },
  },
  fecha: {
    type: String,
    required: [true, "La fecha es obligatoria"],
    trim: true,
  },
  turno: {
    type: String,
    required: [true, "El turno es obligatorio"],
    trim: true,
    enum: {
      values: turnosPermitidos,
      message: "Turno no permitido: {VALUE}",
    },
  },
  personas: {
    type: Number,
    required: [true, "La cantidad de personas es obligatoria"],
    min: [1, "Debe haber al menos 1 persona"],
    max: [6, "No puede haber más de 6 personas"],
    validate: {
      validator: Number.isInteger,
      message: "La cantidad de personas debe ser un número entero",
    },
  },
  estado: {
    type: String,
    enum: ["pendiente", "confirmada"],
    default: "pendiente",
  },
  // Cuenta creadora. Siempre sale de la sesión, nunca del cuerpo de la solicitud.
  // Las reservas anteriores a la unidad 15 no lo tienen: se pueden consultar,
  // pero nadie las puede modificar (no se asignan a la cuenta activa).
  propietario: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Usuario",
    required: [true, "La reserva necesita una cuenta propietaria"],
    index: true,
  },
});

// Modelo "Reserva" asociado explícitamente a la colección "reservas".
const Reserva = mongoose.model("Reserva", esquemaReserva, "reservas");

module.exports = { Reserva, salasPermitidas, turnosPermitidos };
