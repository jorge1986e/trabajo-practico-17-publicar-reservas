const mongoose = require("mongoose");
const {
  conectarBaseDatos,
  desconectarBaseDatos,
} = require("../src/config/base-datos");
const { Reserva } = require("../src/modelos/reserva");
const { Usuario } = require("../src/modelos/usuario");

// Uso: npm run crear -- email.de.una.cuenta.registrada@example.com
// La reserva queda a nombre de esa cuenta (propietario). Datos ficticios fijos:
// cada ejecución crea un documento nuevo, aunque los campos sean idénticos.
const datosReserva = {
  estudiante: "Estudiante de Prueba",
  email: "estudiante@ejemplo.com",
  sala: "Sala Sur",
  fecha: "30-10-2026",
  turno: "Tarde",
  personas: 4,
};

async function main() {
  try {
    const email = process.argv[2]?.trim().toLowerCase();

    if (!email) {
      console.error("Falta el email de una cuenta ya registrada.");
      console.error("Uso: npm run crear -- cuenta@example.com");
      process.exitCode = 1;
      return;
    }

    await conectarBaseDatos();

    const cuenta = await Usuario.findOne({ email });

    if (!cuenta) {
      console.error("No existe una cuenta con ese email. Registrala primero.");
      process.exitCode = 1;
      return;
    }

    const reserva = await Reserva.create({
      ...datosReserva,
      propietario: cuenta._id,
    });
    // Este mensaje se imprime solo después de que MongoDB confirmó la escritura.
    console.log("Reserva guardada. _id:", reserva._id.toString());
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      console.error("Reserva rechazada por validación (no se guardó).");
      for (const [campo, detalle] of Object.entries(error.errors)) {
        console.error(`- ${campo}: ${detalle.message}`);
      }
    } else {
      console.error("No se pudo crear la reserva.");
      console.error("Nombre del error:", error.name);
      console.error("Revisar configuración y conexión con MongoDB.");
    }
    process.exitCode = 1;
  } finally {
    await desconectarBaseDatos();
  }
}

main();
