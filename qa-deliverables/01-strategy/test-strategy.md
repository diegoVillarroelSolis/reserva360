# Estrategia integral de pruebas - Reserva360

## 1. Proposito y objetivos de calidad

Esta estrategia define como validar Reserva360, una aplicacion academica distribuida compuesta por un frontend estatico, un Gateway y dos APIs Express. La estrategia cubre el enunciado formal ubicado en `docs/Enunciado_Proyecto_Final_Reserva360.docx` y el codigo real del repositorio.

Objetivos de calidad:

1. Confirmar que las reservas validas alteran disponibilidad y registro de forma consistente.
2. Prevenir incompatibilidades entre Booking API e Inventory API.
3. Validar los flujos principales desde la interfaz.
4. Medir estabilidad y capacidad bajo carga acotada de laboratorio.
5. Detectar fallos de dependencia sin confirmar reservas falsas.
6. Bloquear entregas mediante gates reproducibles en CI/CD.

La prioridad sigue la criticidad del flujo de reserva, la exposicion de datos inmemoria y el riesgo de reservas inconsistentes. Los resultados no demostraran ISO ni otro cumplimiento normativo no solicitado por el enunciado.

## 2. Contexto y arquitectura

Componentes verificados:

| Componente | Evidencia en repositorio | Puerto |
|---|---|---|
| Frontend/Gateway | `public/index.html`, `public/app.js`, `src/gateway.js` | 3000 |
| Inventory API | `src/inventory.js` | 4001 |
| Booking API | `src/booking.js` | 4002 |
| Orquestador local | `src/dev.js` inicia los tres procesos | N/A |

Dependencias criticas:

- El navegador depende del Gateway.
- El Gateway sirve el frontend y enruta `/api/inventory/*` e `/api/bookings/*`.
- Booking API depende de Inventory API en `GET /rooms/:id/availability` y `POST /rooms/:id/reserve`.
- Los datos son en memoria y se reinician al reiniciar los procesos.
- No existe autenticacion, persistencia, cola ni base de datos en el codigo entregado.

## 3. Alcance

### Dentro de alcance

- Estado inicial: R101 y R102 disponibles; R103 no disponible.
- Consulta de habitaciones y disponibilidad.
- Validacion y confirmacion de reservas.
- Propagacion controlada de errores 400, 404, 409 y 503.
- Efectos posteriores de una reserva: disponibilidad y listado.
- Independencia y reproducibilidad de las pruebas.
- Integracion real entre Booking API e Inventory API.
- Compatibilidad del contrato del consumidor Booking API con el proveedor Inventory API.
- Ejecucion del flujo completo a traves del Gateway y UI.
- Rendimiento con escenarios smoke, load, stress y pico o soak.
- Resiliencia acotada ante caida de Inventory API y recuperacion posterior.
- Automatizacion de Quality Gates en GitHub Actions.

### Fuera de alcance

- Desarrollo de nuevas funciones de negocio.
- Persistencia real o migraciones.
- Autenticacion, autorizacion o gestion de usuarios porque no existen en el codigo base.
- Pruebas contra servicios productivos o datos reales.
- Garantizar cargas reales mas alla de los objetivos academicos declarados.
- Despliegue a un ambiente demostracion, porque es opcional y requiere aprobacion.
- Modificar la arquitectura para crear servicios o endpoints no previstos.

## 4. Riesgos y priorizacion

La prioridad usa la escala Critica/Alta/Media/Baja y combina impacto probable con posibilidad de provocar una reserva inconsistente o impedir la entrega.

