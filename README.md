# Calculadora PVPC

Aplicación (por construir) para calcular **cuánto ha costado la energía eléctrica consumida** en un periodo, usando los precios horarios del **PVPC** en España.

> **Importante:** esta aplicación calcula solo el coste de la energía consumida (kWh × precio PVPC por hora). **No** calcula una factura eléctrica completa (no incluye impuestos, potencia contratada, alquiler de contador, etc.).

## ¿Qué hay en este repositorio?

- `README.md`: resumen del proyecto y cómo está organizado.
- `FUNCIONALIDAD.md`: descripción detallada de qué debe hacer la aplicación (funcionalidades, datos, flujo, criterios de aceptación y preguntas pendientes).

## Objetivo de la práctica

Este proyecto se va a construir **desde cero con ayuda de IA**.

- El cliente (la persona que propone la idea) **no tiene conocimientos de informática**.
- La IA actúa como el equipo que diseña y construye la solución.
- El objetivo es aprender a usar la IA de forma clara y resolutiva: explicar bien qué se quiere, revisar resultados y tomar decisiones.

## Idea en pocas palabras

1. El usuario aporta su consumo eléctrico en un archivo CSV (fecha, hora, kWh).
2. La aplicación consulta los precios horarios del PVPC publicados en ESIOS (Red Eléctrica de España).
3. Cruza consumo y precio por cada hora.
4. Muestra el **coste total** de la energía consumida en el periodo.

## Estado actual

- [x] Definir el contexto y la funcionalidad de la aplicación.
- [x] Confirmar el formato real del CSV de consumo (`fecha_hora,consumo_kwh`).
- [x] Definir cómo se consultará ESIOS y configurar el token de acceso.
- [x] Construir la aplicación (versión 1).
- [x] Probar con un caso real: enero 2026 → 349,95 kWh y **54,64 €** (comprobado a mano).

## Decisiones tomadas con el cliente

| Tema | Decisión |
|------|----------|
| Tipo de aplicación | Web que se abre en el navegador del propio ordenador |
| Precio | PVPC real de energía: indicador ESIOS **1001** ("Término de facturación de energía activa del PVPC 2.0TD"), sin impuestos |
| Zona | Península (`geo_id` 8741) |
| Idioma | Español |

## Cómo abrir y usar la aplicación

La calculadora funciona en tu propio ordenador: un pequeño programa (el "servidor") hace los cálculos y consulta los precios, y tú la ves y la usas desde el navegador (Chrome, Edge, Firefox…). No hace falta Internet salvo para descargar precios que aún no estén guardados.

### Antes de empezar (solo la primera vez)

1. **Instala Node.js.** Descárgalo de <https://nodejs.org> (botón de la versión "LTS", la 22 o superior) e instálalo con las opciones por defecto.
   - Para comprobar que está instalado: abre una terminal y escribe `node --version`. Debe aparecer algo como `v22.x.x` o superior.
2. **Descarga el proyecto** en tu ordenador (por ejemplo, con `git clone https://github.com/Isienov08/Calculadora-PVPC.git` o descargando el ZIP desde GitHub y descomprimiéndolo).
3. **Configura tu token de ESIOS:**
   1. En la carpeta del proyecto, haz una copia del archivo `.env.example` y llámala `.env` (con el punto delante y sin nada más).
   2. Ábrela con el Bloc de notas y cambia `pon_aqui_tu_token` por tu token personal, para que quede así: `ESIOS_TOKEN=tu_token`.
   3. Guarda y cierra.

   > El archivo `.env` no se sube a GitHub: tu token se queda solo en tu ordenador. Si no lo configuras, la aplicación se abre igualmente y te explica en pantalla qué falta.

### Abrir la calculadora

**Opción fácil (recomendada): doble clic en `iniciar.bat`**

1. En la carpeta del proyecto, haz doble clic en `iniciar.bat`.
2. Se abre una **ventana negra**: es el servidor. Debe poner `Calculadora PVPC lista`. **No la cierres mientras uses la calculadora.**
3. A los pocos segundos se abre solo el navegador con la calculadora. Si no se abre, entra tú en <http://localhost:3000>.

