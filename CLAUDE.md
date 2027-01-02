# COE Finanzas v3 — guía del proyecto

App financiera del Centro Ocular Especializado (COE). Dueño: Dr. José Antonio Villegas Ávila (Director General).
Escribe en español, conciso e imperativo; quiere ejecución inmediata.

## Dónde está todo
- **Repo:** `drvillegasta-beep/coe-finanzas.html` (GitHub Pages).
- **Archivo en producción:** `coe-finanzas-v3.html` (un solo archivo: HTML + CSS + JS, ~8,500 líneas).
  URL: https://drvillegasta-beep.github.io/coe-finanzas.html/coe-finanzas-v3.html
- Otros archivos: `pedido.html` (rastreo de pedido con QR), `sw.js` (service worker / avisos push), `widget-coe.js` (widget iPhone Scriptable), `sql/`, `proveedores/`, `assets/`.
- **Supabase:** proyecto `ckjkdenwqicdjvodflba` (compartido con COE Quirófano, Farmacia, Conciliación, Nómina, Óptica). Tablas `fin_*`, `far_*`, `con_*`, `nom_*`, `prv_*`. Bucket `comprobantes`.
- **Edge functions:** `fin-avisos` (push 9:00/13:00/17:30, reporte del día), `fin-whatsapp` (Twilio; faltan secretos TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM, opcional TWILIO_CONTENT_SID).

## Índice del código (buscar por el título de sección)
Las secciones empiezan con `// ══ TÍTULO ══`. Para ver el índice con líneas actuales:
```
grep -n "^// ══" coe-finanzas-v3.html
```
Secciones principales: ACCESO · ARRANQUE · DATOS (`cargarTodo`) · TIEMPO REAL · ALERTAS · NAVEGACIÓN · CUENTAS · NÓMINA (documentos firmados) · INGRESO DIARIO · PAGOS («Pagos y cobros») · CALENDARIO · PEDIDOS / ÓRDENES DE COMPRA · CORREO A PROVEEDOR · PROVEEDORES (+ comparador) · FACTURAS POR SOLICITAR · RECURRENTES · TRANSFERENCIAS DE HONORARIOS Y NÓMINA · AUDITORÍA · CONFIGURACIÓN · PERFILES Y PERMISOS · TABLEROS POR PERFIL (Director, Contadora «Mi día», Sede, Solicitante) · INVENTARIO EN EL TABLERO · PENDIENTES · TABLERO DEL DIRECTOR · DOCUMENTOS IMPRIMIBLES · INFORMES RECURRENTES · AVISOS · SUBIR DOCUMENTO (lector de XML/PDF: `openUpload`, `leerXml`, `parsePdfFactura`) · PANORAMA COE · SUBIR PAGOS · ALMACÉN · CATÁLOGO · ELIMINAR · PEDIDOS (cotizaciones, OC con QR) · CONTROL DE INVENTARIOS FÍSICOS · PROPUESTA DE PAGOS · VISTA POR SEMANA · HONORARIOS CON FACTURA MENSUAL · EVALUACIÓN DE LA CONTADORA · FACTURAS POR ENTREGAR · INFORMES A DIRECCIÓN · WIDGET PARA IPHONE.

Funciones clave por tema:
- **Tablero de la Contadora:** `dashContadora` (v2: Ahora · Rutina · Semana/mes · Bandejas · Cómo voy · Arranque), `funcionesContadora` (catálogo de funciones del puesto, `CRONO_M`), `accionAhora`, `cajaFunciones`, `imprimirManualPuesto`, `cumplDiario`/`graficaCumpl`, `cajaSeguimiento` (SEGP ← RPC `fin_seguimiento_perdido`), `faltantesContadora`, `cumplimientoContadora`. Versión anterior: `dashContadoraAnterior`.
- **Tablero del Director:** `dashDirectorFin`; «Ver como» con `DASH_VER` y `sujetoDash()` (solo lectura).
- **Facturas por solicitar:** `rFps`, `porSolicitar`, `fpsDocsPend`/`fpsFilaDoc` (honorarios y nómina en la lista), `complementosPendientes`.
- **Honorarios:** `hmGrupos`, `hmGrupo`, `hmTarjeta`, `hmCuadre`, `hmConfirmar`, `hmVerificar`, `montoRecPer` (monto capturado por la Contadora → lista de pagos), `hmReciboFalta`.
- **Nómina:** `esNomPersona`, `nomPersonaNombre`, `nomDocAnalizar` (lee firma/timbre), `nomDocSubir`, `nomSeccion`, `nomPagosTodos`, `nomPendientes`, `NOM_ARCH` (quincenas anteriores).
- **Subir documentos:** `openUpload(targetId, vol)`; complementos de pago (`c.tipo === 'P'`) guardan XML (`complemento`) y PDF (`complemento_pdf`).
- **Pagos y cobros:** `rPagos`, `pgFiltrados`, `pagoInfo`.

