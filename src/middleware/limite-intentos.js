// Límite de intentos fallidos de login, COMPARTIDO por el login web y el de la API
// (se crea una sola instancia en app.js y se pasa a los dos routers).
//
// Regla: cinco fallos (401) en quince minutos por IP; el sexto intento recibe 429.
//
// El contador vive en la memoria de este proceso de Node: se pierde al reiniciar y
// no se comparte entre varias instancias. No tiene relación con las sesiones, que
// están en MongoDB. Además varias personas pueden compartir una IP (una red
// institucional, un proxy): una de ellas puede bloquear a las demás.
const VENTANA_MS = 15 * 60 * 1000;
const MAXIMO_FALLOS = 5;

function crearLimiteIntentos({
  ventanaMs = VENTANA_MS,
  maximo = MAXIMO_FALLOS,
  ahora = Date.now,
} = {}) {
  // ip -> arreglo de intentos { en: instante }. Se guardan SOLO fallos y los
  // intentos en curso (ver más abajo), nunca claves ni emails.
  const intentosPorIp = new Map();
  let ultimaLimpieza = ahora();

  function vigentes(ip, instante) {
    const lista = (intentosPorIp.get(ip) ?? []).filter(
      (intento) => instante - intento.en < ventanaMs,
    );

    if (lista.length === 0) {
      intentosPorIp.delete(ip);
    } else {
      intentosPorIp.set(ip, lista);
    }

    return lista;
  }

  // Sin temporizadores: cada tanto se barren las IP vencidas para que el mapa no crezca.
  function limpiarVencidos(instante) {
    if (instante - ultimaLimpieza < ventanaMs) return;

    ultimaLimpieza = instante;
    for (const ip of [...intentosPorIp.keys()]) {
      vigentes(ip, instante);
    }
  }

  // Middleware que va ANTES del controlador de login (web y API).
  //
  // Cada intento se anota al entrar y se quita al terminar si NO fue un 401:
  // así un envío de muchos intentos en paralelo no pasa todos antes de que el
  // primero termine de verificarse con bcrypt.
  function limitarLogin(req, res, next) {
    const instante = ahora();
    limpiarVencidos(instante);

    const ip = req.ip ?? "desconocida";
    const lista = vigentes(ip, instante);

    if (lista.length >= maximo) {
      const reintento = Math.ceil((lista[0].en + ventanaMs - instante) / 1000);
      res.set("Retry-After", String(Math.max(reintento, 1)));

      const mensaje =
        "Demasiados intentos fallidos de ingreso. Esperá unos minutos antes de volver a intentar.";

      if (req.baseUrl.startsWith("/api/")) {
        return res.status(429).json({ error: mensaje });
      }

      return res.status(429).render("no-encontrado", {
        titulo: "Demasiados intentos",
        mensaje,
        codigo: 429,
      });
    }

    const intento = { en: instante };
    intentosPorIp.set(ip, [...lista, intento]);

    res.on("finish", () => {
      if (res.statusCode === 401) return; // fallo de credenciales: queda contado

      const actual = intentosPorIp.get(ip);
      if (!actual) return;

      const resto = actual.filter((otro) => otro !== intento);
      if (resto.length === 0) {
        intentosPorIp.delete(ip);
      } else {
        intentosPorIp.set(ip, resto);
      }
    });

    return next();
  }

  return { limitarLogin };
}

module.exports = { crearLimiteIntentos, VENTANA_MS, MAXIMO_FALLOS };