> Si Windows muestra un aviso de "Windows protegió su PC", pulsa **Más información → Ejecutar de todas formas** (sale porque el archivo se ha descargado de Internet).

**Opción desde una terminal**

1. Abre una terminal (PowerShell o Símbolo del sistema) en la carpeta del proyecto.
2. Escribe `node server.js` y pulsa Intro.
3. Abre en el navegador <http://localhost:3000>.

> En PowerShell, `npm start` puede fallar con el mensaje *"la ejecución de scripts está deshabilitada en este sistema"*. No es un fallo de la aplicación sino un bloqueo de Windows: usa `node server.js` o `npm.cmd start` en su lugar.

### Usarla

1. **Pantalla 1:** elige cómo cargar tus datos:
   - **Subir archivo:** arrastra tu CSV al recuadro (o haz clic para elegirlo) y pulsa **Calcular coste**.
   - **Desde una URL:** pega la dirección del CSV y pulsa **Leer y calcular**. Sirven enlaces directos y enlaces compartidos de GitHub, Google Drive o Dropbox (el archivo debe estar compartido con "cualquier persona con el enlace"). Con **"Probar con el archivo de ejemplo"** se carga el CSV de enero de 2026 de este repositorio.

   Si no sabes qué archivo hace falta, despliega *"¿Qué archivo necesito?"*.
2. **Pantalla 2:** verás el coste total, el consumo, el precio medio, las horas más cara y más barata, un gráfico de **a qué hora del día es más barata la luz** (comparado con tu consumo), **consejos para ahorrar y consumir más limpio** calculados con tus datos, el coste por día y el desglose diario. Con **"Calcular otro archivo"** vuelves al principio.

### Cerrarla

Cierra la ventana negra del servidor (o pulsa `Ctrl + C` en la terminal). Después puedes cerrar la pestaña del navegador.

### Si algo no va

| Qué pasa | Qué hacer |
|----------|-----------|
| `node` no se reconoce como comando | Node.js no está instalado (o hay que reiniciar la terminal tras instalarlo). |
| El navegador dice "No se puede acceder a este sitio" | El servidor no está en marcha: vuelve a abrir `iniciar.bat` y no cierres la ventana negra. |
| `EADDRINUSE` en la ventana negra | La calculadora ya estaba abierta en otra ventana: usa esa o ciérrala antes. |
| La página avisa de que falta el token | Revisa el paso 3 de "Antes de empezar" y vuelve a abrir la calculadora. |
| "ESIOS no acepta el token configurado" | El token del archivo `.env` está mal copiado (espacios, comillas, letras de menos). |

## Cómo está construida

- `server.js`: arranca un pequeño servidor local (solo accesible desde tu ordenador).
- `src/csv.js`: lee y valida el CSV de consumo.
- `src/esios.js`: descarga los precios PVPC de ESIOS y los guarda en `datos/` para no volver a pedirlos.
- `src/descarga.js`: descarga el CSV cuando se indica una URL (convierte enlaces de GitHub, Drive y Dropbox en descarga directa).
- `src/calculo.js`: cruza consumo y precio de cada hora y calcula totales, desglose por día, precio por hora del día, franjas más barata y más cara y estadísticas.
- `public/`: la web (pantalla de carga y pantalla de resultados).
- `public/img/`: ilustraciones propias en SVG (paisaje renovable, bombilla con hoja y dibujos de los consejos).
- `test/`: pruebas automáticas (`npm test`).

No usa librerías externas: solo Node.js.

## Nota sobre el acceso a ESIOS

Para obtener los precios PVPC desde ESIOS se necesita un **token personal**.

Por seguridad, el token **no se escribe en el código ni se sube a este repositorio**: vive en el archivo `.env`, que Git ignora. La web nunca lo ve; solo lo usa el servidor local.

Siguiendo las condiciones de uso de REE, los precios descargados se guardan en `datos/precios-pvpc-peninsula.json` (también ignorado por Git), y la aplicación solo pide a ESIOS las horas que aún no tiene.