Globales de datos: `FAC` (fin_facturas), `ABO` (fin_abonos), `DOCS` (fin_documentos), `ENT` (fin_entidades), `TAR` (fin_tareas), `PED`, `FM` (fin_fact_mensual), `NOM_EMP`, `NOM_ARCH`, `USR`, `CJ` (cierres de jornada), `CIE`, `SEGP`, `cu` (usuario en sesión).
Ayudas: `q(tabla, fn)`, `rpcFirmado(fn, args, {titulo, sub})` (pide PIN), `rpcConPin`, `modal`, `CM('mGen')`, `toast`, `cargarTodo`, `renderTab`, `goTab`, `caja`, `lista`, `bandeja`, `$$`, `fmtD`, `diasA`, `hoyISO`, `isoD`, `esc`, `num`, `saldo`, `nomEnt`, `ent`.

## Pendientes del Director (`pendientes.html`)
Tablero aparte y ligero: 4 columnas (Morelia/Tacámbaro × Personal/Administración; solo asuntos del Director, no tareas de la clínica), dictado (`entender`), anexos y lectura en voz alta. Usa la misma sesión segura (`coe-fin-auth`).
Tablas `dir_columnas`, `dir_pendientes`, `dir_anexos` con RLS por propietario y bucket privado `dir-anexos` (SQL en `sql/dir_pendientes.sql`). Máximo 10 urgentes abiertos por columna (trigger). Avisos con hora: cron `dir_avisar_5min`. Widget: `widget-coe.js` con Parámetro `pendientes` → RPC `dir_widget`.
Voz (Atajo de Siri): edge function `dir-voz` con clave personal (`dir_voz_tokens`, RPC `dir_voz_clave`); su función `entender` es copia de la de `pendientes.html`: cambiar ambas. Notas Director ↔ Claude: `dir_notas`. Resúmenes push: cron `dir_resumen_manana_0712` y `dir_resumen_tarde_1912` → `dir__resumen`.

## Cómo trabajar
1. `git pull --ff-only` antes de editar (otra sesión también sube cambios).
2. Editar `coe-finanzas-v3.html` con reemplazos exactos (Python `str.replace` con `assert s.count(a)==1`).
3. Revisar sintaxis:
   `node -e "const s=require('fs').readFileSync('coe-finanzas-v3.html','utf8');[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach(x=>new Function(x[1]));console.log('ok')"`
4. Probar con Playwright (`file://`, red bloqueada, datos de prueba en globals) y captura de pantalla cuando cambia la vista.
5. Commit con trailer `Co-Authored-By: Claude <noreply@anthropic.com>` y push.

## Reglas del negocio y de seguridad (no romper)
- Permisos (2 ene 2027): las pantallas solo LEEN `fin_*`; toda escritura va por RPC `security definer`. Tabla o función nueva: dar solo los permisos que use. Quirófano solo inserta en `fin_pedidos`/`fin_tareas` y actualiza `recibido_at, notas`.
- El PIN es la firma; entrada con usuario y contraseña. Solo el PIN del Director activa dispositivos para avisos; dispositivo de confianza (`fin_disp_confianza`) permite al Director borrar/editar pendientes sin PIN.
- `fin_documentos` es inmutable (trigger `fin_log_inmutable`): solo inserts; para «verificar» se inserta otra fila.
- No cambios destructivos de datos sin instrucción explícita del Director. Los informes de evaluación congelados son inmutables.
- Cambios a recurrentes por la Contadora requieren autorización del Director. Anular: Contadora o Director, salvo ingresos y cobros (solo Director).
- SQL con `drop function` / `drop policy` se cancela en esta herramienta: crear con nombre nuevo o `create or replace`. `drop constraint` sí funciona.
- Llaves VAPID y de avisos viven en el vault de Supabase. No mandar el correo del Director a servicios externos sin permiso.
- Honorarios: el monto capturado por la Contadora es por quincena (nómina + viáticos); ella lo guarda y el Director lo verifica con PIN después.
- Nómina: cada pago necesita recibo timbrado y firmado + transferencia firmada (3 días). Honorarios: factura XML + recibo de pago firmado. No salen de Facturas por solicitar sin eso.
- Facturas por solicitar: solo pagos ya hechos sin factura/complemento; límite último día hábil del mes.
- Propuesta de pagos: jueves. Informe semanal: sábado. Conteo farmacia/almacén: lunes (martes si feriado).

## Tareas programadas (pg_cron, hora UTC)
`fin_avisos_0900/1300/1730`, `fin_conta_dia_2000`, `fin_generar_pendientes_0600` (cronograma contable), `fin_conteo_inventario_lunes`, `fin_nomina_docs_diario`, `fin_eval_*` (evaluación), `fin_seguimiento_perdido_1945` (reporte al Director + WhatsApp), `fin_whatsapp_contadora_0905`.

## Pendiente
- Alta de la Contadora nueva: crear usuario (provisional + PIN), dar de baja a «CONTABILIDAD TACAMBRO», correr `fin_contadora_relevo(<id nueva>)`; el arranque se crea solo (`fin_induccion_crear`).
- Twilio: capturar secretos en Supabase y probar envío.
