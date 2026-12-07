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

### Frontend sincronizado con Lovable

En producción, las páginas institucionales se sirven desde el despliegue oficial de
`dederico/term-metro-pol-tico-nl`. Así, cada publicación de `main` en Lovable aparece en
`aguaincendio.mx` sin copiar archivos ni reemplazar este backend. Las campañas dinámicas, sus
dashboards, `/api/aguaincendio`, videos y datos siguen resolviéndose localmente en este servicio.

El origen predeterminado es `https://termometro-politico-nuevo-leon.lovable.app`. Puede cambiarse
con `AGUAINCENDIO_SITE_ORIGIN` o desactivarse con `AGUAINCENDIO_SITE_ORIGIN=off`; en ese caso se
usa el frontend local de respaldo.

### Alertas de video

El robot puede enviar un correo cuando Gemini no logra generar un video y otro cuando el reintento
automático lo deja listo. Un mismo error se notifica una sola vez, aunque el listener siga
intentándolo cada cinco minutos. Configura estos secretos en el Web Service de Render:

```text
AGUAINCENDIO_ALERT_EMAIL_TO=destinatario@ejemplo.com
AGUAINCENDIO_ALERT_EMAIL_FROM=AguaIncendio <cuenta-remitente@ejemplo.com>
AGUAINCENDIO_SMTP_HOST=servidor-smtp
AGUAINCENDIO_SMTP_PORT=465
AGUAINCENDIO_SMTP_SECURE=true
AGUAINCENDIO_SMTP_USER=cuenta-remitente@ejemplo.com
AGUAINCENDIO_SMTP_PASSWORD=secreto
```

Para SMTP por el puerto 587 usa `AGUAINCENDIO_SMTP_SECURE=false`. El correo incluye ciudad,
error, hora y enlaces a la campaña y al dashboard. Si falta cualquiera de los secretos esenciales,
las alertas permanecen desactivadas y la generación de videos continúa normalmente.

### Contenido particular por ciudad

Cada campaña conserva la plantilla general, pero puede sobrescribir textos sin modificar las demás.
El endpoint usa el secreto `AGUAINCENDIO_SYNC_SECRET` y acepta `headerLabel`, `eyebrow`, `h1`,
`h1Size` (`small`, `medium` o `large`), `intro`, `resultsEyebrow`, `resultsTitle`, `privacy`,
`footer`, `seoTitle`, `metaDescription`, `canonicalUrl`, `ogTitle`, `ogDescription`, `ogImage` y
`twitterCard` (`summary` o `summary_large_image`):

```bash
curl -X PATCH 'https://aguaincendio.mx/api/aguaincendio/system/campaigns/saltillo/content' \
  -H 'Authorization: Bearer TU_AGUAINCENDIO_SYNC_SECRET' \
  -H 'Content-Type: application/json' \
  --data '{"h1":"Una pregunta especial para Saltillo","intro":"Este texto sólo aparece en Saltillo."}'
```

Envía `null` para volver al texto general, por ejemplo `{"h1":null}`. Para consultar las
sobrescrituras actuales, usa `GET` sobre la misma dirección con el mismo encabezado de autorización.

Para retirar una campaña, primero elimina o mueve a la papelera su carpeta de Drive y después
archívala con el mismo secreto. El archivado es reversible y conserva sus votos, imágenes y video;
si la carpeta reaparece, el robot la reactiva:

```bash
curl -X DELETE 'https://aguaincendio.mx/api/aguaincendio/system/campaigns/parras' \
  -H 'Authorization: Bearer TU_AGUAINCENDIO_SYNC_SECRET'
```

Los nombres reservados por el sitio institucional (por ejemplo `servicios`, `contacto`, `careos`
o `admin`) se rechazan como carpetas de campaña para evitar que una encuesta tape una página.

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

### Ajustes auditados de votos

No edites `agua_vote_totals` directamente. Esa tabla conserva el conteo bruto. La migración 013
añade `agua_vote_adjustments` y la vista `agua_published_vote_totals`, de modo que el resultado
publicado sea `bruto + ajustes` sin perder el historial ni los votos que entren después.

Desde pgAdmin, primero consulta el total vigente y luego exige que no haya cambiado al ajustar:

```sql
SELECT candidate_key, raw_count, adjustment, count AS published_count
FROM agua_published_vote_totals
WHERE campaign_slug = 'gubernatura';

SELECT * FROM agua_set_published_vote_total(
  'gubernatura',
  '2-mariana-rodriguez',
  <TOTAL_QUE_ACABAS_DE_LEER>,
  <NUEVO_TOTAL_RESPALDADO>
);
```

Si entró otro voto entre ambas consultas, la función cancela el ajuste y pide recargar. Para
revertir un ajuste sin borrar su historial:

```sql
SELECT * FROM agua_revert_vote_adjustment(
  1 -- adjustment_id devuelto al aplicar
);
```

También existe un comando con vista previa predeterminada. Sólo escribe al agregar `--apply`:

```bash
DATABASE_URL='postgres://...' npm run adjust:aguaincendio -- \
  --campaign gubernatura --candidate 2-mariana-rodriguez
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
