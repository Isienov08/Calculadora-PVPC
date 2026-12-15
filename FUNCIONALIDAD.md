# Funcionalidad de la aplicación: Calculadora PVPC

Este documento describe qué debe hacer la aplicación, de forma entendible para una persona sin conocimientos técnicos.

## 1. Problema que se quiere resolver

Muchas personas tienen datos de su consumo eléctrico por horas, pero no saben traducir esos datos a un coste real en euros usando el precio PVPC, que cambia cada hora.

La aplicación debe hacer ese cálculo de forma automática y fácil.

## 2. Usuario principal

- Persona en España con tarifa/regulación PVPC (o que quiere calcular usando PVPC).
- Tiene un archivo con su consumo eléctrico (por horas o por periodos).
- Quiere saber cuánto le ha costado la luz en un rango de fechas.

Nivel técnico del usuario: **bajo o nulo**. La aplicación debe ser sencilla de usar y de entender.

## 3. Qué debe hacer la aplicación (alcance)

### 3.1. Funcionalidad principal (obligatoria)

1. **Permitir cargar los datos de consumo** del usuario:
   - Subiendo un archivo CSV desde la aplicación, o
   - Indicando la ruta de un archivo CSV (según la solución que se construya).
2. **Leer el archivo CSV** y entender sus datos de consumo:
   - Fecha y hora del consumo (en un solo campo)
   - kWh consumidos
3. **Detectar automáticamente el periodo de consumo** (fecha/hora de inicio y fin) a partir del archivo.
   - El periodo puede empezar y terminar **cualquier día** (no tiene por qué ser un mes natural).
4. **Consultar los precios horarios del PVPC** publicados en ESIOS (Red Eléctrica de España) para las fechas correspondientes.
5. **Relacionar cada registro de consumo con su precio PVPC** de la misma fecha y hora.
6. **Calcular el coste total de la energía consumida** en el periodo.
   - Este es el **resultado principal y obligatorio**.

**Fórmula básica por registro:**

`coste = consumo (kWh) × precio PVPC de esa hora (€/kWh)`

El coste total es la suma de todos los registros del periodo.

### 3.2. Funcionalidad adicional (opcional / ampliable)

Una vez cumplido lo anterior, se puede ampliar la aplicación con mejoras como:

- Desglose por días (cuánto se consumió y cuánto costó cada día).
- Gráficos (consumo por horas, coste por día, horas más caras/baratas, etc.).
- Estadísticas (consumo total, coste medio, hora más cara, hora más barata).
- Comparativas (por ejemplo, comparar días o semanas dentro del periodo).
- Consejos de ahorro basados en los hábitos detectados.
- Análisis del consumo (picos, franjas horarias, tendencias).

Estas ampliaciones son bienvenidas, pero **no deben complicar** la experiencia básica.

## 4. Qué NO debe hacer la aplicación (fuera de alcance)

- No calcular una factura eléctrica completa.
- No incluir impuestos (IVA, impuesto eléctrico, etc.).
- No incluir potencia contratada ni alquiler de contador.
- No gestionar pagos, contratos ni datos bancarios.
- No sustituir a la comercializadora ni a la factura oficial.

La app se centra únicamente en: **consumo (kWh) × precio PVPC por hora = coste de la energía**.

## 5. Datos de entrada (lo que aporta el usuario)

### 5.1. Archivo CSV de consumo

El usuario proporcionará un CSV con registros de consumo eléctrico. El formato de referencia (según el ejemplo incluido en el repositorio: `consumo-ejemplo-enero-2026.csv`) es:

- **Separador:** coma (`,`).
- **Codificación:** texto plano (UTF-8 recomendado).
- **Cabecera (primera línea):** `fecha_hora,consumo_kwh`
- **Columnas:**
  - `fecha_hora`: fecha y hora del consumo en formato ISO 8601 con zona horaria (ejemplo: `2026-01-01T00:00:00+01:00`).
  - `consumo_kwh`: consumo de esa hora en kWh, con punto decimal (ejemplo: `0.21`).
- **Frecuencia:** un registro por hora.
- **Periodo:** puede ser cualquier rango de fechas (no tiene por qué ser un mes natural). El periodo se detecta automáticamente a partir del archivo.

Notas importantes:
- La aplicación debe aceptar este formato como mínimo.
- Si en el futuro se soportan otros formatos (otro separador, fecha/hora en columnas separadas, otros nombres de columnas), la aplicación deberá indicarlo claramente y mostrar errores comprensibles si no puede leer el archivo.

### 5.2. Ejemplo real (formato aceptado)

Ejemplo tomado del formato de `consumo-ejemplo-enero-2026.csv`:

| fecha_hora                  | consumo_kwh |
|-----------------------------|-------------|
| 2026-01-01T00:00:00+01:00   | 0.21        |
| 2026-01-01T01:00:00+01:00   | 0.16        |
| 2026-01-01T02:00:00+01:00   | 0.15        |

## 6. Datos externos necesarios (ESIOS)

- **Precios horarios PVPC** obtenidos desde ESIOS (Red Eléctrica de España).
- La aplicación debe usar el precio correspondiente a la **misma fecha y hora** que cada registro de consumo.

### 6.1. Acceso a ESIOS (token)

- Para consultar los datos de ESIOS hace falta un **token de acceso** (una "clave" personal que permite pedir los datos).
- El usuario/cliente puede solicitar ese token en ESIOS y **se lo proporcionará a la IA/aplicación cuando se construya**.
- El token **no debe escribirse en el código ni subirse al repositorio**. Se configurará de forma segura (por ejemplo, en un archivo de configuración local o variable de entorno que no se publique).
- La aplicación debe explicar de forma sencilla dónde colocar el token y qué hacer si falta o no es válido.


