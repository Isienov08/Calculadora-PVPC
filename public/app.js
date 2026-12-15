// =========================================================
//  Formatos en español
// =========================================================
const ZONA = 'Europe/Madrid';
const nf = (min, max = min) => new Intl.NumberFormat('es-ES', { minimumFractionDigits: min, maximumFractionDigits: max });
const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const eurosKwh = (v) => `${nf(4).format(v)} €/kWh`;
const kwh = (v) => `${nf(2).format(v)} kWh`;
const pct = (v) => `${nf(0, 1).format(v)} %`;
const hh = (h) => `${String(h % 24).padStart(2, '0')}:00`;
const fechaLarga = (dia) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${dia}T00:00:00Z`));
const fechaCorta = (dia) => new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${dia}T00:00:00Z`));
const momento = (instante) => {
  const fmtDia = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', timeZone: ZONA });
  const fmtHora = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: ZONA });
  return `${fmtDia.format(instante)}, de ${fmtHora.format(instante)} a ${fmtHora.format(instante + 3600_000)}`;
};

const $ = (id) => document.getElementById(id);
const URL_EJEMPLO = 'https://github.com/Isienov08/Calculadora-PVPC/blob/main/consumo-ejemplo-enero-2026.csv';

// =========================================================
//  Pantalla 1: cargar datos
// =========================================================
const cajaError = $('error');

fetch('/api/estado')
  .then((r) => r.json())
  .then(({ tokenConfigurado }) => { $('aviso-token').hidden = tokenConfigurado; })
  .catch(() => {});

// ---- Pestañas (con soporte de teclado) ----
const pestanas = [...document.querySelectorAll('.pestana')];
function activarPestana(pestana, enfocar = false) {
  for (const p of pestanas) {
    const activa = p === pestana;
    p.setAttribute('aria-selected', String(activa));
    p.tabIndex = activa ? 0 : -1;
    $(p.getAttribute('aria-controls')).hidden = !activa;
  }
  ocultarError();
  if (enfocar) pestana.focus();
}
pestanas.forEach((p, i) => {
  p.addEventListener('click', () => activarPestana(p));
  p.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const siguiente = pestanas[(i + (e.key === 'ArrowRight' ? 1 : -1) + pestanas.length) % pestanas.length];
    activarPestana(siguiente, true);
  });
});

// ---- Subir archivo ----
const entrada = $('archivo');
const zona = $('zona-archivo');
const botonArchivo = $('boton-archivo');
let archivoElegido = null;

function elegirArchivo(archivo) {
  ocultarError();
  if (!archivo) return;
  if (!/\.csv$/i.test(archivo.name) && archivo.type !== 'text/csv') {
    mostrarError('El archivo elegido no es un CSV. Elige un archivo terminado en .csv');
    return;
  }
  archivoElegido = archivo;
  zona.classList.add('elegido');
  $('nombre-archivo').textContent = archivo.name;
  $('detalle-archivo').innerHTML = `${nf(0, 1).format(archivo.size / 1024)} KB · <u>cambiar archivo</u>`;
  botonArchivo.disabled = false;
}

entrada.addEventListener('change', () => elegirArchivo(entrada.files[0]));
['dragenter', 'dragover'].forEach((ev) => zona.addEventListener(ev, (e) => {
  e.preventDefault();
  zona.classList.add('arrastrando');
}));
['dragleave', 'drop'].forEach((ev) => zona.addEventListener(ev, (e) => {
  e.preventDefault();
  zona.classList.remove('arrastrando');
}));
zona.addEventListener('drop', (e) => elegirArchivo(e.dataTransfer.files[0]));

$('panel-archivo').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!archivoElegido) return;
  calcular(botonArchivo, async () => {
    const texto = await archivoElegido.text();
    return fetch('/api/calcular', { method: 'POST', body: texto, headers: { 'Content-Type': 'text/csv' } });
  }, archivoElegido.name);
});

