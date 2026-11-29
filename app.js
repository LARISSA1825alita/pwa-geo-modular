// app.js - Lógica de UI, patrón de pre-permiso y consumo de geo-helper.js
// Sin async/await: solo new Promise(), .then() y .catch().

// ---------- Referencias al DOM ----------
const $ = (id) => document.getElementById(id);

const btnAdjuntar = $('btnAdjuntar');
const estadoPermiso = $('estadoPermiso');
const tarjetaPrePermiso = $('tarjetaPrePermiso');
const btnConfirmarUbicacion = $('btnConfirmarUbicacion');
const btnUsarManual = $('btnUsarManual');
const cargando = $('cargando');
const textoCargando = $('textoCargando');
const mensajeError = $('mensajeError');
const resultado = $('resultado');
const insigniaPrecision = $('insigniaPrecision');
const planB = $('planB');
const instruccionesReactivar = $('instruccionesReactivar');
const selectorZona = $('selectorZona');
const btnGuardarZona = $('btnGuardarZona');
const btnReintentar = $('btnReintentar');
const zonaElegida = $('zonaElegida');
const btnCercanas = $('btnCercanas');
const resultadoCercanas = $('resultadoCercanas');

// ---------- Catálogo de zonas (Plan B y cálculo de cercanía) ----------
const ZONAS = [
  { id: 'utez', nombre: 'UTEZ · Emiliano Zapata', lat: 18.8506, lon: -99.2006 },
  { id: 'cuernavaca', nombre: 'Cuernavaca Centro', lat: 18.9218, lon: -99.2347 },
  { id: 'jiutepec', nombre: 'Jiutepec', lat: 18.8813, lon: -99.1777 },
  { id: 'temixco', nombre: 'Temixco', lat: 18.8538, lon: -99.2253 },
  { id: 'xochitepec', nombre: 'Xochitepec', lat: 18.7808, lon: -99.2311 },
  { id: 'yautepec', nombre: 'Yautepec', lat: 18.8833, lon: -99.0667 },
  { id: 'cuautla', nombre: 'Cuautla', lat: 18.8121, lon: -98.9548 }
];

ZONAS.forEach((zona) => {
  const opcion = document.createElement('option');
  opcion.value = zona.id;
  opcion.textContent = zona.nombre;
  selectorZona.appendChild(opcion);
});
const opcionOtra = document.createElement('option');
opcionOtra.value = 'otra';
opcionOtra.textContent = 'Otra zona (fuera de la lista)';
selectorZona.appendChild(opcionOtra);

// ---------- Detección de plataforma ----------
const ua = navigator.userAgent;
const esIOS = /iPad|iPhone|iPod/.test(ua) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const esAndroid = /Android/i.test(ua);
const esStandalone = window.matchMedia('(display-mode: standalone)').matches ||
  window.navigator.standalone === true;

// ---------- Utilidades de UI ----------
function ocultarTodo() {
  [tarjetaPrePermiso, cargando, mensajeError, resultado].forEach((el) => { el.hidden = true; });
}

function mostrarCargando(texto) {
  textoCargando.textContent = texto || 'Obteniendo coordenadas…';
  cargando.hidden = false;
  btnAdjuntar.disabled = true;
  btnConfirmarUbicacion.disabled = true;
}

function ocultarCargando() {
  cargando.hidden = true;
  btnAdjuntar.disabled = false;
  btnConfirmarUbicacion.disabled = false;
}

function mostrarMensajeError(texto) {
  mensajeError.textContent = texto;
  mensajeError.hidden = false;
}

function pintarEstadoPermiso(estado) {
  const textos = {
    granted: 'concedido ✅',
    denied: 'bloqueado ⛔',
    prompt: 'pendiente (se preguntará) ❔'
  };
  estadoPermiso.textContent = 'Estado del permiso: ' + (textos[estado] || estado);
}

function fuenteProbable(precisionMetros) {
  if (precisionMetros < UMBRAL_PRECISION_ALTA_METROS) return 'Satélites GPS / GNSS';
  if (precisionMetros <= 300) return 'Triangulación Wi-Fi / torres celulares';
  return 'Dirección IP (muy aproximada)';
}

function zonaMasCercana(latitud, longitud) {
  let mejor = null;
  ZONAS.forEach((zona) => {
    const distancia = calcularDistanciaMetros(latitud, longitud, zona.lat, zona.lon);
    if (!mejor || distancia < mejor.distancia) {
      mejor = { zona: zona, distancia: distancia };
    }
  });
  return mejor;
}

