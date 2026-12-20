const ejemplo = require("./clima-ejemplo.json");
function interpretarClima(respuesta, fuente) {
  const actual = respuesta?.current;
  if (
    typeof actual?.time !== "string" ||
    !actual.time ||
    !Number.isFinite(actual.temperature_2m) ||
    !Number.isFinite(actual.wind_speed_10m)
  ) {
    return {
      estado: 502,
      error: "El servicio de clima no devolvió los datos esperados.",
    };
  }
  return {
    estado: 200,
    datos: {
      localidad: "San Fernando del Valle de Catamarca",
      momentoUtc: actual.time,
      temperaturaC: actual.temperature_2m,
      vientoKmh: actual.wind_speed_10m,
      fuente,
    },
  };
}
const urlClima =
  "https://api.open-meteo.com/v1/forecast?latitude=-28.47&longitude=-65.78" +
  "&current=temperature_2m,wind_speed_10m&temperature_unit=celsius" +
  "&wind_speed_unit=kmh&timezone=GMT";
function crearServicioClima({
  modo = process.env.CLIMA_MODO ?? "local",
  solicitar = globalThis.fetch,
  esperaMs = 3500,
} = {}) {
  if (modo !== "local" && modo !== "externo") {
    throw new Error("CLIMA_MODO debe ser local o externo.");
  }
  async function consultarClima() {
    if (modo === "local") {
      return interpretarClima(ejemplo, "ejemplo-local");
    }
    const signal = globalThis.AbortSignal.timeout(esperaMs);
    try {
      const respuesta = await solicitar(urlClima, { signal });
      if (!respuesta.ok) {
        return {
          estado: 502,
          error: "El servicio de clima respondió con un error.",
        };
      }
      const datosExternos = await respuesta.json();
      return interpretarClima(datosExternos, "Open-Meteo");
    } catch {
      if (signal.aborted) {
        return {
          estado: 504,
          error: "El servicio de clima tardó demasiado en responder.",
        };
      }
      return {
        estado: 502,
        error: "No se pudo leer una respuesta del servicio de clima.",
      };
    }
  }

  return { consultarClima };
}
module.exports = { crearServicioClima };