// ---- Desde una URL ----
const campoUrl = $('url');
const botonUrl = $('boton-url');
campoUrl.addEventListener('input', () => {
  botonUrl.disabled = campoUrl.value.trim() === '';
  ocultarError();
});
$('usar-ejemplo').addEventListener('click', () => {
  campoUrl.value = URL_EJEMPLO;
  botonUrl.disabled = false;
  campoUrl.focus();
});
$('panel-url').addEventListener('submit', (e) => {
  e.preventDefault();
  const url = campoUrl.value.trim();
  if (!url) return;
  calcular(botonUrl, () => fetch('/api/calcular-url', {
    method: 'POST',
    body: JSON.stringify({ url }),
    headers: { 'Content-Type': 'application/json' },
  }));
});

// ---- Cálculo común ----
async function calcular(boton, peticion, origen) {
  ocultarError();
  const texto = boton.querySelector('.boton__texto');
  const original = texto.textContent;
  boton.disabled = true;
  boton.classList.add('cargando');
  texto.textContent = 'Consultando precios…';
  try {
    const respuesta = await peticion();
    const datos = await respuesta.json();
    if (!respuesta.ok) {
      mostrarError(datos.error, datos.detalles);
      return;
    }
    mostrarResultados(datos, origen ?? datos.origen);
  } catch {
    mostrarError('No se ha podido contactar con la aplicación. Comprueba que sigue abierta (la ventana negra) y vuelve a intentarlo.');
  } finally {
    boton.disabled = false;
    boton.classList.remove('cargando');
    texto.textContent = original;
  }
}

function mostrarError(mensaje, detalles = []) {
  cajaError.replaceChildren();
  const p = document.createElement('p');
  p.textContent = mensaje;
  cajaError.append(p);
  if (detalles?.length) {
    const ul = document.createElement('ul');
    for (const d of detalles) ul.append(Object.assign(document.createElement('li'), { textContent: d }));
    cajaError.append(ul);
  }
  cajaError.hidden = false;
}
function ocultarError() { cajaError.hidden = true; }

// =========================================================
//  Pantalla 2: resultados
// =========================================================
function cambiarPantalla(resultados) {
  $('pantalla-subida').hidden = resultados;
  $('pantalla-resultados').hidden = !resultados;
  window.scrollTo({ top: 0 });
}
$('boton-volver').addEventListener('click', () => cambiarPantalla(false));

function mostrarResultados(r, origen) {
  const { diaInicio, diaFin } = r.periodo;
  const periodo = diaInicio === diaFin
    ? `El ${fechaLarga(diaInicio)}`
    : `Entre el ${fechaLarga(diaInicio)} y el ${fechaLarga(diaFin)}`;

  $('res-origen').textContent = origen ? `📄 ${origen}` : '';
  $('res-coste').textContent = euros.format(r.costeTotal);
  $('res-frase').textContent = `${periodo} has consumido ${kwh(r.consumoTotal)}. El coste de la energía (PVPC) en ese periodo es de ${euros.format(r.costeTotal)}.`;
  const dias = r.dias.length;
  $('res-periodo').textContent = `📅 ${dias} ${dias === 1 ? 'día' : 'días'}`;
  $('res-registros').textContent = `⏱️ ${r.numRegistros.toLocaleString('es-ES')} horas analizadas`;

  $('res-consumo').textContent = kwh(r.consumoTotal);
  $('res-precio-medio').textContent = eurosKwh(r.precioMedio);
  $('res-cara').textContent = eurosKwh(r.horaMasCara.precio);
  $('res-cara-cuando').textContent = momento(r.horaMasCara.instante);
  $('res-barata').textContent = eurosKwh(r.horaMasBarata.precio);
  $('res-barata-cuando').textContent = momento(r.horaMasBarata.instante);

  const avisos = $('res-avisos');
  avisos.replaceChildren(...r.avisos.map((texto) => Object.assign(document.createElement('div'), { className: 'aviso', textContent: texto })));
  avisos.hidden = r.avisos.length === 0;

  pintarTabla(r);
  pintarConsejos(r);
  cambiarPantalla(true);
  // Los gráficos se dibujan con la pantalla ya visible
  dibujarGraficoHoras(r.horasDia);
  dibujarGraficoDias(r.dias);
}

