import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerCsvConsumo } from '../src/csv.js';
import { calcularCoste } from '../src/calculo.js';
import { FuentePreciosEsios } from '../src/esios.js';
import { ErrorUsuario } from '../src/errores.js';
import { crearServidor } from '../src/servidor.js';

const H = 3600_000;
const t = (iso) => Date.parse(iso);

// ---------- CSV ----------

test('lee el formato de referencia', () => {
  const { registros, avisos } = leerCsvConsumo(
    'fecha_hora,consumo_kwh\n2026-01-01T01:00:00+01:00,0.16\n2026-01-01T00:00:00+01:00,0.21\n',
  );
  assert.deepEqual(registros, [
    { instante: t('2025-12-31T23:00:00Z'), kwh: 0.21 },
    { instante: t('2026-01-01T00:00:00Z'), kwh: 0.16 },
  ]);
  assert.deepEqual(avisos, []);
});

test('acepta BOM, CRLF y punto y coma con coma decimal', () => {
  const { registros } = leerCsvConsumo('﻿fecha_hora;consumo_kwh\r\n2026-01-01T00:00:00+01:00;0,5\r\n');
  assert.equal(registros[0].kwh, 0.5);
});

test('avisa de horas que faltan', () => {
  const { avisos } = leerCsvConsumo(
    'fecha_hora,consumo_kwh\n2026-01-01T00:00:00+01:00,1\n2026-01-01T03:00:00+01:00,1\n',
  );
  assert.match(avisos[0], /Faltan 2 horas/);
});

test('rechaza archivos vacíos, cabecera incorrecta y datos inválidos', () => {
  assert.throws(() => leerCsvConsumo(''), ErrorUsuario);
  assert.throws(() => leerCsvConsumo('fecha,kwh\n2026-01-01T00:00:00+01:00,1'), /fecha_hora,consumo_kwh/);
  assert.throws(() => leerCsvConsumo('fecha_hora,consumo_kwh\n'), /solo la cabecera/);
  assert.throws(
    () => leerCsvConsumo('fecha_hora,consumo_kwh\n2026-01-01 00:00,1\n2026-01-01T01:00:00+01:00,abc'),
    (e) => e instanceof ErrorUsuario && e.detalles.length === 2,
  );
  assert.throws(
    () => leerCsvConsumo('fecha_hora,consumo_kwh\n2026-01-01T00:00:00+01:00,1\n2026-01-01T00:00:00+01:00,2'),
    (e) => /repetida/.test(e.detalles[0]),
  );
  assert.throws(() => leerCsvConsumo('fecha_hora,consumo_kwh\n2026-01-01T00:30:00+01:00,1'), ErrorUsuario);
});

test('lee el CSV de ejemplo de enero 2026 completo', async () => {
  const texto = await readFile(new URL('../consumo-ejemplo-enero-2026.csv', import.meta.url), 'utf8');
  const { registros, avisos } = leerCsvConsumo(texto);
  assert.equal(registros.length, 744);
  assert.deepEqual(avisos, []);
});

// ---------- Cálculo ----------

test('calcula coste = kWh × precio y lo agrupa por día en hora de España', () => {
  const registros = [
    { instante: t('2026-01-01T22:00:00Z'), kwh: 1 }, // 23:00 del día 1 en España
    { instante: t('2026-01-01T23:00:00Z'), kwh: 2 }, // 00:00 del día 2 en España
  ];
  const precios = new Map([
    [registros[0].instante, 0.1],
    [registros[1].instante, 0.25],
  ]);
  const r = calcularCoste(registros, precios);
  assert.equal(r.consumoTotal, 3);
  assert.ok(Math.abs(r.costeTotal - 0.6) < 1e-12);
  assert.deepEqual(r.dias.map((d) => d.fecha), ['2026-01-01', '2026-01-02']);
  assert.equal(r.horaMasCara.precio, 0.25);
  assert.equal(r.horaMasBarata.precio, 0.1);
  assert.ok(Math.abs(r.precioMedio - 0.2) < 1e-12);
  assert.equal(r.periodo.fin, registros[1].instante + H);
});

