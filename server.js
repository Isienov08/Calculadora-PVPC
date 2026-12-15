// Arranque de la Calculadora PVPC: `npm start` y abrir http://localhost:3000
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { crearServidor } from './src/servidor.js';
import { FuentePreciosEsios } from './src/esios.js';

const aqui = dirname(fileURLToPath(import.meta.url));

try {
  process.loadEnvFile(join(aqui, '.env'));
} catch {
  // Sin archivo .env: la web explicará cómo configurar el token.
}

const token = process.env.ESIOS_TOKEN?.trim();
const tokenValido = Boolean(token) && token !== 'pon_aqui_tu_token';

const servidor = crearServidor({
  carpetaPublica: join(aqui, 'public'),
  fuentePrecios: new FuentePreciosEsios({
    token: tokenValido ? token : undefined,
    rutaCache: join(aqui, 'datos', 'precios-pvpc-peninsula.json'),
  }),
  tokenConfigurado: () => tokenValido,
});

const puerto = Number(process.env.PORT) || 3000;
servidor.listen(puerto, '127.0.0.1', () => {
  console.log(`Calculadora PVPC lista. Ábrela en tu navegador: http://localhost:${puerto}`);
  if (!tokenValido) console.log('Aviso: falta el token de ESIOS en el archivo .env');
});
