import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { ErrorUsuario } from './errores.js';

const UNA_HORA = 60 * 60 * 1000;
const MAX_DIAS_POR_PETICION = 31;

// Indicador 1001: "Término de facturación de energía activa del PVPC 2.0TD" (€/MWh, horario).
// Es el precio de la energía que paga un consumidor PVPC: mercado + peajes + cargos, sin impuestos.
export const INDICADOR_PVPC = 1001;
export const GEO_PENINSULA = 8741;

const URL_BASE = 'https://api.esios.ree.es';

/**
 * Obtiene precios PVPC horarios de ESIOS y los guarda en una caché en disco,
 * para no volver a pedir a REE datos que ya se descargaron (lo exigen sus condiciones de uso).
 */
export class FuentePreciosEsios {
  constructor({ token, rutaCache, fetchImpl = fetch } = {}) {
    this.token = token;
    this.rutaCache = rutaCache;
    this.fetch = fetchImpl;
    this.cache = null; // Map<instanteUtcMs, €/MWh>
  }

  /**
   * Devuelve un Map<instanteUtcMs, €/kWh> con el precio de cada hora pedida que exista en ESIOS.
   * @param {number[]} horas instantes (ms) en punto
   */
  async preciosPorHora(horas) {
    await this.#cargarCache();

    const faltan = horas.filter((h) => !this.cache.has(h));
    if (faltan.length > 0) {
      if (!this.token) {
        throw new ErrorUsuario(
          'Falta configurar el token de ESIOS. Sigue los pasos de la pantalla de inicio para añadirlo.',
          { estadoHttp: 503 },
        );
      }
      const desde = Math.min(...faltan);
      const hasta = Math.max(...faltan);
      for (const [inicio, fin] of tramos(desde, hasta)) {
        const valores = await this.#pedir(inicio, fin);
        for (const [instante, precio] of valores) this.cache.set(instante, precio);
      }
      await this.#guardarCache();
    }

    const resultado = new Map();
    for (const h of horas) {
      if (this.cache.has(h)) resultado.set(h, this.cache.get(h) / 1000);
    }
    return resultado;
  }

  async #pedir(inicio, fin) {
    const params = new URLSearchParams({
      start_date: new Date(inicio).toISOString().replace('.000Z', 'Z'),
      end_date: new Date(fin + UNA_HORA - 1000).toISOString().replace('.000Z', 'Z'),
    });
    params.append('geo_ids[]', String(GEO_PENINSULA));
    const url = `${URL_BASE}/indicators/${INDICADOR_PVPC}?${params}`;

    let respuesta;
    try {
      respuesta = await this.fetch(url, {
        headers: {
          Accept: 'application/json; application/vnd.esios-api-v1+json',
          'Content-Type': 'application/json',
          'x-api-key': this.token,
        },
      });
    } catch {
      throw new ErrorUsuario(
        'No se ha podido conectar con ESIOS para obtener los precios. Comprueba tu conexión a Internet y vuelve a intentarlo.',
        { estadoHttp: 502 },
      );
    }

    if (respuesta.status === 401 || respuesta.status === 403) {
      throw new ErrorUsuario(
        'ESIOS no acepta el token configurado. Revisa que esté bien copiado en el archivo .env.',
        { estadoHttp: 502 },
      );
    }
    if (!respuesta.ok) {
      throw new ErrorUsuario(
        `ESIOS no ha podido darnos los precios en este momento (código ${respuesta.status}). Inténtalo de nuevo en unos minutos.`,
        { estadoHttp: 502 },
      );
    }

    const datos = await respuesta.json();
    const valores = datos?.indicator?.values ?? [];

    // Agrupa por hora (por si ESIOS devolviera datos con más detalle) y promedia.
    const porHora = new Map();
    for (const v of valores) {
      if (v.geo_id !== undefined && v.geo_id !== GEO_PENINSULA) continue;
      const t = Date.parse(v.datetime_utc);
      if (!Number.isFinite(t) || typeof v.value !== 'number') continue;
      const hora = t - (t % UNA_HORA);
      const acc = porHora.get(hora) ?? { suma: 0, n: 0 };
      acc.suma += v.value;
      acc.n += 1;
      porHora.set(hora, acc);
    }
    return [...porHora].map(([hora, { suma, n }]) => [hora, suma / n]);
  }

  async #cargarCache() {
    if (this.cache) return;
    this.cache = new Map();
    if (!this.rutaCache) return;
    try {
      const json = JSON.parse(await readFile(this.rutaCache, 'utf8'));
      for (const [iso, precio] of Object.entries(json.precios ?? {})) {
        this.cache.set(Date.parse(iso), precio);
      }
    } catch {
      // Sin caché previa (o ilegible): se empieza de cero.
    }
  }

  async #guardarCache() {
    if (!this.rutaCache) return;
    const precios = {};
    for (const [instante, precio] of [...this.cache].sort((a, b) => a[0] - b[0])) {
      precios[new Date(instante).toISOString()] = precio;
    }
    await mkdir(dirname(this.rutaCache), { recursive: true });
    await writeFile(
      this.rutaCache,
      JSON.stringify({ indicador: INDICADOR_PVPC, zona: 'Península', unidad: '€/MWh', precios }, null, 1),
    );
  }
}

/** Divide [desde, hasta] en tramos de como mucho MAX_DIAS_POR_PETICION días. */
function tramos(desde, hasta) {
  const resultado = [];
  const paso = MAX_DIAS_POR_PETICION * 24 * UNA_HORA;
  for (let inicio = desde; inicio <= hasta; inicio += paso) {
    resultado.push([inicio, Math.min(inicio + paso - UNA_HORA, hasta)]);
  }
  return resultado;
}
