import { ErrorUsuario } from './errores.js';

const UNA_HORA = 60 * 60 * 1000;
const MAX_ERRORES_MOSTRADOS = 5;

// Fecha y hora ISO 8601 con zona horaria obligatoria, p. ej. 2026-01-01T00:00:00+01:00
const PATRON_FECHA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?([+-]\d{2}:\d{2}|Z)$/;

/**
 * Lee el texto de un CSV de consumo con el formato de referencia:
 *   fecha_hora,consumo_kwh
 *   2026-01-01T00:00:00+01:00,0.21
 *
 * También acepta punto y coma como separador (en ese caso, admite coma decimal).
 *
 * Devuelve los registros ordenados por fecha y una lista de avisos.
 * Lanza ErrorUsuario si el archivo no se puede usar.
 */
export function leerCsvConsumo(texto) {
  if (typeof texto !== 'string' || texto.trim() === '') {
    throw new ErrorUsuario('El archivo está vacío. Elige un archivo CSV con tus datos de consumo.');
  }

  const lineas = texto
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .map((l) => l.trim());

  const cabecera = lineas[0];
  const separador = cabecera.includes(';') && !cabecera.includes(',') ? ';' : ',';
  const columnas = cabecera.split(separador).map((c) => c.trim().replace(/^"|"$/g, '').toLowerCase());
  const iFecha = columnas.indexOf('fecha_hora');
  const iKwh = columnas.indexOf('consumo_kwh');

  if (iFecha === -1 || iKwh === -1) {
    throw new ErrorUsuario(
      'No reconocemos el formato del archivo. La primera línea debe ser exactamente: fecha_hora,consumo_kwh',
    );
  }

  const registros = [];
  const errores = [];
  const vistos = new Map();

  for (let n = 1; n < lineas.length; n++) {
    const linea = lineas[n];
    if (linea === '') continue;
    const numLinea = n + 1;
    const campos = linea.split(separador).map((c) => c.trim().replace(/^"|"$/g, ''));

    const textoFecha = campos[iFecha] ?? '';
    let textoKwh = campos[iKwh] ?? '';
    if (separador === ';') textoKwh = textoKwh.replace(',', '.');

    if (!PATRON_FECHA.test(textoFecha) || Number.isNaN(Date.parse(textoFecha))) {
      errores.push(`Línea ${numLinea}: la fecha "${textoFecha}" no es válida (ejemplo correcto: 2026-01-01T00:00:00+01:00).`);
      continue;
    }
    const instante = Date.parse(textoFecha);
    if (instante % UNA_HORA !== 0) {
      errores.push(`Línea ${numLinea}: la hora "${textoFecha}" no es una hora en punto. Se espera un registro por hora.`);
      continue;
    }

    const kwh = Number(textoKwh);
    if (textoKwh === '' || !Number.isFinite(kwh) || kwh < 0) {
      errores.push(`Línea ${numLinea}: el consumo "${textoKwh}" no es un número válido (ejemplo correcto: 0.21).`);
      continue;
    }

    if (vistos.has(instante)) {
      errores.push(`Línea ${numLinea}: la hora ${textoFecha} está repetida (ya aparece en la línea ${vistos.get(instante)}).`);
      continue;
    }
    vistos.set(instante, numLinea);
    registros.push({ instante, kwh });
  }

  if (errores.length > 0) {
    const mostrados = errores.slice(0, MAX_ERRORES_MOSTRADOS);
    if (errores.length > MAX_ERRORES_MOSTRADOS) {
      mostrados.push(`…y ${errores.length - MAX_ERRORES_MOSTRADOS} errores más.`);
    }
    throw new ErrorUsuario(
      `Hay ${errores.length === 1 ? 'una línea' : `${errores.length} líneas`} del archivo que no se ${errores.length === 1 ? 'puede' : 'pueden'} leer. ${errores.length === 1 ? 'Corrígela' : 'Corrígelas'} y vuelve a intentarlo.`,
      { detalles: mostrados },
    );
  }

  if (registros.length === 0) {
    throw new ErrorUsuario('El archivo no contiene datos de consumo, solo la cabecera.');
  }

  registros.sort((a, b) => a.instante - b.instante);

  const avisos = [];
  const esperadas = (registros.at(-1).instante - registros[0].instante) / UNA_HORA + 1;
  const faltan = esperadas - registros.length;
  if (faltan > 0) {
    avisos.push(
      `Faltan ${faltan === 1 ? '1 hora' : `${faltan} horas`} de consumo dentro del periodo. Esas horas no se han contado.`,
    );
  }

  return { registros, avisos };
}
