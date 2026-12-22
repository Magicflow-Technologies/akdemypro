# Análisis y Definición — Etapa 1 (ERP / Plataforma para Entrenadores y Academias de Fútbol)

> **Estado:** En fase de análisis y descubrimiento (sin código todavía).  
> **Mercado inicial:** Perú (entrenador piloto independiente).  
> **Visión a largo plazo:** Evolucionar de un sistema operativo simple para entrenadores independientes a un ecosistema SaaS con biblioteca metodológica (pública/privada) y vitrina verificada de talento (scouting).

---

## 1. Visión del Proyecto por Etapas

1. **Etapa 1 — Sistema Operativo del Entrenador (MVP Real):**
   Resolver el caos diario (hojas impresas, olvidos de cobro, mensajes repetitivos) para un entrenador independiente con clases grupales y personalizadas, integrando control de alumnos, pagos, stats básicos y un portal web para padres vía WhatsApp.
2. **Etapa 2 — SaaS Multi-Entrenador + Biblioteca Metodológica:**
   Abrir el sistema a otros entrenadores/academias y habilitar un repositorio **privado y público** de estrategias, ejercicios, rutinas aplicadas y resultados observables.
3. **Etapa 3 — Vitrina de Talento (Scouting / Mercado Verificado):**
   Permitir que cada entrenador (con consentimiento explícito del tutor/jugador) publique perfiles destacados al mercado (clubes, ojeadores, becas), respaldados por un **historial real y verificable** de evolución y asistencias.
4. **Etapa 4 — Ecosistema y Escala:**
   Suscripciones para clubes/scouts, marketplace de rutinas/programas entre entrenadores y herramientas asistidas por IA (resúmenes automáticos o evaluación estandarizada).

---

## 2. Panorama del Mercado y Diferenciador

El mercado actual está dividido en **4 silos** que no conectan el ciclo completo, y menos adaptados a la realidad de Latinoamérica:

| Categoría | Referentes en el mercado | Fortaleza | Brecha frente a nuestra propuesta |
| :--- | :--- | :--- | :--- |
| **Entrenadores privados (1 a 1)** | CoachIQ, Upper Hand | Agenda, paquetes y cobros automáticos con tarjeta. | Enfoque EE. UU., costo alto en USD, sin biblioteca abierta ni vitrina de scouting. |
| **Gestión de academias** | 360Player, FutbolCore, PlayMetrics, DeporteApp, AKDEMIApp, Stratega, ClubPayHub, Golgorio | Fichas, asistencia móvil, cuotas mensuales y portal de padres. | Son islas cerradas; asumen cuotas mensuales de club y pasarelas tradicionales. |
| **Tácticas y rutinas** | TacticalPad (`tp.zone`), YouCoach, The Coaching Manual, SoccerTutor | Pizarras 2D/3D y librerías enormes de ejercicios. | No gestionan el negocio diario ni cobranza de un profesor independiente. |
| **Vitrina y scouting** | Tonsser, aiScout, Hudl / Wyscout | Exposición de jugadores, tests por video/IA y datos pro. | Hudl/Wyscout es inaccesible en fútbol base; Tonsser depende de datos auto-reportados por el jugador (menor credibilidad). |

### Ventaja Diferenciadora
En lugar de pedirle al jugador que "se autoevalúe" en una red social, los datos nacen del **trabajo real del entrenador semana a semana**. Cuando el jugador salga a la futura vitrina (Etapa 3), tendrá un **historial verificado con continuidad y aval del entrenador**. En Etapa 1, además, el foco en **WhatsApp + Yape/Plin/Efectivo + experiencia visual para padres** resuelve el contexto real de Perú/LatAm.

---

## 3. Hallazgos de la Entrevista con el Entrenador Piloto

