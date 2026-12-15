import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { leerCsvConsumo } from './csv.js';
import { calcularCoste } from './calculo.js';
import { ErrorUsuario } from './errores.js';
import { descargarCsv } from './descarga.js';

const TAMANO_MAXIMO = 5 * 1024 * 1024; // 5 MB: de sobra para años de datos horarios

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

/**
 * @param {object} opciones
 * @param {string} opciones.carpetaPublica carpeta con la web
 * @param {{preciosPorHora(horas:number[]):Promise<Map<number,number>>}} opciones.fuentePrecios
 * @param {() => boolean} opciones.tokenConfigurado
 */
export function crearServidor({ carpetaPublica, fuentePrecios, tokenConfigurado, descargar = descargarCsv }) {
  const raiz = resolve(carpetaPublica);

  async function calcularDesdeTexto(texto) {
    const { registros, avisos: avisosCsv } = leerCsvConsumo(texto);
    const precios = await fuentePrecios.preciosPorHora(registros.map((r) => r.instante));
    const resultado = calcularCoste(registros, precios);
    resultado.avisos = [...avisosCsv, ...resultado.avisos];
    return resultado;
  }

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');

      if (url.pathname === '/api/estado' && req.method === 'GET') {
        return enviarJson(res, 200, { tokenConfigurado: tokenConfigurado() });
      }

      if (url.pathname === '/api/calcular') {
        if (req.method !== 'POST') return enviarJson(res, 405, { error: 'Método no permitido.' });
        const texto = await leerCuerpo(req);
        return enviarJson(res, 200, await calcularDesdeTexto(texto));
      }

      if (url.pathname === '/api/calcular-url') {
        if (req.method !== 'POST') return enviarJson(res, 405, { error: 'Método no permitido.' });
        let direccion;
        try {
          direccion = JSON.parse(await leerCuerpo(req)).url;
        } catch {
          throw new ErrorUsuario('Petición no válida.');
        }
        const { texto, nombre } = await descargar(direccion, { tamanoMaximo: TAMANO_MAXIMO });
        const resultado = await calcularDesdeTexto(texto);
        resultado.origen = nombre;
        return enviarJson(res, 200, resultado);
      }

      if (req.method !== 'GET') return enviarJson(res, 405, { error: 'Método no permitido.' });
      return await servirArchivo(res, raiz, url.pathname);
    } catch (err) {
      if (err instanceof ErrorUsuario) {
        return enviarJson(res, err.estadoHttp, { error: err.message, detalles: err.detalles });
      }
      console.error(err);
      return enviarJson(res, 500, {
        error: 'Ha ocurrido un problema inesperado. Vuelve a intentarlo; si se repite, avisa al equipo de desarrollo.',
      });
    }
  });
}

async function leerCuerpo(req) {
  const trozos = [];
  let total = 0;
  for await (const trozo of req) {
    total += trozo.length;
    if (total > TAMANO_MAXIMO) {
      throw new ErrorUsuario('El archivo es demasiado grande (máximo 5 MB).', { estadoHttp: 413 });
    }
    trozos.push(trozo);
  }
  return Buffer.concat(trozos).toString('utf8');
}

async function servirArchivo(res, raiz, ruta) {
  const relativa = ruta === '/' ? 'index.html' : decodeURIComponent(ruta).replace(/^\/+/, '');
  const completa = resolve(join(raiz, relativa));
  if (completa !== raiz && !completa.startsWith(raiz + sep)) {
    return enviarJson(res, 404, { error: 'No encontrado.' });
  }
  try {
    const contenido = await readFile(completa);
    res.writeHead(200, {
      'Content-Type': TIPOS[extname(completa)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(contenido);
  } catch {
    enviarJson(res, 404, { error: 'No encontrado.' });
  }
}

function enviarJson(res, estado, datos) {
  res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(datos));
}