function pintarTabla(r) {
  const maxConsumo = Math.max(...r.dias.map((d) => d.consumo), 0.001);
  $('res-tabla').replaceChildren(...r.dias.map((d) => {
    const tr = document.createElement('tr');
    const precioDia = d.consumo > 0 && d.horasSinPrecio === 0 ? eurosKwh(d.coste / d.consumo) : '—';
    const celdas = [
      [fechaCorta(d.fecha), ''],
      [kwh(d.consumo), 'num', d.consumo / maxConsumo],
      [euros.format(d.coste), 'num'],
      [precioDia, 'num'],
    ];
    for (const [texto, clase, proporcion] of celdas) {
      const td = document.createElement('td');
      td.className = clase;
      if (proporcion !== undefined) {
        const barra = document.createElement('span');
        barra.className = 'celda-barra';
        barra.style.width = `${Math.round(proporcion * 60)}px`;
        td.append(barra);
      }
      td.append(texto);
      tr.append(td);
    }
    return tr;
  }));
  $('res-tot-consumo').textContent = kwh(r.consumoTotal);
  $('res-tot-coste').textContent = euros.format(r.costeTotal);
  $('res-tot-precio').textContent = eurosKwh(r.precioMedio);
}

// ---- Consejos de sostenibilidad a partir de los datos ----
function pintarConsejos(r) {
  const contenedor = $('consejos');
  const { franjaBarata: b, franjaCara: c } = r;
  if (!b || !c) {
    contenedor.closest('section').hidden = true;
    return;
  }
  contenedor.closest('section').hidden = false;

  const esMediodia = b.desde >= 10 && b.hasta <= 18;
  const motivo = esMediodia
    ? 'Suele coincidir con mucha producción solar: energía más barata y más limpia.'
    : 'Es cuando menos electricidad se demanda y más peso tienen las renovables en el sistema.';
  const masCara = b.precioMedio > 0 ? ((c.precioMedio - b.precioMedio) / b.precioMedio) * 100 : 0;
  const ahorro = c.consumo * (c.precioMedio - b.precioMedio);

  const tarjetas = [
    {
      tono: 'verde', imagen: 'img/consejo-sol.svg',
      etiqueta: 'Tu franja más barata',
      titulo: `De ${hh(b.desde)} a ${hh(b.hasta)}`,
      texto: `Precio medio de ${eurosKwh(b.precioMedio)}. Es el mejor momento para la lavadora, el lavavajillas o cargar el coche. ${motivo} Aquí consumiste el ${pct(b.porcentajeConsumo)} de tu energía.`,
    },
    {
      tono: 'naranja', imagen: 'img/consejo-pico.svg',
      etiqueta: 'Tu franja más cara',
      titulo: `De ${hh(c.desde)} a ${hh(c.hasta)}`,
      texto: `Precio medio de ${eurosKwh(c.precioMedio)}, un ${pct(masCara)} más que en tu franja barata. Concentraste aquí el ${pct(c.porcentajeConsumo)} de tu consumo: evita en estas horas los aparatos que más gastan (horno, secadora, calefactores).`,
    },
    {
      tono: 'azul', imagen: 'img/consejo-hucha.svg',
      etiqueta: 'Ahorro posible',
      titulo: ahorro >= 0.01 ? `Hasta ${euros.format(ahorro)}` : 'Ya lo haces muy bien',
      texto: ahorro >= 0.01
        ? `Si hubieras movido a la franja barata los ${kwh(c.consumo)} que gastaste en la franja cara, habrías ahorrado unos ${euros.format(ahorro)} en este periodo (estimación aproximada). Consumir en las horas baratas también ayuda a aprovechar mejor la energía renovable.`
        : 'Apenas consumes en las horas más caras. ¡Sigue así! Consumir en las horas baratas ayuda a aprovechar mejor la energía renovable.',
    },
  ];

  contenedor.replaceChildren(...tarjetas.map((t) => {
    const art = document.createElement('article');
    art.className = `tarjeta consejo consejo--${t.tono}`;
    art.innerHTML = `<img src="${t.imagen}" alt=""><div class="consejo__cuerpo"><span class="consejo__etiqueta"></span><h3></h3><p></p></div>`;
    art.querySelector('.consejo__etiqueta').textContent = t.etiqueta;
    art.querySelector('h3').textContent = t.titulo;
    art.querySelector('p').textContent = t.texto;
    return art;
  }));
}