### Radiografía actual
* **Volumen:** ~15 alumnos en total (~6 niños y ~9 adolescentes).
* **Casos familiares reales:** Incluye **dos gemelos** y **dos hermanos en distintas categorías**.
* **Tipo de entrenamiento:** General básico por ahora (incluyendo al arquero en las sesiones generales).
* **Canal principal con padres:** En persona y **WhatsApp** (a veces solicitan videos).
* **Herramientas actuales:** Hoja impresa improvisada para asistencia y horarios; evaluaciones llevadas mentalmente; videos publicados en redes sociales personales y guardados en la memoria interna del celular.

### Reglas de negocio y dolores reales detectados
1. **Dolor #1 — Cobros semanales olvidados:** El cobro es por **pack semanal** (no mensual). Los padres saben su día de pago, pero algunos se retrasan y al profesor se le olvida cobrarles.
2. **Regla de faltas simple:** Si el alumno falta, la clase se pierde (horario muy ajustado para recuperar).
3. **Conceptos de cobro:**
   * **Sí cobra:** Pack semanal + **Uniforme** (cobro puntual).
   * **No cobra (por ahora):** Matrícula ni alquiler de cancha aparte.
   * **Métodos de pago:** Efectivo, **Yape, Plin**, transferencia.
4. **Ritmo realista de evaluación:** Registrar progreso cada **2 semanas (quincenal)**.
5. **Validación futura (Etapas 2 y 3):**
   * Ya genera y guarda videos de entrenamientos (encaja con el portal de padres y la futura biblioteca de rutinas).
   * Sus ~9 adolescentes están en formación hoy y próximamente buscarán probarse en clubes (candidatos ideales para estrenar historiales verificados en Etapa 3).

---

## 4. Mapa Funcional Exacto — Etapa 1 (MVP)

Diseñado bajo dos principios: **100% móvil y operable con una mano para el entrenador en cancha** (4 pestañas inferiores) y **cero fricción vía WhatsApp para los padres**.

### 4.1. Pantallas del Entrenador (Mobile-First)

