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
- [ ] Confirmar el formato real del CSV de consumo.
- [ ] Definir cómo se consultará ESIOS (y configurar el token de acceso).
- [ ] Construir la aplicación.
- [ ] Probar con un caso real.

## Nota sobre el acceso a ESIOS

Para obtener los precios PVPC desde ESIOS se necesita un **token personal**. El token lo solicitará el cliente y se lo facilitará a la aplicación cuando se construya. 

Por seguridad, el token **no se debe escribir en el código ni subir a este repositorio**. Se configurará de forma local (por ejemplo, en un archivo de configuración o variable de entorno ignorado por Git).

## Siguiente paso

Definir con un ejemplo real (anonimizado):
- el formato del CSV de consumo que se aceptará,
- el precio/indicador de ESIOS que se usará,
- y una prueba manual de cálculo para validar el resultado.