// =========================================================
//  Gráficos (SVG hecho a mano, sin librerías)
// =========================================================
const NS = 'http://www.w3.org/2000/svg';

function lienzo(contenedor, ancho, alto, etiqueta) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${ancho} ${alto}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', etiqueta);
  const tooltip = document.createElement('div');
  tooltip.className = 'grafico__tooltip';
  tooltip.hidden = true;
  contenedor.replaceChildren(svg, tooltip);

  const crear = (tag, attrs = {}, texto, padre = svg) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (texto !== undefined) el.textContent = texto;
    padre.append(el);
    return el;
  };
  const mostrarTooltip = (el, x, y, titulo, detalle) => {
    el.addEventListener('mouseenter', () => {
      const escala = contenedor.getBoundingClientRect().width / ancho;
      tooltip.innerHTML = '<strong></strong><span></span>';
      tooltip.querySelector('strong').textContent = titulo;
      tooltip.querySelector('span').textContent = detalle;
      tooltip.style.left = `${x * escala}px`;
      tooltip.style.top = `${y * escala}px`;
      tooltip.hidden = false;
    });
    el.addEventListener('mouseleave', () => { tooltip.hidden = true; });
  };
  return { svg, crear, mostrarTooltip };
}

function escalaBonita(max, divisiones = 4) {
  const bruto = max / divisiones;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const n = bruto / potencia;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * potencia;
}

// Escala de color barata (verde) → cara (rojo)
const PARADAS = [[16, 185, 129], [163, 230, 53], [251, 191, 36], [249, 115, 22], [220, 38, 38]];
function colorPrecio(t) {
  const x = Math.min(1, Math.max(0, t)) * (PARADAS.length - 1);
  const i = Math.min(PARADAS.length - 2, Math.floor(x));
  const f = x - i;
  const [r, g, b] = PARADAS[i].map((v, k) => Math.round(v + (PARADAS[i + 1][k] - v) * f));
  return `rgb(${r} ${g} ${b})`;
}

function dibujarGraficoHoras(horas) {
  const ancho = 900, alto = 300;
  const m = { arriba: 16, derecha: 56, abajo: 34, izquierda: 64 };
  const util = { x: ancho - m.izquierda - m.derecha, y: alto - m.arriba - m.abajo };
  const { crear, mostrarTooltip } = lienzo($('grafico-horas'), ancho, alto,
    'Gráfico del precio medio de la electricidad en cada hora del día y del consumo en cada hora');

  const precios = horas.map((h) => h.precioMedio ?? 0);
  const minP = Math.min(...precios), maxP = Math.max(...precios);
  const pasoP = escalaBonita(maxP);
  const topeP = Math.ceil(maxP / pasoP) * pasoP || 1;
  const maxC = Math.max(...horas.map((h) => h.consumo), 0.001);
  const pasoC = escalaBonita(maxC);
  const topeC = Math.ceil(maxC / pasoC) * pasoC;
  const yP = (v) => m.arriba + util.y - (v / topeP) * util.y;
  const yC = (v) => m.arriba + util.y - (v / topeC) * util.y;
  const banda = util.x / 24;
  const cx = (h) => m.izquierda + banda * h + banda / 2;

  for (let v = 0; v <= topeP + 1e-9; v += pasoP) {
    crear('line', { class: 'rejilla', x1: m.izquierda, x2: ancho - m.derecha, y1: yP(v), y2: yP(v) });
    crear('text', { class: 'eje', x: m.izquierda - 10, y: yP(v) + 4, 'text-anchor': 'end' }, `${nf(2).format(v)} €`);
  }
  for (let v = 0; v <= topeC + 1e-9; v += pasoC) {
    crear('text', { class: 'eje', x: ancho - m.derecha + 10, y: yC(v) + 4 }, `${nf(0, 1).format(v)} kWh`);
  }

  horas.forEach((h) => {
    const t = maxP > minP ? (precios[h.hora] - minP) / (maxP - minP) : 0;
    const anchoB = banda * 0.7;
    const barra = crear('rect', {
      class: 'barra', x: cx(h.hora) - anchoB / 2, y: yP(precios[h.hora]),
      width: anchoB, height: Math.max(0, yP(0) - yP(precios[h.hora])), rx: 5, fill: colorPrecio(t),
    });
    mostrarTooltip(barra, cx(h.hora), yP(precios[h.hora]),
      `De ${hh(h.hora)} a ${hh(h.hora + 1)}`,
      h.precioMedio === null ? 'Sin precio' : `${eurosKwh(h.precioMedio)} · consumiste ${kwh(h.consumo)}`);
    if (h.hora % 2 === 0) crear('text', { class: 'eje', x: cx(h.hora), y: alto - 10, 'text-anchor': 'middle' }, `${h.hora}h`);
  });

  const puntos = horas.map((h) => `${cx(h.hora)},${yC(h.consumo)}`).join(' ');
  crear('polyline', { class: 'linea-consumo', points: puntos });
  horas.forEach((h) => crear('circle', { class: 'punto-consumo', cx: cx(h.hora), cy: yC(h.consumo), r: 3.2 }));
}