#### Pestaña 1: `Hoy` (Centro de mando)
* **Tarjeta de Alertas de Pago (Dolor #1):** Muestra pagos que **vencen hoy** y **atrasados** (alumno/familia, monto, días de atraso) con 2 botones por fila: `Cobrar` (2 toques) y `WhatsApp` (recordatorio prearmado).
* **Mis Clases de Hoy:** Lista cronológica de bloques grupales y personalizados del día. Al tocar una clase abre directo `Tomar Asistencia`.
* **Banner Quincenal (cada 15 días):** Aviso suave (*"Evaluación quincenal activa: X de 15 alumnos evaluados"*) con acceso directo a los pendientes.

#### Pestaña 2: `Alumnos` (Directorio + Familias)
* Buscador rápido + filtros: `Todos` | `Niños` | `Adolescentes` | `Personalizados` | `Con deuda`.
* **Botón `+ Nuevo Alumno` (Inscripción en 1 pantalla):**
  * Jugador: foto, nombre, fecha nacimiento, categoría, posición habitual, pierna hábil, talla de uniforme.
  * Familia/Tutor: **asociar a tutor existente** (clave para gemelos y hermanos) o crear tutor nuevo (nombre + WhatsApp).
  * Plan: Grupal / Personalizado / Ambos + monto semanal + **día fijo de pago** + horarios asignados + solicitud de uniforme.
* **Ficha 360° del Jugador (4 sub-pestañas):**
  * *Resumen:* datos, familia, horario, botón `Enviar portal por WhatsApp`.
  * *Asistencia:* calendario simple de asistencias y faltas.
  * *Pagos:* historial semanal, estado de uniforme y botón `+ Registrar Pago`.
  * *Progreso:* historial de evaluaciones quincenales y botón `+ Evaluar Quincena`.

#### Pestaña 3: `Pagos` (Control de Caja Semanal)
* Resumen semanal (3 indicadores): **Cobrado esta semana** | **Por cobrar** | **Atrasado**.
* Lista ordenada por urgencia: Atrasados (rojo) → Vencen hoy (amarillo) → Al día (verde).
* Vista agrupada por **Familia** (switch opcional) para cobrar a padres con hermanos/gemelos en un solo movimiento.
* **Modal `+ Registrar Pago` (2 toques):** Concepto (`Pack Semanal` o `Uniforme`), monto prellenado, método (`Yape` / `Plin` / `Efectivo` / `Transferencia`) y foto opcional del comprobante/captura.

#### Pestaña 4: `Horario / Más`
* **Horario semanal limpio (Lunes a Domingo):** Reemplaza la hoja impresa y deja ver huecos libres para nuevas clases personalizadas.
* **Perfil de la Academia / Profe:** Nombre, logo, WhatsApp, número de **Yape/Plin** y nombre del titular (se muestra en el portal de padres y recordatorios).

#### Pantallas operativas rápidas
* **`Tomar Asistencia` (15 segundos):** Lista de alumnos de esa sesión con interruptor `Asistió / Faltó` + nota breve opcional (ej. molestia física).
* **`Evaluación Quincenal` (1 minuto por alumno):**
  * 4 deslizadores (1 a 10): **Técnica**, **Físico**, **Juego/Táctica** y **Actitud/Disciplina** (mostrando la nota anterior como referencia).
  * Nota corta (máx. 200 caracteres): mejora lograda y foco de la siguiente quincena.
  * Enlace de video opcional (Reel/TikTok/YouTube/Drive).
  * Al guardar, ofrece el botón `Enviar reporte por WhatsApp al padre`.

---

### 4.2. Pantallas del Padre / Familia (Portal Web Cero Fricción)

Sin descarga de app ni contraseñas complejas; se abre directo desde WhatsApp.

* **Pantalla A — Acceso Rápido (3 segundos):** Logo/nombre de la academia + **PIN familiar de 4 dígitos** (por defecto últimos 4 dígitos del celular del tutor o PIN asignado) con sesión recordada en el navegador.
* **Pantalla B — Portal Familiar (una sola vista desplazable):**
  * **Selector de hijo arriba** (visible si tiene 2+ hijos, ej. gemelos o hermanos): `[ Hijo 1 ] [ Hijo 2 ]`.
  * **Bloque 1 — Tarjeta del Jugador:** Foto, nombre, categoría, posición, % asistencia del mes.
  * **Bloque 2 — Progreso Deportivo:** Gráfico radar de los 4 pilares, comparativa contra la quincena anterior (ej. `Técnica: 7 -> 8`), comentario del profe y selector de quincenas previas.
  * **Bloque 3 — Videos / Momentos** *(si el profe enlazó clips)*: Tarjetas limpias para ver los videos del entrenamiento.
  * **Bloque 4 — Horario y Asistencia:** Días/horas fijos y registro visual de las últimas 4 semanas.
  * **Bloque 5 — Pagos y Uniforme:** Estado en grande (`Al día` / `Pago pendiente`), historial de pagos recientes, estado del uniforme y **Caja de Pago Fácil** (número Yape/Plin, titular, botón `Copiar número` y botón `Enviar comprobante por WhatsApp`).

---

### 4.3. Flujos de WhatsApp (Costo S/ 0 en Etapa 1)

Sin API paga ni bots en Etapa 1: enlaces profundos (`wa.me/51...`) con texto prearmado listos para enviar en 1 clic desde el WhatsApp personal del profe:

| Momento | Disparador | Contenido del mensaje prearmado |
| :--- | :--- | :--- |
| **1. Bienvenida / Inscripción** | Al registrar alumno/familia | Enlace del portal familiar + PIN de 4 dígitos + confirmación de días de clase y pago. |
| **2. Recordatorio de pago** | Botón `WhatsApp` en alertas o pagos | Saludo cordial + nombre del alumno + semana pendiente + monto + número Yape/Plin del profe. |
| **3. Reporte quincenal listo** | Al guardar una evaluación | Aviso de que ya está disponible el reporte de progreso (y video si aplica) + enlace directo al portal. |

*(Flujo inverso: el padre paga por Yape/Plin y toca `Enviar comprobante por WhatsApp` desde su portal → el profe recibe la captura y marca `Pagado` en 2 toques).*

---

## 5. Modelo Conceptual de Datos (Supabase) — Listo para Etapas 2 y 3

Estructura base para Etapa 1 que permite escalar a SaaS multi-entrenador (Etapa 2) y vitrina de scouting (Etapa 3) sin reconstruir la base de datos:

| Entidad (Tabla) | Qué guarda en Etapa 1 | Cómo prepara Etapas 2 y 3 |
| :--- | :--- | :--- |
| **`academies` / `coaches`** | Datos del profe, academia, logo, WhatsApp, Yape/Plin. | **Multi-tenant desde día 1:** aislamiento por entrenador mediante RLS en Supabase. |
| **`guardians`** (Tutores) | Nombre, WhatsApp, `access_token`, `pin_hash`. | Soporta 1 padre con N hijos y gestión de consentimientos legales. |
| **`players`** (Jugadores) | Datos personales, foto, fecha nac., categoría, posición, pierna hábil, talla uniforme, `academy_id`. | Campos reservados (inactivos en Etapa 1): `scouting_opt_in_coach`, `scouting_consent_guardian`, `is_public_showcase`. |
| **`guardian_players`** | Relación N:M entre tutores y jugadores (parentesco). | Permite acceso a mamá y papá por separado, o que un adulto sea su propio tutor. |
| **`enrollments`** (Planes) | Modalidad (`group`/`private`), ciclo (`weekly`, preparado para `biweekly`/`monthly`/`session_pack`), monto, día de pago, estado uniforme. | Soporta pack semanal del piloto y otros esquemas de futuros entrenadores. |
| **`sessions` y `attendance`** | Sesiones programadas y asistencia (`present`/`absent`/`excused`) + nota breve. | En **Etapa 2** enlaza cada sesión con una `routine_id` aplicada ese día. |
| **`payment_charges` y `payments`** | Semanas por cobrar (vencimiento, estado) y pagos reales (monto, concepto `weekly_pack`/`uniform`, método `yape`/`plin`/`cash`/`transfer`, URL comprobante). | Evita cobros duplicados y soporta pagos parciales o agrupados por familia. |
| **`evaluations`** (Stats quincenales) | Fecha, 4 puntajes (1–10), nota del profe, link de video opcional, `coach_id`. | Historial **fechado y verificable** que mide progreso (Etapa 1), efectividad de rutinas (Etapa 2) y avala el perfil de scouting (Etapa 3). |

*Extensión futura limpia:* En **Etapa 2** se añaden `routines` (visibilidad `private`/`public`, etiquetas, video) y `session_routines`. En **Etapa 3** se habilita la vista pública `showcase_profiles` restringida por doble consentimiento (entrenador + tutor) y reglas de privacidad para menores.

---

## 6. Viabilidad, Modelo de Precios y Estrategia de Crecimiento (Perú)

### 6.1. Viabilidad y Unit Economics
* **Mercado accesible:** Miles de entrenadores independientes y academias pequeñas en Lima y provincias (canchas sintéticas, parques, escuelas de verano/permanentes) que hoy operan en papel y WhatsApp.
* **Retorno evidente para el entrenador:** Con packs semanales de S/ 40–60, **recuperar 1 solo cobro olvidado al mes** paga por completo la suscripción del software.
* **Infraestructura ligera (alto margen >90%):** Usando Supabase (plan gratuito/Pro) y videos mediante enlaces externos, soportar 30–50 academias cuesta entre **\$0 y \$25 USD/mes (~S/ 95)**, haciendo el SaaS rentable desde los primeros 3–4 clientes pagos.
* **Cobro local sin fricción:** Para los primeros 50 clientes, aceptar pagos de suscripción por **Yape / Plin / transferencia** además de tarjeta.

### 6.2. Escalera de Planes Sugerida (Perú)

| Plan | Precio sugerido | Público objetivo | Propuesta de valor |
| :--- | :--- | :--- | :--- |
| **Semilla (Gratis)** | **S/ 0 / mes** | Entrenadores iniciales (hasta **12–15 alumnos**) | Operación básica + portal de padres con firma discreta *"Impulsado por [TuMarca]"* (motor viral). *(Piloto actual: Plan Pro fundador gratis).* |
| **Profe Pro** | **S/ 39 / mes** *(S/ 390/año)* | Entrenador consolidado (**16 a 50 alumnos**) | Logo propio, evaluaciones ilimitadas, recordatorios WhatsApp, tarjetas descargables de progreso, biblioteca privada de rutinas (Etapa 2). |
| **Academia** | **S/ 99 / mes** *(S/ 990/año)* | Escuelas (**51 a 150 alumnos**, **2 a 5 entrenadores**) | Múltiples profes en paralelo, caja consolidada para el director, categorías ilimitadas. |

* **Hito 30 clientes pagos (20 Pro + 10 Academias):** ~**S/ 1,770/mes** (~1,200 jugadores activos).
* **Hito 50 clientes pagos (30 Pro + 20 Academias):** ~**S/ 3,150/mes** (~2,000–2,500 jugadores activos → masa crítica real para lanzar la **Etapa 3: Vitrina/Scouting** dirigida a clubes/scouts a S/ 199–499/mes).

### 6.3. Plan de Crecimiento (De 1 Piloto a 20–50 Entrenadores)
1. **De 1 a 10 entrenadores (Boca a boca en cancha + Onboarding llave en mano):** Pedir al piloto presentaciones por WhatsApp a 3–5 colegas (canchas compartidas, ESEFUL, cursos FPF) y cargarles personalmente sus primeros 10–15 alumnos para eliminar la fricción inicial.
2. **De 10 a 25 entrenadores (Loop viral de padres + Contenido orgánico):** Botón en el portal de padres para descargar una **tarjeta vertical de progreso** lista para Estados de WhatsApp/Stories + videos cortos reales en TikTok/Reels mostrando el antes/después del control de cobros y reportes.
3. **De 25 a 50+ entrenadores (Visitas a complejos sintéticos + Estacionalidad):** Demos presenciales de 2 minutos en complejos de canchas sintéticas y campañas fuertes en temporadas pico en Perú (**Dic–Feb: vacaciones de verano** y **Mar–Abr: inicio escolar**).

### 6.4. Secuencia Saludable de Lanzamiento
* **Meses 1–3:** Solo Etapa 1 (1 piloto → primeros 10 entrenadores). Prioridad total: retención semanal sin volver al papel.
* **Meses 4–6:** Escalar a 20–50 entrenadores + activar **Etapa 2 (Biblioteca de rutinas/videos pública y privada)**.
* **Mes 7+ (>300–500 juveniles con historial de 3–6+ meses):** Activar **Etapa 3 (Vitrina/Scouting con doble consentimiento profe + padre)**.

---

## 7. Plan de Prueba Piloto de 4 Semanas y Criterios de Éxito

### 7.1. Acuerdo de Piloto Fundador (Día 0)
* **Lo que recibe el entrenador:** Plan Pro Fundador gratis + carga inicial hecha por nosotros (sus 15 alumnos, familias con gemelos/hermanos, horarios y estado de pagos actuales).
* **Compromiso del entrenador:** Usar el sistema 4 semanas seguidas (dejando la hoja impresa desde la semana 2), dedicar 10 minutos cada domingo a dar feedback real y enviar el portal por WhatsApp a los padres en Semana 2 y Semana 4.

### 7.2. Cronograma Semana a Semana
* **Semana 1 — Encendido y Dolor #1 (Horario + Asistencia + Pagos semanales):** Sin evaluaciones ni padres todavía; validar que tomar asistencia en cancha y cobrar/recordar por WhatsApp sea rápido y claro.
* **Semana 2 — Evaluación #1 + Estreno del Portal de Padres:** Registrar los 4 pilares + nota corta (+ links de video opcionales) y compartir el portal familiar por WhatsApp, validando el caso de gemelos/hermanos y la facilidad del PIN.
* **Semana 3 — Operación autónoma:** El profe opera toda la semana sin empujes externos (incluyendo registrar un alumno nuevo si llega) para comprobar que no vuelve al papel.
* **Semana 4 — Evaluación #2 (Evolución comparada) + Cierre:** Los padres ven por primera vez la comparación real (Quincena 1 vs. Quincena 2). Si cumple los criterios de éxito, solicitar presentaciones por WhatsApp a 3 colegas entrenadores.

### 7.3. Semáforo de Luz Verde (Meta: cumplir al menos 4 de 5 antes de escalar)

| Criterio | Meta mínima de éxito | Señal de alerta si no se cumple |
| :--- | :--- | :--- |
| **Uso real en cancha** | **≥ 85%** de sesiones del mes registradas en la app. | Demasiados clics o lentitud al usarla desde el celular. |
| **Cobros semanales** | **0 cobros olvidados** en semanas 2, 3 y 4. | Falta claridad en alertas de `Hoy` o en pagos parciales/familiares. |
| **Agilidad al evaluar** | 15 evaluaciones quincenales en **≤ 20–25 min totales**. | El formulario pide demasiados campos; simplificar. |
| **Adopción de padres** | **≥ 70%** de familias (~9–10+) abren el portal sin soporte técnico. | Fricción en el acceso con PIN o mensaje de WhatsApp poco atractivo. |
| **Prueba de valor** | El profe recomienda activamente el sistema a **2–3 colegas**. | Aún no se percibe como herramienta indispensable. |

---

## 8. Stack Técnico Definido (Pensado para Etapas 1 → 4)

* **Lenguaje principal:** **TypeScript** (un solo lenguaje para frontend, backend/API, Edge Functions y futuro salto a app móvil nativa con React Native / Expo).
* **Framework Web (Full-Stack):** **Next.js (App Router)** — ideal por rendimiento móvil, renderizado en servidor (SSR) para la futura vitrina pública con SEO y generación de vistas previas (Open Graph) al compartir links por WhatsApp.
* **Estilos y UI Mobile-First:** **Tailwind CSS** + soporte **PWA** (para que el entrenador instale el acceso directo en su celular como una app nativa sin pasar por tiendas en Etapa 1).
* **Base de Datos, Auth y Storage:** **Supabase (PostgreSQL)** — aislamiento multi-entrenador mediante Row Level Security (RLS), almacenamiento liviano de fotos/comprobantes y tipado automático con TypeScript.
* **Gráficos de Progreso (Stats):** Librería ligera de gráficos en React (ej. Recharts) para el radar de 4 pilares y evolución quincenal.
* **Hosting Etapa 1:** Vercel / Cloudflare + Supabase Free Tier (**\$0/mes** durante piloto y primeros entrenadores).
* **Futuro opcional (Etapa 4 — IA):** Microservicio independiente en Python solo si se integra análisis automatizado de video; el núcleo web/SaaS permanece limpio en TypeScript.

---

## 9. Estado del Análisis de Etapa 1

- [x] **Entrevista con entrenador piloto** y validación de reglas reales.
- [x] **Mapa funcional exacto de Etapa 1** (pantallas profe/padre, flujos WhatsApp y modelo conceptual de datos).
- [x] **Viabilidad y modelo de precios/crecimiento en Perú** (de 1 entrenador piloto a 20–50 entrenadores).
- [x] **Plan de prueba piloto de 4 semanas** y definición de criterios de éxito antes de escalar.
- [x] **Definición de Stack Técnico** (TypeScript + Next.js + Tailwind CSS + Supabase).
