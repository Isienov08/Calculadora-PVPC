// ---------- Formatos en español ----------
const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const eurosKwh = (v) => `${new Intl.NumberFormat('es-ES', { minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(v)} €/kWh`;
const kwh = (v) => `${new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)} kWh`;
const ZONA = 'Europe/Madrid';
const fechaLarga = (dia) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${dia}T00:00:00Z`));
const fechaCorta = (dia) => new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${dia}T00:00:00Z`));
const momento = (instante) => {
  const inicio = new Date(instante);
  const fin = new Date(instante + 3600_000);
  const dia = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', timeZone: ZONA }).format(inicio);
  const hora = (d) => new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: ZONA }).format(d);
  return `${dia}, de ${hora(inicio)} a ${hora(fin)}`;
};

const $ = (id) => document.getElementById(id);

// ---------- Pantalla 1: subida ----------
const entrada = $('archivo');
const zona = $('zona-archivo');
const boton = $('boton-calcular');
const cajaError = $('error');
let archivoElegido = null;

fetch('/api/estado')
  .then((r) => r.json())
  .then(({ tokenConfigurado }) => { $('aviso-token').hidden = tokenConfigurado; })
  .catch(() => {});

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
  $('detalle-archivo').innerHTML = `${(archivo.size / 1024).toLocaleString('es-ES', { maximumFractionDigits: 1 })} KB · <u>cambiar archivo</u>`;
  boton.disabled = false;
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

$('formulario').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!archivoElegido) return;
  ocultarError();
  boton.disabled = true;
  boton.classList.add('cargando');
  boton.querySelector('.boton__texto').textContent = 'Consultando precios…';

  try {
    const texto = await archivoElegido.text();
    const respuesta = await fetch('/api/calcular', { method: 'POST', body: texto, headers: { 'Content-Type': 'text/csv' } });
    const datos = await respuesta.json();
    if (!respuesta.ok) {
      mostrarError(datos.error, datos.detalles);
      return;
    }
    mostrarResultados(datos);
  } catch {
    mostrarError('No se ha podido contactar con la aplicación. Comprueba que sigue abierta y vuelve a intentarlo.');
  } finally {
    boton.disabled = false;
    boton.classList.remove('cargando');
    boton.querySelector('.boton__texto').textContent = 'Calcular coste';
  }
});

function mostrarError(mensaje, detalles = []) {
  cajaError.replaceChildren();
  const p = document.createElement('p');
  p.textContent = mensaje;
  cajaError.append(p);
  if (detalles?.length) {
    const ul = document.createElement('ul');
    for (const d of detalles) {
      const li = document.createElement('li');
      li.textContent = d;
      ul.append(li);
    }
    cajaError.append(ul);
  }
  cajaError.hidden = false;
}

function ocultarError() {
  cajaError.hidden = true;
}

// ---------- Pantalla 2: resultados ----------
function cambiarPantalla(resultados) {
  $('pantalla-subida').hidden = resultados;
  $('pantalla-resultados').hidden = !resultados;
  window.scrollTo({ top: 0 });
}

$('boton-volver').addEventListener('click', () => cambiarPantalla(false));

function mostrarResultados(r) {
  const { diaInicio, diaFin } = r.periodo;
  const periodo = diaInicio === diaFin
    ? `El ${fechaLarga(diaInicio)}`
    : `Entre el ${fechaLarga(diaInicio)} y el ${fechaLarga(diaFin)}`;

  $('res-coste').textContent = euros.format(r.costeTotal);
  $('res-frase').textContent = `${periodo} has consumido ${kwh(r.consumoTotal)}. El coste de la energía (PVPC) en ese periodo es de ${euros.format(r.costeTotal)}.`;

  $('res-consumo').textContent = kwh(r.consumoTotal);
  $('res-precio-medio').textContent = eurosKwh(r.precioMedio);
  $('res-cara').textContent = eurosKwh(r.horaMasCara.precio);
  $('res-cara-cuando').textContent = momento(r.horaMasCara.instante);
  $('res-barata').textContent = eurosKwh(r.horaMasBarata.precio);
  $('res-barata-cuando').textContent = momento(r.horaMasBarata.instante);

  const avisos = $('res-avisos');
  avisos.replaceChildren(...r.avisos.map((texto) => {
    const div = document.createElement('div');
    div.className = 'aviso';
    div.textContent = texto;
    return div;
  }));
  avisos.hidden = r.avisos.length === 0;

  $('res-tabla').replaceChildren(...r.dias.map((d) => {
    const tr = document.createElement('tr');
    const precioDia = d.consumo > 0 && d.horasSinPrecio === 0 ? eurosKwh(d.coste / d.consumo) : '—';
    for (const [texto, num] of [[fechaCorta(d.fecha), false], [kwh(d.consumo), true], [euros.format(d.coste), true], [precioDia, true]]) {
      const td = document.createElement('td');
      td.textContent = texto;
      if (num) td.className = 'num';
      tr.append(td);
    }
    return tr;
  }));
  $('res-tot-consumo').textContent = kwh(r.consumoTotal);
  $('res-tot-coste').textContent = euros.format(r.costeTotal);
  $('res-tot-precio').textContent = eurosKwh(r.precioMedio);
  $('res-registros').textContent = `${r.numRegistros.toLocaleString('es-ES')} horas de consumo procesadas.`;

  dibujarGrafico(r.dias);
  cambiarPantalla(true);
}

