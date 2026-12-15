import { ErrorUsuario } from './errores.js';

const UNA_HORA = 60 * 60 * 1000;

const formatoDia = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Madrid',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Día (YYYY-MM-DD) en hora de España de un instante. */
export function diaEspana(instante) {
  return formatoDia.format(new Date(instante));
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

  for (const { instante, kwh } of registros) {
    consumoTotal += kwh;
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

  return {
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
