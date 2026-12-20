const test = require("node:test");
const assert = require("node:assert/strict");
const { setTimeout: esperar } = require("node:timers/promises");
const { crearServicioClima } = require("../src/servicios/clima");

test("selecciona los campos y conserva el cero", async () => {
  const servicio = crearServicioClima({
    modo: "externo",
    solicitar: async () =>
      globalThis.Response.json({
        campoExtra: "no se usa",
        current: {
          time: "2026-12-07T12:00",
          temperature_2m: 0,
          wind_speed_10m: 12.1,
        },
      }),
  });

  const resultado = await servicio.consultarClima();
  assert.equal(resultado.estado, 200);
  assert.deepEqual(resultado.datos, {
    localidad: "San Fernando del Valle de Catamarca",
    momentoUtc: "2026-12-07T12:00",
    temperaturaC: 0,
    vientoKmh: 12.1,
    fuente: "Open-Meteo",
  });
});

test("rechaza un HTTP incorrecto del proveedor", async () => {
  const servicio = crearServicioClima({
    modo: "externo",
    solicitar: async () => new globalThis.Response(null, { status: 503 }),
  });

  const resultado = await servicio.consultarClima();
  assert.equal(resultado.estado, 502);
  assert.equal(resultado.datos, undefined);
});

test("devuelve 504 si se agota el tiempo de espera", async () => {
  const servicio = crearServicioClima({
    modo: "externo",
    esperaMs: 20,
    solicitar: async (url, { signal }) => {
      await esperar(1000, undefined, { signal });
      assert.fail("La espera simulada debía cancelarse");
    },
  });

  const resultado = await servicio.consultarClima();
  assert.equal(resultado.estado, 504);
});
test("el modo local usa datos de ejemplo", async () => {
  const servicio = crearServicioClima({
    modo: "local",
    solicitar: async () => assert.fail("El modo local no debe solicitar datos"),
  });

  const resultado = await servicio.consultarClima();
  assert.equal(resultado.estado, 200);
  assert.equal(resultado.datos.fuente, "ejemplo-local");
});

test("rechaza datos inválidos del proveedor con 502", async () => {
  const servicio = crearServicioClima({
    modo: "externo",
    solicitar: async () =>
      globalThis.Response.json({
        current: { time: "2026-12-07T12:00", temperature_2m: "frío" },
      }),
  });

  const resultado = await servicio.consultarClima();
  assert.equal(resultado.estado, 502);
  assert.equal(resultado.datos, undefined);
});