function formatearDistancia(metros) {
  return metros < 1000 ? Math.round(metros) + ' m' : (metros / 1000).toFixed(1) + ' km';
}

function instruccionesSegunPlataforma() {
  if (esIOS && esStandalone) {
    return 'Estás en la PWA instalada en iPhone: sus permisos son independientes de Safari. ' +
      'Ve a Ajustes › Privacidad y seguridad › Localización y habilita "Sitios web de Safari", ' +
      'o elimina y vuelve a agregar la app a la pantalla de inicio.';
  }
  if (esIOS) {
    return 'En iPhone: toca "aA" en la barra de Safari › Configuración del sitio web › Ubicación › Permitir. ' +
      'Verifica también Ajustes › Privacidad y seguridad › Localización › Sitios web de Safari.';
  }
  if (esAndroid) {
    return 'En Android: toca el ícono a la izquierda de la URL › Permisos › Ubicación › Permitir. ' +
      'En Android 12+ elige "Precisa" para obtener precisión GPS.';
  }
  return 'En tu computadora: haz clic en el ícono junto a la URL (candado/ajustes) › Ubicación › Permitir, y recarga la página.';
}

// ---------- Renderizado del resultado ----------
function renderizarResultadoUbicacion(ubicacion) {
  const diagnostico = evaluarPrecision(ubicacion.precisionMetros);
  const cercana = zonaMasCercana(ubicacion.latitud, ubicacion.longitud);

  insigniaPrecision.textContent = diagnostico.etiqueta + ' · ±' + ubicacion.precisionMetros + ' m';
  insigniaPrecision.className = 'insignia insignia-' + diagnostico.nivel;

  $('valLatitud').textContent = ubicacion.latitud.toFixed(6);
  $('valLongitud').textContent = ubicacion.longitud.toFixed(6);
  $('valPrecision').textContent = ubicacion.precisionMetros + ' metros';
  $('valFuente').textContent = fuenteProbable(ubicacion.precisionMetros);
  $('valHora').textContent = new Date(ubicacion.timestamp).toLocaleTimeString('es-MX');
  $('valZona').textContent = cercana.zona.nombre + ' (a ' + formatearDistancia(cercana.distancia) + ')';
  $('enlaceMapa').href = 'https://www.openstreetmap.org/?mlat=' + ubicacion.latitud +
    '&mlon=' + ubicacion.longitud + '#map=17/' + ubicacion.latitud + '/' + ubicacion.longitud;

  resultado.hidden = false;
  planB.hidden = true;
}