## 7. Resultado esperado (lo que debe ver el usuario)

Como mínimo, la aplicación debe mostrar:

- **Periodo detectado** (desde cuándo hasta cuándo).
- **Consumo total** del periodo (kWh).
- **Coste total de la energía consumida** (euros) según PVPC. *(resultado principal)*

Además, de forma recomendable (si se implementa):
- Desglose por día.
- Número de registros procesados.
- Avisos si hay datos faltantes o errores.

El resultado debe presentarse en un lenguaje claro, por ejemplo:

> "Entre el 1 y el 15 de marzo has consumido X kWh. El coste de la energía (PVPC) en ese periodo es de Y €."

## 8. Flujo de uso (paso a paso)

1. El usuario abre la aplicación.
2. El usuario sube o indica su archivo CSV de consumo.
3. La aplicación revisa el archivo y detecta el periodo.
4. La aplicación consulta los precios PVPC de ese periodo en ESIOS.
5. La aplicación cruza consumo y precios por fecha/hora.
6. La aplicación muestra el coste total y un resumen fácil de entender.
7. (Opcional) El usuario explora gráficos o análisis adicionales.

## 9. Requisitos de experiencia (para un usuario no técnico)

- Interfaz simple y clara, pero moderna y visualmente atractiva.
- Dos pantallas una donde se gestione la subida del archivo y otra con los cálculos.
- Mensajes de error comprensibles (sin tecnicismos).
- Indicar claramente qué formato de archivo se espera.
- Mostrar el resultado principal (coste total) de forma muy visible.
- Evitar pasos innecesarios.
- Si hace falta configurar el token de ESIOS, explicarlo con pasos sencillos (sin exponer el token).

## 10. Criterios de aceptación (cómo sabremos que funciona)

La solución se considerará correcta cuando:

- [ ] Permite cargar un CSV con consumo en el formato de referencia (`fecha_hora,consumo_kwh`, con fecha/hora ISO 8601 y zona horaria).
- [ ] Detecta correctamente el periodo real del archivo (inicio y fin).
- [ ] Obtiene precios PVPC horarios para ese periodo.
- [ ] Asocia cada consumo con el precio de su hora.
- [ ] Calcula y muestra el **coste total** de la energía consumida.
- [ ] Muestra también el consumo total y el periodo analizado.
- [ ] Maneja errores comunes con mensajes claros (archivo inválido, fechas sin precio, formato incorrecto, etc.).
- [ ] Deja claro que el resultado es solo el coste de la energía (no una factura completa).

## 11. Suposiciones iniciales (a confirmar)

Estas suposiciones se tomarán como punto de partida hasta que se decida lo contrario:

- El consumo viene en registros horarios (un registro por hora), como en `consumo-ejemplo-enero-2026.csv`.
- El CSV de referencia usa coma (`,`) como separador y punto (`.`) como separador decimal.
- La columna `fecha_hora` incluye fecha, hora y zona horaria en formato ISO 8601 (ej. `2026-01-01T00:00:00+01:00`), lo que permite emparejarla con el precio PVPC de esa hora.
- Se usará la zona horaria de España (incluyendo cambios de hora cuando aplique).
- La moneda de salida es el euro (€).
- El usuario podrá facilitar un **token de ESIOS** válido para consultar los precios.

## 12. Preguntas pendientes (para definir mejor el producto)

Estas preguntas no bloquean empezar, pero conviene responderlas durante el proyecto:

1. **Formato del CSV (definido el formato de referencia)**
   - Formato de referencia confirmado por `consumo-ejemplo-enero-2026.csv`: separador coma (`,`), cabecera `fecha_hora,consumo_kwh`, fecha/hora ISO 8601 con zona horaria y consumo en kWh con punto decimal.
   - ¿Habrá que soportar otros formatos además de este (por ejemplo, CSV exportado por otras distribuidoras con `;`, fecha y hora separadas, u otros nombres de columnas)?
   - ¿El CSV lo descarga el usuario de su distribuidora? ¿De qué compañía? (esto ayuda a prever formatos)

2. **Precios PVPC / ESIOS**
   - ¿Hay que usar un indicador concreto de ESIOS?
   - ¿Se usará el precio con impuestos incluidos del PVPC o el precio de energía publicado por hora? (esto afecta al resultado; hay que dejarlo claro)
   - Confirmar que el usuario dispone (o solicitará) del **token de ESIOS** y definir cómo se lo dará a la aplicación de forma segura.

3. **Presentación del resultado**
   - ¿Se quiere una web sencilla, una app de escritorio o una herramienta de línea de comandos?
   - ¿El resultado debe poder exportarse (PDF/CSV)?

4. **Idioma**
   - ¿La aplicación debe estar en español solamente?

## 13. Glosario sencillo

- **PVPC**: Precio Voluntario para el Pequeño Consumidor. Es una tarifa regulada de electricidad en España con precios que cambian por horas.
- **ESIOS**: Plataforma de Red Eléctrica de España donde se publican datos del sistema eléctrico, incluidos precios.
- **kWh**: Kilovatio hora. Es la unidad que mide cuánta electricidad se ha consumido.
- **CSV**: Archivo de tabla en formato texto (se puede abrir con Excel), donde los datos suelen ir separados por comas o punto y coma.
- **Precio horario**: Precio de la electricidad que cambia según la hora del día.
- **Token**: Clave personal de acceso que permite consultar datos en un servicio (en este caso, ESIOS).
