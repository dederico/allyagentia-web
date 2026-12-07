# Revisión de privacidad del sondeo

## Datos que sí se almacenan

- Conteo total por opción y encuesta, sin filas de respuestas individuales.
- Conteo diario agregado por una fuente cerrada: `facebook`, `instagram`, `x`, `tiktok`,
  `whatsapp`, `direct` o `unknown`.

## Datos que no deben registrarse

- Nombre, teléfono, correo, perfil social, ubicación precisa o credenciales.
- IP, referente completo, URL completa, click IDs, huella del dispositivo o identificadores
  persistentes.
- Una fuente UTM dentro de una respuesta o cualquier llave que permita unir tráfico y preferencia.
- Cuerpos de solicitudes en logs del servicio, proxy o proveedor.

## Protección de careos de AguaIncendio

- Cada careo conserva un recibo seudónimo por cookie y campaña para impedir un segundo voto con la
  misma cookie. No se solicita nombre, correo, teléfono ni cuenta social.
- La boleta reforzada es aleatoria, vence en diez minutos y se elimina al utilizarse o expirar. No
  contiene la preferencia elegida ni la fuente de tráfico.
- El límite por red usa únicamente un HMAC rotativo, separado por campaña y día. Nunca se guarda la
  IP, el agente de usuario ni una huella del dispositivo. El contador no contiene candidato y se
  elimina automáticamente después de vencer.
- La fuente de tráfico permanece en su tabla agregada y no se copia al recibo del voto.

## Controles implementados

- Contratos JSON cerrados: tráfico acepta exclusivamente `source`; respuestas aceptan exclusivamente
  `surveyId` y `optionId`.
- SQL parametrizado e incrementos atómicos con `ON CONFLICT ... DO UPDATE`.
- Sesión administrativa firmada, `HttpOnly`, `SameSite=Strict` y `Secure` en producción.
- Límite de cuerpo, CSP, `Referrer-Policy: no-referrer` y limitadores globales de corta duración que
  no crean perfiles por visitante.
- Umbral de publicación de tráfico de 20 visitas por defecto.

## Antes de publicar un sondeo real

1. Confirmar texto, vigencia, base legal y responsable editorial.
2. Revisar los logs de Render/proxy y desactivar o reducir cualquier registro de IP o query string.
3. Verificar que HTTPS y los secretos estén activos y que el dashboard responda `401` sin sesión.
4. Definir retención. Recomendación inicial: conservar totales mientras el informe esté vigente y
   eliminar los conteos de tráfico al cerrar el ciclo de análisis; documentar la decisión final.
5. Validar que cada grupo publicado cumpla el umbral y que ningún CSV contenga registros individuales.