// ---------- Plan B ----------
function habilitarSelectorManualZona(mostrarInstrucciones) {
  instruccionesReactivar.hidden = !mostrarInstrucciones;
  if (mostrarInstrucciones) {
    instruccionesReactivar.textContent = 'Cómo reactivar el permiso: ' + instruccionesSegunPlataforma();
  }
  zonaElegida.hidden = true;
  planB.hidden = false;
  planB.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------- Reutilización 1: adjuntar coordenadas a un reporte ----------
// Se invoca SIEMPRE desde un clic del usuario (regla del gesto en iOS / WebKit).
function enviarReporteConUbicacion(datosFormulario) {
  ocultarTodo();
  mostrarCargando('Obteniendo coordenadas…');

  return obtenerUbicacionActual({ enableHighAccuracy: true, timeout: 7000 })
    .then((ubicacion) => {
      const paqueteCompleto = Object.assign({}, datosFormulario, {
        coordenadas: ubicacion
      });
      console.log('Paquete listo para enviar o encolar en IndexedDB:', paqueteCompleto);
      renderizarResultadoUbicacion(ubicacion);
    })
    .catch((error) => {
      console.warn('[Geo] Fallback activado:', error.message);
      mostrarMensajeError(error.message);
      // Plan B sin bloquear al usuario (denegado, sin señal o TIMEOUT)
      habilitarSelectorManualZona(error.codigo === 1);
    })
    .then(() => {
      ocultarCargando();
      return consultarEstadoPermisoGeo().then(pintarEstadoPermiso);
    });
}

function leerFormulario() {
  return {
    descripcion: $('descripcion').value.trim() || '(sin descripción)',
    fecha: new Date().toISOString()
  };
}

// ---------- Reutilización 2: lectura rápida de baja precisión ----------
function buscarSucursalesCercanas() {
  resultadoCercanas.textContent = 'Buscando…';
  return obtenerUbicacionActual({ enableHighAccuracy: false, maximumAge: 60000 })
    .then((ubicacion) => {
      console.log(`Filtrando zonas cerca de ${ubicacion.latitud}, ${ubicacion.longitud}`);
      const cercana = zonaMasCercana(ubicacion.latitud, ubicacion.longitud);
      resultadoCercanas.textContent = 'Zona más cercana: ' + cercana.zona.nombre +
        ' (a ' + formatearDistancia(cercana.distancia) + ', precisión ±' +
        ubicacion.precisionMetros + ' m).';
    })
    .catch((error) => {
      resultadoCercanas.textContent = error.message + ' Usa el selector manual de zona.';
      habilitarSelectorManualZona(error.codigo === 1);
    });
}

// ---------- Flujo de Pre-Permiso ----------
btnAdjuntar.addEventListener('click', () => {
  ocultarTodo();
  planB.hidden = true;

  consultarEstadoPermisoGeo().then((estado) => {
    pintarEstadoPermiso(estado);

    if (estado === 'granted') {
      // Ya autorizado: lectura directa, sin tarjeta.
      enviarReporteConUbicacion(leerFormulario());
    } else if (estado === 'prompt') {
      // Pre-permiso: explicar antes de lanzar el diálogo nativo.
      tarjetaPrePermiso.hidden = false;
      tarjetaPrePermiso.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      // 'denied': JavaScript ya no puede reabrir el diálogo nativo.
      mostrarMensajeError('El permiso de ubicación está bloqueado en este navegador.');
      habilitarSelectorManualZona(true);
    }
  });
});

// El clic de confirmación dispara directamente la lectura real (gesto de usuario).
btnConfirmarUbicacion.addEventListener('click', () => {
  enviarReporteConUbicacion(leerFormulario());
});

btnUsarManual.addEventListener('click', () => {
  tarjetaPrePermiso.hidden = true;
  habilitarSelectorManualZona(false);
});

btnReintentar.addEventListener('click', () => {
  btnAdjuntar.click();
});

btnGuardarZona.addEventListener('click', () => {
  const valor = selectorZona.value;
  if (!valor) {
    zonaElegida.textContent = 'Selecciona una zona de la lista.';
    zonaElegida.hidden = false;
    return;
  }
  const zona = ZONAS.find((z) => z.id === valor);
  const nombre = zona ? zona.nombre : 'Otra zona';
  const paquete = Object.assign({}, leerFormulario(), {
    coordenadas: null,
    zonaManual: nombre
  });
  console.log('Paquete con zona manual (Plan B):', paquete);
  zonaElegida.textContent = '✔ Reporte asociado a la zona: ' + nombre;
  zonaElegida.hidden = false;
});

btnCercanas.addEventListener('click', buscarSucursalesCercanas);

// ---------- Inicialización (sin pedir ubicación automáticamente) ----------
consultarEstadoPermisoGeo().then(pintarEstadoPermiso);

// Si el navegador lo soporta, reflejar cambios del permiso en vivo.
if ('permissions' in navigator) {
  navigator.permissions.query({ name: 'geolocation' })
    .then((status) => {
      status.onchange = () => pintarEstadoPermiso(status.state);
    })
    .catch(() => {});
}

$('valPlataforma').textContent = esIOS ? 'iOS / WebKit' : esAndroid ? 'Android' : 'Escritorio / Laptop';
$('valModo').textContent = esStandalone ? 'PWA instalada (standalone)' : 'Navegador';
$('valHttps').textContent = window.isSecureContext ? 'Sí' : 'No (la geolocalización no funcionará)';
$('notaPlataforma').textContent = esIOS
  ? 'iOS solo pide ubicación tras un toque directo. Safari y la PWA instalada guardan permisos por separado.'
  : esAndroid
    ? 'Android combina GPS, Wi-Fi y torres celulares. En exteriores la precisión suele ser de 3–15 m.'
    : 'Sin chip GPS: la ubicación viene de Wi-Fi o IP (30 m a varios km). Con enableHighAccuracy: true es más probable un TIMEOUT.';

// ---------- Service Worker ----------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then((reg) => console.log('[SW] Registrado con alcance:', reg.scope))
      .catch((err) => console.error('[SW] Error al registrar:', err));
  });
}