| ID | Modo de falla | Probabilidad | Impacto | Prioridad | Mitigacion | Verificacion |
|---|---|---|---|---|---|---|
| R-01 | Inventory falla y se confirma una reserva falsa o se pierde consistencia | Media | Alto | Critica | Validar errores de disponibilidad/reserva y bloquear la confirmacion | Integracion 503 y resiliencia |
| R-02 | Dos solicitudes reservan la misma habitacion | Media | Alto | Critica | Reinicio aislado y prueba de doble intento | Integracion adicional y UI cuando sea estable |
| R-03 | Cambios incompatibles alteran metodos, rutas o respuestas | Media | Alto | Alta | Pact consumer/provider con schemas y estados de respuesta | Contratos y provider verification |
| R-04 | Datos residuales hacen fallar suites entre ejecuciones | Alta | Alto | Critica | Reiniciar los procesos antes de suites aisladas | Integracion/UI y hooks CI |
| R-05 | UI permite o muestra una disponibilidad obsoleta | Media | Medio | Alta | Actualizar habitaciones y reservas despues de confirmar | Cinco escenarios UI |
| R-06 | Validacion frontend/backend diverge | Media | Medio | Alta | Mantener casos identicos y verificar codigo real | Integracion de payload y UI invalida |
| R-07 | El pipeline usa scripts inexistentes o no bloquea fallos | Alta | Alto | Critica | Leer package.json y scripts reales; gates obligatorios | Ejecucion local y workflow |
| R-08 | Pruebas k6 alteran datos o terceros | Baja | Alto | Alta | Ejecutar solo localhost/local aislado y no productivo | Revision de URL y carga maxima |
| R-09 | Umbrales no representan el laboratorio | Media | Medio | Media | Declarar supuestos y medir entorno real | Reporte k6 y analisis |
| R-10 | Selectores o esperas generan pruebas fragiles | Alta | Medio | Alta | Usar rol/label/text/test-id y autoesperas | Revision Playwright y regresion |
| R-11 | Fallos parciales del Gateway no se detectan | Media | Medio | Media | Verificar `/api/health` y dependencia hacia los servicios | Health e integracion/resiliencia |

## 5. Estrategia por nivel de prueba

### 5.1 Pruebas unitarias

**Que se valida:**
- Validacion de payload en Booking API.
- Reglas locales como noches entre 1 y 30 y nombre no vacio.
- Busqueda y estados de habitaciones en Inventory API.
- Construccion de errores de respuesta.

**Por que es necesario:**
- Son rapidas y permiten localizar fallos de reglas pequenas sin iniciar toda la infraestructura.

**Escenarios:**
- Nombre vacio, entero/decimal/noches fuera de rango y habitacion ausente.
- Room existente, inexistente, disponible y no disponible.
- Normalizacion del nombre.

**Herramienta propuesta:**
- Jest o Vitest, seleccionables antes de implementacion; no hay framework de unidad actualmente.

**Criterio de aceptacion:**
- Los casos unitarios deben pasar y verificar resultados observables.
- No se presenta como sustituto de integracion, contrato o UI.
- La asignacion no exige un numero minimo de unitarias.

### 5.2 Pruebas de integracion

**Que se valida:**
- Colaboracion real entre Booking API e Inventory API.
- Secuencia disponibilidad -> reserva -> confirmacion.
- Propagacion de 400, 404, 409 y 503.
- Ausencia de reserva confirmada tras fallos.

**Por que es necesario:**
- Detecta fallos de comportamiento entre servicios que contratos aislados no prueban.
- Verifica que una dependencia real afecta correctamente el flujo.

**Escenarios minimos obligatorios:**
1. Reserva exitosa: consulta disponibilidad, reserva R101/R102 y crea una reserva `CONFIRMED`.
2. Habitacion no disponible: rechaza R103 sin crear reserva confirmada.
3. Habitacion inexistente: devuelve 404 y `ROOM_NOT_FOUND` de forma controlada.
4. Datos invalidos: devuelve 400 `VALIDATION_ERROR` sin invocar innecesariamente el inventario.
5. Fallo de Inventory: devuelve 503 `INVENTORY_SERVICE_UNAVAILABLE` y no crea reserva confirmada.

**Caso adicional recomendado:**
- Doble intento sobre la misma habitacion: el segundo intento debe recibir 409 y no generar reservas inconsistentes.

**Herramienta propuesta:**
- Jest/Vitest mas Supertest u el cliente HTTP disponible tecnicamente.

**Criterio de aceptacion:**
- Al menos cinco pruebas automatizadas diferenciadas.
- Todas deben iniciar/usar los servicios reales o dependencias controladas justificadas.
- Deben contener aserciones sobre HTTP, cuerpo de respuesta y efecto observable.
- No son simples pruebas de disponibilidad o llamadas sin validacion.

### 5.3 Contract testing

**Que se valida:**
- Compatibilidad entre el consumidor Booking API y el proveedor Inventory API.
- Metodos, rutas, parametros, estructura de request/response, HTTP status y campos obligatorios.

**Por que es necesario:**
- Evita que cambios del proveedor rompan Booking API aunque las integraciones locales no hayan sido ejecutadas.

**Escenarios minimos obligatorios:**
1. Disponibilidad exitosa 200.
2. Habitacion inexistente 404 con estructura de error.
3. Habitacion no disponible o conflicto 409.
4. Solicitud de reserva exitosa 200.
5. Respuesta de error del proveedor y estructura estable.

