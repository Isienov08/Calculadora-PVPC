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

## Cómo usarla

Necesitas tener instalado [Node.js](https://nodejs.org) (versión 22 o superior).

1. **Solo la primera vez:** copia el archivo `.env.example` con el nombre `.env` y pon tu token de ESIOS en `ESIOS_TOKEN=...`.
2. Haz **doble clic en `iniciar.bat`**. Se abre una ventana negra (el servidor) y, a los pocos segundos, el navegador con la calculadora.
   - Alternativa desde una terminal en la carpeta del proyecto: `node server.js` y abrir <http://localhost:3000>.
   - En PowerShell, `npm start` puede fallar con "la ejecución de scripts está deshabilitada"; en ese caso usa `npm.cmd start` o `node server.js`.
3. Sube tu CSV de consumo y pulsa **Calcular coste**.

Para cerrar la aplicación, cierra la ventana negra (o pulsa `Ctrl + C` en la terminal).

## Cómo está construida

- `server.js`: arranca un pequeño servidor local (solo accesible desde tu ordenador).
- `src/csv.js`: lee y valida el CSV de consumo.
- `src/esios.js`: descarga los precios PVPC de ESIOS y los guarda en `datos/` para no volver a pedirlos.
- `src/calculo.js`: cruza consumo y precio de cada hora y calcula totales, desglose por día y estadísticas.
- `public/`: la web (pantalla de subida y pantalla de resultados).
- `test/`: pruebas automáticas (`npm test`).

No usa librerías externas: solo Node.js.

## Nota sobre el acceso a ESIOS

Para obtener los precios PVPC desde ESIOS se necesita un **token personal**.

Por seguridad, el token **no se escribe en el código ni se sube a este repositorio**: vive en el archivo `.env`, que Git ignora. La web nunca lo ve; solo lo usa el servidor local.

Siguiendo las condiciones de uso de REE, los precios descargados se guardan en `datos/precios-pvpc-peninsula.json` (también ignorado por Git), y la aplicación solo pide a ESIOS las horas que aún no tiene.
