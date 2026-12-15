import { ErrorUsuario } from './errores.js';

const TIEMPO_MAXIMO_MS = 15_000;

/**
 * Convierte enlaces "de compartir" habituales en enlaces de descarga directa:
 *  - GitHub:  github.com/u/r/blob/rama/archivo.csv  -> raw.githubusercontent.com/u/r/rama/archivo.csv
 *  - Google Drive: drive.google.com/file/d/ID/...    -> drive.google.com/uc?export=download&id=ID
 *  - Dropbox: ...?dl=0                                -> ...?dl=1
 */
export function normalizarUrl(texto) {
  const limpio = String(texto ?? '').trim();
  if (limpio === '') {
    throw new ErrorUsuario('Escribe o pega la dirección (URL) del archivo CSV.');
  }

  let url;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(limpio) ? limpio : `https://${limpio}`);
  } catch {
    throw new ErrorUsuario('La dirección no es válida. Debe parecerse a: https://ejemplo.com/mi-consumo.csv');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ErrorUsuario('Solo se pueden usar direcciones que empiecen por http:// o https://');
  }

  if (url.hostname === 'github.com') {
    const m = url.pathname.match(/^\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/);
    if (m) return `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`;
  }
  if (url.hostname === 'drive.google.com') {
    const id = url.pathname.match(/\/file\/d\/([^/]+)/)?.[1] ?? url.searchParams.get('id');
    if (id) return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`;
  }
  if (url.hostname.endsWith('dropbox.com') && url.searchParams.get('dl') === '0') {
    url.searchParams.set('dl', '1');
  }
  return url.toString();
}

/**
 * Descarga el texto de un CSV desde una URL, con límite de tamaño y de tiempo.
 */
export async function descargarCsv(direccion, { fetchImpl = fetch, tamanoMaximo, tiempoMaximoMs = TIEMPO_MAXIMO_MS } = {}) {
  const url = normalizarUrl(direccion);

  let respuesta;
  try {
    respuesta = await fetchImpl(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(tiempoMaximoMs),
      headers: { Accept: 'text/csv, text/plain, */*' },
    });
  } catch (err) {
    if (err?.name === 'TimeoutError') {
      throw new ErrorUsuario('La dirección tarda demasiado en responder. Comprueba el enlace o inténtalo más tarde.', { estadoHttp: 502 });
    }
    throw new ErrorUsuario('No se ha podido abrir esa dirección. Comprueba que está bien escrita y que tienes conexión a Internet.', { estadoHttp: 502 });
  }

  if (respuesta.status === 404) {
    throw new ErrorUsuario('No hay ningún archivo en esa dirección (error 404). Revisa que el enlace esté completo.', { estadoHttp: 502 });
  }
  if (respuesta.status === 401 || respuesta.status === 403) {
    throw new ErrorUsuario('Ese archivo es privado y no se puede leer. Compártelo como "cualquier persona con el enlace" o súbelo desde tu ordenador.', { estadoHttp: 502 });
  }
  if (!respuesta.ok) {
    throw new ErrorUsuario(`La dirección ha respondido con un error (código ${respuesta.status}). Comprueba el enlace.`, { estadoHttp: 502 });
  }

  const tipo = respuesta.headers.get('content-type') ?? '';
  const texto = await leerConLimite(respuesta, tamanoMaximo);

  if (tipo.includes('text/html') || /^\s*<(!doctype|html)/i.test(texto)) {
    throw new ErrorUsuario(
      'Ese enlace lleva a una página web, no directamente al archivo CSV. Usa el enlace de descarga directa del archivo (el que, al abrirlo, muestra solo el texto del CSV).',
      { estadoHttp: 422 },
    );
  }
  return { texto, nombre: nombreDesdeUrl(url) };
}

async function leerConLimite(respuesta, tamanoMaximo) {
  if (!tamanoMaximo || !respuesta.body?.getReader) return respuesta.text();
  const lector = respuesta.body.getReader();
  const trozos = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.length;
    if (total > tamanoMaximo) {
      await lector.cancel();
      throw new ErrorUsuario('El archivo de esa dirección es demasiado grande (máximo 5 MB).', { estadoHttp: 413 });
    }
    trozos.push(value);
  }
  return Buffer.concat(trozos).toString('utf8');
}

function nombreDesdeUrl(url) {
  try {
    const ultimo = decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).at(-1) ?? '');
    return ultimo || new URL(url).hostname;
  } catch {
    return 'archivo.csv';
  }
}