**Herramienta propuesta:**
- Pact, como lo exige el enunciado.

**Criterio de aceptacion:**
- Al menos cinco interacciones verificables.
- Consumer tests generan pact.
- Provider verification ejecuta el pact contra el proveedor real o aislado.
- Contract testing se mantiene distinto de integracion: compatibilidad de interfaz versus comportamiento de colaboracion.

### 5.4 Pruebas UI/E2E

**Que se valida:**
- Carga del frontend y el estado operativo.
- Habitaciones disponibles/no disponibles.
- Reserva valida y confirmacion.
- Validacion comprensible.
- Actualizacion de disponibilidad y listado.

**Por que es necesario:**
- Comprueba la experiencia completa desde el navegador a traves del Gateway y las APIs.

**Escenarios minimos obligatorios:**
1. Carga y presentacion de habitaciones disponibles.
2. R103 no disponible no puede seleccionarse.
3. Usuario completa una reserva valida y recibe confirmacion.
4. Solicitud invalida/incompleta muestra validacion comprensible.
5. Tras confirmar, la habitacion deja de aparecer disponible y la reserva aparece en el listado.

**Herramienta propuesta:**
- Playwright.

**Criterio de aceptacion:**
- Al menos cinco flujos end-to-end con aserciones verificables.
- Selectores por rol, label, texto o test-id; no XPath.
- Autoesperas de Playwright; sin sleeps fijos.
- Datos sinteticos y reinicio antes de cada prueba que consume disponibilidad.

### 5.5 Pruebas de rendimiento

**Que se valida:**
- Funcionamiento basico con smoke.
- Estabilidad con carga esperada.
- Degradacion y limite aproximado con stress.
- Recuperacion ante pico o acumulacion con spike o soak.
- Endpoints representativos de consulta y reserva.

**Por que es necesario:**
- La aplicacion debe medir latencia, fallos y capacidad bajo carga sin asumir que requisitos funcionales implican rendimiento.

**Escenarios obligatorios:**
- Smoke: 1 VU durante 1 minuto.
- Load: ramp-up hasta 20 VUs durante 5-8 minutos.
- Stress: incrementos hasta 40-60 VUs durante 8-10 minutos.
- Spike o soak: pico a 40 VUs en 3-5 minutos o 10 VUs sostenidos 15 minutos.

Los valores son referencias del enunciado y deben ajustarse a la capacidad del equipo y ambiente. El laboratorio debe declarar el hardware y la carga efectiva antes de interpretar resultados.

**Herramienta propuesta:**
- k6.

**Thresholds iniciales:**
- `http_req_failed < 1%` en el escenario load.
- p95 de consultas GET menor a 800 ms.
- p95 del flujo de reserva menor a 1500 ms.
- Smoke debe pasar el threshold obligatorio del pipeline.

La justificacion tecnica es que son objetivos academicos iniciales, no SLA productivos. Cualquier incumplimiento se debe clasificar entre error funcional, saturacion o limitacion del entorno.

**Metricas obligatorias:**
- `http_req_duration`
- `http_req_failed`
- `http_reqs`
- `checks`
- Consultas y reservas medidas por separado cuando la configuracion k6 lo permita.

**Criterio de aceptacion:**
- Cuatro escenarios diferenciados.
- Thresholds visibles en codigo y resultados.
- Informe con graficas/resumen, cuellos de botella y recomendaciones.
- No carga compartida ni productiva.

### 5.6 Pruebas de resiliencia

**Que se valida:**
- Booking responde 503 si Inventory esta detenido o no responde.
- No se crea reserva confirmada durante la falla.
- Recuperacion permite una nueva reserva despues de restablecer Inventory.
- Health de los servicios refleja estado disponible o no disponible segun corresponda.

**Por que es necesario:**
- El flujo principal tiene una dependencia sin persistencia ni mecanismo de recuperacion avanzado.

**Herramienta propuesta:**
- Proceso de pruebas controlado con Node y assertions de la suite de integracion, evitando modificaciones permanentes.

**Criterio de aceptacion:**
- Falla acotada y reversible.
- Sin carga masiva ni reinicios impredecibles.
- Evidencia antes/durante/despues de la recuperacion.
- No se modifica codigo de negocio para provocar fallos artificiales.

### 5.7 Pruebas de seguridad

**Que se valida en el alcance existente:**
- Inputs invalidos no producen confirmaciones.
- Errores no exponen stack traces ni credenciales.
- IDs usados en rutas se manejan sin interpolacion insegura; el codigo ya usa `encodeURIComponent`.