test('avisa de horas sin precio y falla si no hay ninguno', () => {
  const registros = [
    { instante: 0, kwh: 1 },
    { instante: H, kwh: 1 },
  ];
  const r = calcularCoste(registros, new Map([[0, 0.2]]));
  assert.equal(r.horasSinPrecio, 1);
  assert.equal(r.costeTotal, 0.2);
  assert.match(r.avisos[0], /1 hora/);
  assert.throws(() => calcularCoste(registros, new Map()), ErrorUsuario);
});

// ---------- ESIOS ----------

function fetchFalso(peticiones, estado = 200) {
  return async (url) => {
    peticiones.push(url);
    const u = new URL(url);
    const desde = Date.parse(u.searchParams.get('start_date'));
    const hasta = Date.parse(u.searchParams.get('end_date'));
    const values = [];
    for (let h = desde; h <= hasta; h += H) {
      values.push({ value: 100, datetime_utc: new Date(h).toISOString(), geo_id: 8741 });
      values.push({ value: 999, datetime_utc: new Date(h).toISOString(), geo_id: 8742 });
    }
    return { ok: estado === 200, status: estado, json: async () => ({ indicator: { values } }) };
  };
}

test('ESIOS: convierte €/MWh a €/kWh, filtra Península y guarda caché en disco', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'pvpc-'));
  const rutaCache = join(carpeta, 'cache.json');
  const horas = [t('2026-01-01T00:00:00Z'), t('2026-01-01T01:00:00Z')];

  const peticiones = [];
  const fuente = new FuentePreciosEsios({ token: 'x', rutaCache, fetchImpl: fetchFalso(peticiones) });
  const precios = await fuente.preciosPorHora(horas);
  assert.equal(precios.get(horas[0]), 0.1);
  assert.equal(peticiones.length, 1);

  // Una segunda instancia (como tras reiniciar la app) no vuelve a pedir nada a ESIOS.
  const peticiones2 = [];
  const fuente2 = new FuentePreciosEsios({ token: 'x', rutaCache, fetchImpl: fetchFalso(peticiones2) });
  assert.equal((await fuente2.preciosPorHora(horas)).get(horas[1]), 0.1);
  assert.equal(peticiones2.length, 0);
});

test('ESIOS: parte periodos largos en peticiones de 31 días como máximo', async () => {
  const peticiones = [];
  const fuente = new FuentePreciosEsios({ token: 'x', fetchImpl: fetchFalso(peticiones) });
  const inicio = t('2026-01-01T00:00:00Z');
  const horas = Array.from({ length: 70 * 24 }, (_, i) => inicio + i * H);
  const precios = await fuente.preciosPorHora(horas);
  assert.equal(precios.size, horas.length);
  assert.equal(peticiones.length, 3);
});

test('ESIOS: mensajes claros con token inválido o sin token', async () => {
  const conTokenMalo = new FuentePreciosEsios({ token: 'x', fetchImpl: fetchFalso([], 401) });
  await assert.rejects(conTokenMalo.preciosPorHora([0]), /token/);
  const sinToken = new FuentePreciosEsios({});
  await assert.rejects(sinToken.preciosPorHora([0]), /Falta configurar el token/);
});

// ---------- Servidor ----------

