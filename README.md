# AKdemypro — ERP Etapa 1 para Entrenadores y Academias de Fútbol

Sistema web **mobile-first (PWA)** desarrollado con **Next.js (App Router) + TypeScript + Tailwind CSS + Supabase (PostgreSQL)**, diseñado para entrenadores independientes y academias de fútbol (clases grupales y personalizadas).

## Funcionalidades de Etapa 1
- **Centro de Mando (`Hoy`):** Alertas inmediatas de pagos semanales vencidos/de hoy con botón de WhatsApp en 1 clic, agenda del día y aviso de evaluación quincenal.
- **Asistencia en 15 segundos:** Registro rápido desde el celular por sesión (Presente / Falta / Justificado + nota).
- **Alumnos y Familias (`1 Padre → N Hijos`):** Soporte nativo para gemelos y hermanos en distintas categorías, plan semanal (grupal/personalizado/ambos) y control de uniforme.
- **Control de Pagos "Modo Perú":** Generación automática de cobros semanales, registro en 2 toques (**Yape, Plin, Efectivo, Transferencia**), foto de comprobante opcional y cobro agrupado por familia.
- **Evaluación Quincenal (Stats básicos):** 4 pilares (Técnica, Físico, Juego/Táctica, Actitud) en escala 1–10 con referencia de la quincena anterior, nota corta y enlace opcional a video.
- **Portal Web para Padres (vía WhatsApp):** Acceso cero fricción con enlace familiar + PIN de 4 dígitos (validado en servidor con cookie `HttpOnly` firmada), selector de hijos, gráfico radar de progreso, historial de asistencias, estado de pagos y datos de Yape/Plin del entrenador.
- **Preparado para Etapas 2 y 3:** Arquitectura multi-entrenador (RLS), ciclos de cobro flexibles y banderas de doble consentimiento (entrenador + tutor) para la futura vitrina de talento.

---

## Instalación y Conexión con tu Supabase Autoalojado (VPS)

### 1. Crear el esquema `bd_academia` en tu Supabase Studio
1. Abre el panel de tu Supabase autoalojado (**SQL Editor**).
2. Copia y ejecuta todo el contenido de `supabase/migrations/001_etapa1_schema.sql` (crea todas las tablas y RLS dentro del schema `bd_academia`).
3. **Paso clave en Supabase self-hosted:** asegúrate de exponer el schema `bd_academia` en PostgREST agregándolo a `PGRST_DB_SCHEMAS` en el `.env` / `docker-compose.yml` de tu VPS:
   ```env
   PGRST_DB_SCHEMAS=public,storage,graphql_public,bd_academia
   ```
   Luego reinicia el contenedor `rest` (`docker compose restart rest`).
4. Verifica en **Authentication → Providers → Email** que el inicio de sesión por Email/Password esté habilitado (para el piloto puedes desactivar *Confirm Email* para entrar de inmediato).

### 2. Configurar variables de entorno
Copia `.env.example` como `.env.local` y completa tus claves reales:

```bash
cp .env.example .env.local
```

Variables requeridas:
- `NEXT_PUBLIC_SUPABASE_URL` — URL pública de tu Supabase en tu VPS.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Clave pública `anon` de tu Supabase.
- `SUPABASE_SERVICE_ROLE_KEY` — Clave `service_role` (solo se ejecuta en el servidor de Next.js para el portal seguro de padres).
- `PORTAL_SESSION_SECRET` — Cadena aleatoria larga (mínimo 32 caracteres) para firmar la cookie de los padres.
- `NEXT_PUBLIC_APP_URL` — URL donde correrá esta web (ej. `https://app.tuacademia.pe` o `http://localhost:3000`).

### 3. Ejecutar en local o producción
```bash
npm install
npm run dev
```

Para producción (en tu VPS con PM2 o Docker):
```bash
npm run build
npm run start
```

### 4. Primer uso (Datos de prueba opcionales)
Al crear tu cuenta de entrenador y configurar tu academia (nombre, WhatsApp, Yape/Plin), en la pestaña **Horario / Más** encontrarás un botón opcional **"Cargar datos piloto de ejemplo"** que crea un escenario realista (incluyendo gemelos, hermanos, cobros semanales vencidos/hoy y evaluaciones de 2 quincenas) para probar todo en 1 minuto.