**Por que es necesario:**
- Identifica fallos basicos sin asumir controles inexistentes.

**Herramientas propuestas:**
- Aserciones de API, revision de dependencias npm y escaneo basico si el equipo decide habilitarlo.

**Criterio de aceptacion:**
- Sin datos reales ni secretos.
- Sin afirmacion de autenticacion o autorizacion inexistente.
- Defectos relevantes se reportan como riesgo abierto.

El enunciado no define tests de seguridad obligatorios ni minimo de casos.

## 6. Datos, ambientes y aislamiento

### Datos de prueba

- Usar nombres sinteticos como Ana Perez u valores equivalentes.
- Usar R101 y R102 como disponibles segun el estado inicial.
- Usar R103 como no disponible.
- Los IDs de habitaciones e reservas son controlados por el estado de memoria.
- No usar datos personales reales ni secretos.

### Ambiente

- Node.js 20 o superior.
- Inventory en 4001.
- Booking en 4002.
- Gateway y UI en 3000.
- Ambiente local o laboratorio aislado.

### Isolation

- Reiniciar `npm start` antes de pruebas que consuman disponibilidad.
- Ejecutar pruebas que modifican habitacion de manera secuencial si comparten proceso.
- Preferir R101 para la reserva de ejemplo y R103 para conflictos.
- Detener Inventory solo en escenarios resilientes controlados.
- Restaurar el estado mediante reinicio de procesos al terminar.
- No ejecutar k6 destructivo contra ambientes compartidos.

## 7. Matriz de cobertura

| Requisitos | Riesgo principal | Nivel | Artefacto objetivo | Evidencia |
|---|---|---|---|---|
| RF-02, RF-10, RN-03 | R-04, R-05 | UI | Suite Playwright >=5 | Estado inicial visible y UI operativa |
| RF-03, RN-03 | R-05 | UI | Escenario Playwright | R103 no seleccionable |
| RF-04, RF-09, RN-01 | R-01, R-02, R-04 | Integracion + UI | Integracion/Supertest y Playwright | 201 CONFIRMED, disponibilidad false y reserva listada |
| RF-05, RN-01, RN-02 | R-01, R-03 | Integracion + contrato | Caso 409/Pact | No disponible y estructura 409 |
| RF-06, RN-01, RN-02 | R-03 | Integracion + contrato | Caso 404/Pact | ROOM_NOT_FOUND propagado |
| RF-07, RN-01 | R-06 | Integracion/unitario | Caso 400 | VALIDATION_ERROR y sin reserva |
| RF-08, RN-01 | R-01 | Integracion/resiliencia | Caso 503 | Falla controlada y ninguna confirmacion |
| RF-11, RN-08 | R-04 | Todas | README y hooks | Reinicio reproducible |
| RN-01 | R-01, R-02, R-03 | Integracion | >=5 pruebas | Suite PASS con aserciones reales |
| RN-02 | R-03 | Contrato | >=5 interacciones Pact | Consumer pact + provider verification |
| RN-03 | R-05, R-10 | UI | >=5 escenarios | Suite Playwright estable |
| RN-04, RN-05 | R-08, R-09 | Rendimiento | k6 con 4 escenarios | Metricas, thresholds e informe |
| RN-06, RN-07 | R-07 | CI/CD | Workflow GitHub Actions | Gates bloquean fallos |
| RN-08, RN-09 | R-07 | Estrategia/entregables | Trazabilidad y reporte final | Cobertura completa |
| RN-10 | R-08 | Rendimiento/resiliencia | Configuracion local | Evidencia sin carga productiva |
| RN-11 | R-07 | CI/CD | package scripts/workflow | Node 20 y npm lock reproducible |

## 8. Criterios de entrada y salida

### Entrada

- Node.js 20 o superior disponible.
- Dependencias instaladas con el package-lock.
- Los tres servicios se pueden iniciar y responder health.
- Los endpoints usados son los existentes en el codigo.
- Datos de prueba definidos como sinteticos.
- Ambiente aislado confirmado.

### Suspension

- Un servicio no inicia o no puede alcanzar su dependencia.
- Los datos residuales impiden distinguir resultados.
- Un cambio modifica endpoints no cubiertos por los contratos aprobados.
- k6 se intentaria ejecutar contra un ambiente compartido o productivo.

### Reanudacion

- Servicios reiniciados y health verificados.
- Datos restaurados.
- Contrato o suite corregida segun el comportamiento real.
- Ambiente local confirmado.