function dibujarGraficoDias(dias) {
  const ancho = 900, alto = 280;
  const m = { arriba: 14, derecha: 10, abajo: 32, izquierda: 60 };
  const util = { x: ancho - m.izquierda - m.derecha, y: alto - m.arriba - m.abajo };
  const { svg, crear, mostrarTooltip } = lienzo($('grafico'), ancho, alto, 'Gráfico de barras con el coste de la energía de cada día');

  const defs = crear('defs');
  const grad = crear('linearGradient', { id: 'gradBarra', x1: 0, y1: 0, x2: 0, y2: 1 }, undefined, defs);
  crear('stop', { offset: 0, 'stop-color': '#10b981' }, undefined, grad);
  crear('stop', { offset: 1, 'stop-color': '#065f46' }, undefined, grad);

  const max = Math.max(...dias.map((d) => d.coste), 0.01);
  const paso = escalaBonita(max);
  const tope = Math.ceil(max / paso) * paso;
  const y = (v) => m.arriba + util.y - (v / tope) * util.y;
  const banda = util.x / dias.length;
  const anchoBarra = Math.max(2, Math.min(34, banda * 0.7));
  const media = dias.reduce((s, d) => s + d.coste, 0) / dias.length;

  for (let v = 0; v <= tope + 1e-9; v += paso) {
    crear('line', { class: 'rejilla', x1: m.izquierda, x2: ancho - m.derecha, y1: y(v), y2: y(v) });
    crear('text', { class: 'eje', x: m.izquierda - 10, y: y(v) + 4, 'text-anchor': 'end' }, euros.format(v));
  }

  const cadaCuantas = Math.ceil(dias.length / 16);
  dias.forEach((d, i) => {
    const cx = m.izquierda + banda * i + banda / 2;
    const barra = crear('rect', {
      class: 'barra', x: cx - anchoBarra / 2, y: y(d.coste),
      width: anchoBarra, height: Math.max(0, y(0) - y(d.coste)), rx: Math.min(6, anchoBarra / 3), fill: 'url(#gradBarra)',
    });
    mostrarTooltip(barra, cx, y(d.coste), fechaCorta(d.fecha), `${euros.format(d.coste)} · ${kwh(d.consumo)}`);
    if (i % cadaCuantas === 0) {
      const [, mes, dia] = d.fecha.split('-');
      crear('text', { class: 'eje', x: cx, y: alto - 10, 'text-anchor': 'middle' }, `${Number(dia)}/${Number(mes)}`);
    }
  });

  // Línea de la media diaria
  crear('line', { x1: m.izquierda, x2: ancho - m.derecha, y1: y(media), y2: y(media), stroke: '#f59e0b', 'stroke-width': 2, 'stroke-dasharray': '6 5' });
  const etiqueta = crear('text', { x: ancho - m.derecha - 4, y: y(media) - 7, 'text-anchor': 'end', fill: '#b45309', 'font-size': 12, 'font-weight': 600 },
    `Media: ${euros.format(media)}/día`);
  svg.append(etiqueta);
}
