import { ErrorUsuario } from './errores.js';

const UNA_HORA = 60 * 60 * 1000;

const formatoDia = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Madrid',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const formatoHora = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Madrid',
  hour: '2-digit',
  hourCycle: 'h23',
});

/** Día (YYYY-MM-DD) en hora de España de un instante. */
export function diaEspana(instante) {
  return formatoDia.format(new Date(instante));
}

/** Hora del día (0-23) en hora de España de un instante. */
export function horaEspana(instante) {
  return Number(formatoHora.format(new Date(instante)));
}

const HORAS_FRANJA = 3;

/**
 * Busca la franja de HORAS_FRANJA horas seguidas (dentro del día) con el precio medio
 * más bajo y la de precio más alto, y qué parte del consumo cayó en cada una.
 */
function buscarFranjas(horasDia, consumoTotal) {
  const validas = horasDia.every((h) => h.precioMedio !== null);
  if (!validas) return { franjaBarata: null, franjaCara: null };

  let barata = null;
  let cara = null;
  for (let desde = 0; desde <= 24 - HORAS_FRANJA; desde++) {
    const tramo = horasDia.slice(desde, desde + HORAS_FRANJA);
    const precio = tramo.reduce((s, h) => s + h.precioMedio, 0) / HORAS_FRANJA;
    const consumo = tramo.reduce((s, h) => s + h.consumo, 0);
    const franja = {
      desde,
      hasta: desde + HORAS_FRANJA,
      precioMedio: precio,
      consumo,
      porcentajeConsumo: consumoTotal > 0 ? (consumo / consumoTotal) * 100 : 0,
    };
    if (!barata || precio < barata.precioMedio) barata = franja;
    if (!cara || precio > cara.precioMedio) cara = franja;
  }
  return { franjaBarata: barata, franjaCara: cara };
}

/**
 * Cruza cada registro de consumo con el precio de su hora y calcula el coste.
 * @param {{instante:number,kwh:number}[]} registros ordenados por fecha
 * @param {Map<number, number>} precios instante -> €/kWh
 */
export function calcularCoste(registros, precios) {
  const avisos = [];
  const dias = new Map();
  let consumoTotal = 0;
  let consumoConPrecio = 0;
  let costeTotal = 0;
  let sinPrecio = 0;
  let horaMasCara = null;
  let horaMasBarata = null;
  const horas = Array.from({ length: 24 }, (_, hora) => ({ hora, consumo: 0, sumaPrecio: 0, nPrecios: 0 }));

  for (const { instante, kwh } of registros) {
    consumoTotal += kwh;
    const h = horas[horaEspana(instante)];
    h.consumo += kwh;
    const dia = diaEspana(instante);
    const d = dias.get(dia) ?? { fecha: dia, consumo: 0, coste: 0, horas: 0, horasSinPrecio: 0 };
    d.consumo += kwh;
    d.horas += 1;

    const precio = precios.get(instante);
    if (precio === undefined) {
      sinPrecio += 1;
      d.horasSinPrecio += 1;
    } else {
      const coste = kwh * precio;
      costeTotal += coste;
      consumoConPrecio += kwh;
      d.coste += coste;
      h.sumaPrecio += precio;
      h.nPrecios += 1;
      if (!horaMasCara || precio > horaMasCara.precio) horaMasCara = { instante, precio };
      if (!horaMasBarata || precio < horaMasBarata.precio) horaMasBarata = { instante, precio };
    }
    dias.set(dia, d);
  }

  if (sinPrecio === registros.length) {
    throw new ErrorUsuario(
      'ESIOS todavía no tiene precios PVPC publicados para las fechas de tu archivo, así que no podemos calcular el coste.',
      { estadoHttp: 422 },
    );
  }
  if (sinPrecio > 0) {
    avisos.push(
      `No hay precio PVPC publicado para ${sinPrecio === 1 ? '1 hora' : `${sinPrecio} horas`} de tu archivo. Su consumo se muestra, pero no se ha incluido en el coste.`,
    );
  }

  const horasDia = horas.map(({ hora, consumo, sumaPrecio, nPrecios }) => ({
    hora,
    consumo,
    precioMedio: nPrecios > 0 ? sumaPrecio / nPrecios : null,
  }));

  return {
    horasDia,
    ...buscarFranjas(horasDia, consumoTotal),
    periodo: {
      inicio: registros[0].instante,
      fin: registros.at(-1).instante + UNA_HORA,
      diaInicio: diaEspana(registros[0].instante),
      diaFin: diaEspana(registros.at(-1).instante),
    },
    numRegistros: registros.length,
    horasSinPrecio: sinPrecio,
    consumoTotal,
    costeTotal,
    precioMedio: consumoConPrecio > 0 ? costeTotal / consumoConPrecio : 0,
    horaMasCara,
    horaMasBarata,
    dias: [...dias.values()],
    avisos,
  };
}