test('servidor: calcula a partir de un CSV y sirve la web', async () => {
  const servidor = crearServidor({
    carpetaPublica: fileURLToPath(new URL('../public', import.meta.url)),
    fuentePrecios: { preciosPorHora: async (horas) => new Map(horas.map((h) => [h, 0.1])) },
    tokenConfigurado: () => true,
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  try {
    const r = await fetch(`${base}/api/calcular`, {
      method: 'POST',
      body: 'fecha_hora,consumo_kwh\n2026-01-01T00:00:00+01:00,2\n',
    });
    assert.equal(r.status, 200);
    assert.ok(Math.abs((await r.json()).costeTotal - 0.2) < 1e-12);

    const mal = await fetch(`${base}/api/calcular`, { method: 'POST', body: 'hola' });
    assert.equal(mal.status, 400);
    assert.match((await mal.json()).error, /formato/);

    assert.equal((await fetch(`${base}/`)).status, 200);
    assert.equal((await fetch(`${base}/..%2F.env`)).status, 404);
  } finally {
    servidor.close();
  }
});

// ---------- Análisis por hora del día ----------

test('agrupa por hora del día en hora de España y encuentra las franjas barata y cara', () => {
  const inicio = t('2025-12-31T23:00:00Z'); // 00:00 del 1 de enero en España
  const registros = Array.from({ length: 24 }, (_, i) => ({ instante: inicio + i * H, kwh: 1 }));
  // Precio = 0.10 salvo 13-16 h (0.02) y 19-22 h (0.30)
  const precios = new Map(registros.map((r, i) => [r.instante, i >= 13 && i < 16 ? 0.02 : i >= 19 && i < 22 ? 0.3 : 0.1]));
  const r = calcularCoste(registros, precios);
  assert.equal(r.horasDia.length, 24);
  assert.equal(r.horasDia[0].consumo, 1);
  assert.equal(r.franjaBarata.desde, 13);
  assert.equal(r.franjaBarata.hasta, 16);
  assert.equal(r.franjaCara.desde, 19);
  assert.ok(Math.abs(r.franjaCara.porcentajeConsumo - 12.5) < 1e-9);
});

// ---------- Descarga por URL ----------

import { normalizarUrl, descargarCsv } from '../src/descarga.js';

test('URL: convierte enlaces de GitHub, Drive y Dropbox en descarga directa', () => {
  assert.equal(
    normalizarUrl('https://github.com/u/r/blob/main/datos/c.csv'),
    'https://raw.githubusercontent.com/u/r/main/datos/c.csv',
  );
  assert.equal(
    normalizarUrl('https://drive.google.com/file/d/ABC123/view?usp=sharing'),
    'https://drive.google.com/uc?export=download&id=ABC123',
  );
  assert.match(normalizarUrl('https://www.dropbox.com/s/x/c.csv?dl=0'), /dl=1/);
  assert.equal(normalizarUrl('ejemplo.com/c.csv'), 'https://ejemplo.com/c.csv');
  assert.throws(() => normalizarUrl(''), ErrorUsuario);
  assert.throws(() => normalizarUrl('ftp://x.com/a.csv'), /http/);
});

const respuestaFalsa = (status, cuerpo, tipo = 'text/csv') => async () => new Response(cuerpo, { status, headers: { 'content-type': tipo } });

test('URL: descarga el CSV y da errores claros', async () => {
  const ok = await descargarCsv('https://x.com/datos/mi-consumo.csv', { fetchImpl: respuestaFalsa(200, 'fecha_hora,consumo_kwh\n') });
  assert.equal(ok.nombre, 'mi-consumo.csv');
  assert.match(ok.texto, /fecha_hora/);

  await assert.rejects(descargarCsv('https://x.com/a.csv', { fetchImpl: respuestaFalsa(404, '') }), /404/);
  await assert.rejects(descargarCsv('https://x.com/a.csv', { fetchImpl: respuestaFalsa(403, '') }), /privado/);
  await assert.rejects(
    descargarCsv('https://x.com/a', { fetchImpl: respuestaFalsa(200, '<!DOCTYPE html><html></html>', 'text/html') }),
    /página web/,
  );
  await assert.rejects(
    descargarCsv('https://x.com/a.csv', { fetchImpl: respuestaFalsa(200, 'x'.repeat(100)), tamanoMaximo: 10 }),
    /demasiado grande/,
  );
  await assert.rejects(
    descargarCsv('https://x.com/a.csv', { fetchImpl: async () => { throw new TypeError('fetch failed'); } }),
    /No se ha podido abrir/,
  );
});

test('servidor: calcula a partir de una URL', async () => {
  const servidor = crearServidor({
    carpetaPublica: fileURLToPath(new URL('../public', import.meta.url)),
    fuentePrecios: { preciosPorHora: async (horas) => new Map(horas.map((h) => [h, 0.1])) },
    tokenConfigurado: () => true,
    descargar: async (url) => ({ texto: 'fecha_hora,consumo_kwh\n2026-01-01T00:00:00+01:00,3\n', nombre: 'c.csv', url }),
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  try {
    const r = await fetch(`${base}/api/calcular-url`, { method: 'POST', body: JSON.stringify({ url: 'https://x.com/c.csv' }) });
    const datos = await r.json();
    assert.equal(r.status, 200);
    assert.equal(datos.origen, 'c.csv');
    assert.ok(Math.abs(datos.costeTotal - 0.3) < 1e-12);
  } finally {
    servidor.close();
  }
});