### Salida

- Las suites obligatorias alcanzan 100% de los casos minimos especificados.
- No quedan defectos Criticos o Altos sin resolver o aprobacion documentada.
- Cobertura de requisitos obligatorios completa.
- Contratos consumer/provider pasan.
- UI contiene al menos cinco flujos verificables.
- k6 contiene cuatro escenarios y resultados interpretados.
- Pipeline bloquea fallos obligatorios.
- Evidencias y README son reproducibles.

## 9. Severidad y gestion de defectos

| Severidad | Definicion |
|---|---|
| Critica | Confirma o crea reservas inconsistentes, rompe integracion principal o permite entrega insegura |
| Alta | Bloquea reserva, UI critica, contrato o pipeline obligatorio |
| Media | Funcionalidad degradada con workaround o validacion incompleta |
| Baja | Problema cosmético o mejora sin impacto en flujo principal |

Todo defecto debe registrar requisito, riesgo, nivel, reproduccion, resultado esperado/observado y evidencia.

## 10. Politica de regresion

- Toda modificacion en Booking API ejecuta integracion y contrato.
- Toda modificacion en Inventory API ejecuta provider verification e integracion.
- Toda modificacion en Gateway/UI ejecuta UI y prueba de rutas.
- Pull requests ejecutan integracion, contratos, UI y smoke k6.
- Main ejecuta las suites de PR y puede ejecutar load bajo demanda o programacion.
- Stress, spike o soak no son obligatorios en cada PR y se ejecutan bajo demanda.
- Cambios repetidos sobre la misma ruta vuelven a ejecutar los escenarios asociados.

## 11. Quality Gates

Gates obligatorios propuestos:

| Gate | Criterio | Accion |
|---|---|---|
| G1 Integracion | Cinco o mas pruebas obligatorias pasan | Bloquea PR |
| G2 Contrato | Cinco o mas interacciones Pact pasan verificacion | Bloquea PR |
| G3 UI | Cinco o mas escenarios Playwright pasan | Bloquea PR |
| G4 Smoke k6 | Smoke pasa sin defectos funcionales ni threshold incumplido | Bloquea PR |
| G5 Build/setup | Dependencias instalan con package-lock y Node 20 | Bloquea PR |
| G6 Evidencia | Reportes y logs publicados como artifacts | Bloquea PR si no son reproducibles |

Los gates no sustituyen una revision humana de defectos Criticos/Altos ni aprobacion de despliegue.

## 12. Metricas

- Cobertura de requisitos: requisitos obligatorios con evidencia / requisitos obligatorios totales.
- Cobertura de riesgos: riesgos con al menos una verificacion / riesgos totales.
- Pass rate por suite: pruebas pasadas / pruebas ejecutadas.
- Defectos escapados: defectos encontrados posteriormente con su nivel.
- Integracion: status HTTP, preservacion de error y ausencia de confirmacion falsa.
- Contrato: interacciones verificadas y verificacion provider exitosa.
- UI: flujos completados sin esperas fijas.
- Rendimiento: p50/p95/p99 cuando k6 los reporte, `http_req_failed`, `http_reqs`, `checks`, latencia de GET y reserva.
- Resiliencia: tiempo hasta recuperacion y reservas creadas durante falla.
- CI: ejecuciones exitosas/fallidas y disponibilidad de artifacts.

## 13. Supuestos

- Pact sera tecnicamente apropiado para los contratos porque el enunciado lo permite.
- Jest/Vitest y Supertest son alternativas a seleccionar segun disponibilidad y mantenibilidad.
- Playwright sera usado para UI cuando el equipo confirma instalacion.
- k6 sera instalado o ejecutado por el workflow.
- Las cargas se ajustaran al hardware real antes de ejecutar stress/spike/soak.
- El repositorio Git no fue identificado como repositorio por el entorno actual.

## 14. Preguntas abiertas

- OPEN QUESTION: cual framework de unit/integration sera agregado al proyecto.
- OPEN QUESTION: cual rama sera considerada main para los triggers del pipeline.
- OPEN QUESTION: cuales versiones exactas de Playwright, Pact y k6 usara el equipo.
- OPEN QUESTION: los umbrales finales del laboratorio, separados de los umbrales iniciales del enunciado.
- OPEN QUESTION: si existe un ambiente demostracion y su aprobacion de despliegue.
- OPEN QUESTION: como reiniciara CI los procesos de memoria entre suites UI e integracion.