// ---------- Gráfico de barras: coste por día ----------
function dibujarGrafico(dias) {
  const contenedor = $('grafico');
  const ancho = 880;
  const alto = 260;
  const margen = { arriba: 12, derecha: 8, abajo: 28, izquierda: 52 };
  const anchoUtil = ancho - margen.izquierda - margen.derecha;
  const altoUtil = alto - margen.arriba - margen.abajo;
  const max = Math.max(...dias.map((d) => d.coste), 0.01);
  const paso = escalaBonita(max);
  const tope = Math.ceil(max / paso) * paso;
  const anchoBanda = anchoUtil / dias.length;
  const anchoBarra = Math.max(2, Math.min(36, anchoBanda * 0.72));
  const y = (v) => margen.arriba + altoUtil - (v / tope) * altoUtil;
  const ns = 'http://www.w3.org/2000/svg';

  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${ancho} ${alto}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Gráfico de barras con el coste de la energía de cada día');

  const crear = (tag, attrs, texto) => {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (texto !== undefined) el.textContent = texto;
    svg.append(el);
    return el;
  };

  for (let v = 0; v <= tope + 1e-9; v += paso) {
    crear('line', { class: 'rejilla', x1: margen.izquierda, x2: ancho - margen.derecha, y1: y(v), y2: y(v) });
    crear('text', { class: 'eje', x: margen.izquierda - 8, y: y(v) + 4, 'text-anchor': 'end' }, euros.format(v));
  }

  const cadaCuantas = Math.ceil(dias.length / 16);
  const tooltip = document.createElement('div');
  tooltip.className = 'grafico__tooltip';
  tooltip.hidden = true;

  dias.forEach((d, i) => {
    const cx = margen.izquierda + anchoBanda * i + anchoBanda / 2;
    const barra = crear('rect', {
      class: 'barra',
      x: cx - anchoBarra / 2,
      y: y(d.coste),
      width: anchoBarra,
      height: Math.max(0, y(0) - y(d.coste)),
      rx: Math.min(4, anchoBarra / 3),
    });
    const etiqueta = `${fechaCorta(d.fecha)}: ${euros.format(d.coste)} · ${kwh(d.consumo)}`;
    crear('title', {}, etiqueta);
    barra.append(svg.lastChild);
    barra.addEventListener('mouseenter', () => {
      const caja = contenedor.getBoundingClientRect();
      const escala = caja.width / ancho;
      tooltip.textContent = etiqueta;
      tooltip.style.left = `${cx * escala}px`;
      tooltip.style.top = `${y(d.coste) * escala - 6}px`;
      tooltip.hidden = false;
    });
    barra.addEventListener('mouseleave', () => { tooltip.hidden = true; });
    if (i % cadaCuantas === 0) {
      const [, mes, dia] = d.fecha.split('-');
      crear('text', { class: 'eje', x: cx, y: alto - 8, 'text-anchor': 'middle' }, `${Number(dia)}/${Number(mes)}`);
    }
  });

  contenedor.replaceChildren(svg, tooltip);
}

function escalaBonita(max) {
  const bruto = max / 4;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const n = bruto / potencia;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * potencia;
}
