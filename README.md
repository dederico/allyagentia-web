# ALLYAGENTIA web

Sitio institucional y portal de sondeos voluntarios. La landing original permanece en `public/`;
el servicio Node/Express la sirve junto con:

- `/encuesta`: interfaz pública mobile-first.
- `/encuesta_dashboard`: panel privado de resultados y tráfico agregado.
- `/api/surveys/current`: configuración pública de la encuesta activa.
- `/api/traffic`: contador agregado diario por fuente validada.
- `/api/responses`: contador global y atómico por opción.
- `/api/admin/summary`: resumen administrativo protegido.

El tráfico y las preferencias se almacenan en tablas separadas, sin respuestas individuales ni
llaves de unión. Las URLs de campaña atribuyen visitas al enlace usado.

## AguaIncendio en el mismo servicio

El mismo proceso puede responder a `aguaincendio.mx` sin exponer esas rutas en AllyAgentia. Al
activar `AGUAINCENDIO_ENABLED=true`, cada subcarpeta pública de la carpeta Drive configurada crea
una campaña dinámica: `Santiago/juan_perez.jpg` y `Santiago/pedro_fernandez.png` producen
`https://aguaincendio.mx/santiago` y `https://aguaincendio.mx/santiago_dashboard`.

Las tablas, cookies y variables de AguaIncendio usan su propio prefijo. Las fotografías y videos
se guardan en PostgreSQL para sobrevivir reinicios del servicio gratuito sin contratar otro Web
Service ni un disco persistente. El dominio no debe apuntarse a Render hasta conservar o migrar
la portada actual de GoDaddy.

## Enlaces por canal

Cada TinyURL puede apuntar a una de estas direcciones:

```text
https://allyagentia.com.mx/encuesta?utm_source=facebook
https://allyagentia.com.mx/encuesta?utm_source=instagram
https://allyagentia.com.mx/encuesta?utm_source=tiktok
https://allyagentia.com.mx/encuesta?utm_source=whatsapp
https://allyagentia.com.mx/encuesta?utm_source=x
```

El dashboard muestra visitas agregadas por canal y día. Un enlace reenviado puede atribuirse al
canal para el que fue creado; por eso la medición describe el origen del enlace.

## Desarrollo local

Requiere Node.js 20 o posterior.

```bash
npm install
ADMIN_PASSWORD='una-clave-de-al-menos-12-caracteres' npm run hash-password
```

Copia `.env.example` a `.env`, agrega los dos valores impresos por el comando y exporta las
variables antes de iniciar. Node no carga `.env` automáticamente:

```bash
set -a
source .env
set +a
npm start
```

Sin `DATABASE_URL`, el servicio usa memoria volátil y el dashboard etiqueta los datos como
demostración. Para PostgreSQL:

```bash
DATABASE_URL='postgres://...' npm run migrate
DATABASE_URL='postgres://...' npm start
```

Las migraciones crean los agregados necesarios: `surveys`, `options`, `response_totals` y
`traffic_totals`.

## Pruebas

```bash
npm test
```

Las pruebas cubren acceso no autorizado, rechazo de campos adicionales, separación entre tráfico
y respuestas, contadores concurrentes y disponibilidad de la landing y las dos rutas nuevas.

## Render

`render.yaml` migra el Static Site a Web Service, crea PostgreSQL y conserva `public` como raíz de
archivos. Antes de aplicar el Blueprint:

1. Ejecuta `npm run hash-password` localmente y guarda `ADMIN_PASSWORD_HASH` como secreto en Render.
2. Confirma `PUBLIC_ORIGIN=https://allyagentia.com.mx` y que `SESSION_SECRET` fue generado.
3. Ejecuta o verifica la migración y prueba `/health`, `/encuesta` y `/encuesta_dashboard` en la URL
   temporal de Render antes de tocar dominio o DNS.
4. Revisa [docs/PRIVACY_REVIEW.md](docs/PRIVACY_REVIEW.md), especialmente logs y retención.

No se ha modificado producción ni DNS desde este repositorio.

## Configuración editorial

La migración incluye una encuesta demostrativa con Mariana Rodríguez, Héctor García, “Ninguna de
las anteriores” y “Aún no decido”. Para una campaña real, actualiza `surveys` y `options` mediante
SQL administrativo controlado; no edites credenciales en JavaScript público. El cliente alterna
el orden de las tarjetas con imagen sin registrar el orden mostrado.
