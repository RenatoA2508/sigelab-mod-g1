# SIGELAB · Gestión de objetos perdidos A

Aplicación del Grupo 1 para registrar, consultar y devolver objetos encontrados en LABFIS, Escuela Politécnica Nacional.

El módulo implementa las seis historias de usuario, desde el registro del hallazgo hasta la devolución. El frontend usa React, Vite y TypeScript. El backend usa Supabase Auth, Storage y PostgreSQL 17, con autorización en la base de datos.

## Continuar el desarrollo

La [guía de continuidad](AGENTS.md) identifica las historias entregadas, las pendientes, las decisiones de negocio abiertas y cómo verificar un incremento. La [especificación de HU-01 a HU-06](docs/acceptance/backlog.md) reúne los 20 criterios de aceptación, los 20 escenarios Gherkin y los seis casos funcionales. Las [historias originales del Grupo 1](docs/acceptance/Grupo01_SIGELAB_HistoriasUsuario.pdf) se incluyen como referencia.

## Iniciar la aplicación

Requisitos: Node.js 22.12 o posterior compatible; `.nvmrc` fija la versión verificada.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Abre **http://localhost:3000**. La configuración de ejemplo contiene la URL y la clave **publicable** del proyecto conectado; esa clave está diseñada para el navegador. La autorización no depende de ocultarla, sino de las políticas de PostgreSQL. Nunca pongas `service_role`, claves `sb_secret_` ni contraseñas de PostgreSQL en variables `VITE_`.

### Primer acceso del personal

1. Abre **Personal LABFIS → Es mi primer acceso**.
2. Usa el correo que el administrador habilitó y crea tu contraseña.
3. Confirma tu correo con el mensaje de Supabase.
4. Inicia sesión para registrar hallazgos.

Crear una cuenta no concede permisos por sí solo. La primera dirección indicada por el responsable del proyecto ya fue autorizada en Supabase. Su contraseña y su confirmación de correo las realiza su titular; no existen contraseñas predeterminadas en el repositorio.

Para una URL de producción, configura esa URL y sus redirecciones de confirmación en Supabase Auth antes de abrir el registro de cuentas. El desarrollo usa el puerto 3000 para coincidir con la configuración de acceso local.

## Funcionalidades

### HU-01 · Registrar un hallazgo

- Acceso reservado a personal autorizado con correo confirmado.
- Nombre del reportante, descripción general, rasgos privados, fecha, fotografía, laboratorio y horario obligatorios. Usa «Fuera de un laboratorio» para hallazgos en otros espacios y describe el sitio en el campo opcional Lugar.
- Escribe la fecha en ocho dígitos para que se agreguen las barras en `DD/MM/AAAA`, o elígela en el calendario. El formulario comprueba que exista al completarla.
- El selector incluye 11 códigos de laboratorio. Su actualización está pendiente del inventario vigente de la FIS. Las discrepancias de las fuentes y los pasos para completar el cambio están en la [corrección del inventario de laboratorios](docs/acceptance/inventario-laboratorios-fis.md).
- Los bloques de SIGELAB son 07:00–09:00, 09:00–11:00, 11:00–13:00, 14:00–16:00, 16:00–18:00, 18:00–20:00 y «Fuera de horario». Las franjas de dos horas aparecen en un ejemplo académico de la EPN y cubren el horario de atención publicado por LABFIS. [Ejemplo de horario académico](https://bibdigital.epn.edu.ec/bitstream/15000/20798/1/CD%2010322.pdf#page=71) · [Horario de atención de LABFIS](https://labfis.epn.edu.ec/index.php?Itemid=134&id=15&option=com_content&view=article)
- Errores junto a cada campo; los datos se conservan si falla la validación o la conexión.
- Fotografías JPG, PNG o WebP de hasta 10 MB. El cliente comprueba también la firma del archivo.
- Los datos públicos y el reportante interno se guardan atómicamente en PostgreSQL.
- Confirmación interna con el reportante, el laboratorio, el horario, los rasgos privados, la fotografía y el enlace al catálogo.
- El registro se conserva al recargar o abrir una nueva sesión.
- El reintento de la misma operación no duplica el hallazgo.

### HU-02 · Consultar objetos

- Catálogo público, sin necesidad de iniciar sesión.
- Información general, fecha, fotografía y lugar descriptivo cuando se indicó. El reportante, el código de laboratorio y el horario son datos internos.
- Solo aparecen objetos con estado `available`; se excluyen los devueltos también en PostgreSQL.
- Estado vacío, errores de conexión, recarga y paginación de doce objetos.
- Imágenes mediante enlaces temporales a un contenedor privado.

### HU-03 · Buscar objetos

Filtra por características, lugar descriptivo o ambos. La búsqueda por fragmentos de texto se ejecuta sobre todos los objetos disponibles antes de paginar. El formulario distingue una búsqueda sin coincidencias de un catálogo vacío.

### HU-04 · Consultar el detalle

Abre una ficha desde el título del objeto. Incluye la información pública y permite solicitar recuperación. La ficha de un objeto retirado indica que ya no está disponible.

### HU-05 · Solicitar recuperación

Solicita la recuperación sin iniciar sesión. Ingresa nombre completo, cédula de diez dígitos y el lugar, la fecha y la hora en que crees que lo perdiste. El lugar declarado es privado. Al enviar, guarda el enlace privado de seguimiento que aparece en pantalla. Solo se admite una solicitud activa por objeto. Si se rechaza, otra persona puede solicitarlo.

### HU-06 · Verificar y registrar la devolución

En **Solicitudes de recuperación**, el personal comprueba presencialmente la propiedad y registra la pregunta distintiva y la respuesta del solicitante, incluso si rechaza la solicitud. Una verificación positiva con ambos datos habilita la entrega. Guarda el nombre del personal que entrega y una fotografía de quien recibe junto con el objeto. SIGELAB registra también la cuenta que ejecutó la acción y el momento de la entrega, y retira el objeto del catálogo en la misma operación.

La regla de vencimiento de 30 días queda [pendiente de definición](AGENTS.md#decisiones-de-negocio-abiertas).

## Organización del código

```text
src/
  components/          Encabezado, estados de carga/error y fotografías
  features/auth/       Sesión, primer acceso y autorización del personal
  features/objects/    Registro, confirmación, catálogo, validación y acceso a datos
  features/recovery/   Solicitud, seguimiento y gestión de devoluciones
  lib/                 Cliente Supabase, tipos generados y errores de aplicación
supabase/
  migrations/          Esquema, funciones, permisos y políticas versionadas
  project.json         Referencia del proyecto remoto; sin credenciales privadas
tests/
  database/            Pruebas de PostgreSQL/RLS con PGlite
  fixtures/            Archivos ficticios para pruebas
docs/
  acceptance/          Historias, Gherkin y casos para TestRail
  mockup/              Referencia HTML previa al desarrollo
```

Los siguientes incrementos pueden agregar módulos en `features/` y migraciones nuevas. Las escrituras del negocio deben seguir usando funciones transaccionales con autorización en el servidor. No se deben conceder escrituras generales sobre `found_objects` para añadir una pantalla de administración.

## Base de datos y seguridad

Proyecto conectado: `bxyupmlysfgiyomnbynx` · PostgreSQL 17.

Aplica las migraciones pendientes antes de publicar o probar este frontend contra un proyecto Supabase. Las migraciones actualizan las firmas de registro, solicitud y verificación. Coordina la actualización de la base y del frontend en la misma entrega. Los registros históricos conservan sus datos. Las solicitudes verificadas antes de exigir pregunta y respuesta deben completar ambos datos antes de registrar una entrega nueva.

```sh
npx supabase login
npx supabase link --project-ref bxyupmlysfgiyomnbynx
npx supabase db push
```

`public.found_objects` contiene la información del catálogo. `private.found_object_reports` conserva el reporte interno. `private.recovery_requests` conserva los datos de la solicitud, la verificación y la entrega. `private.staff_members` mantiene la autorización administrativa por correo verificado.

- RLS está habilitado en las tablas de la aplicación.
- El esquema privado no está expuesto por la API y no concede acceso directo a clientes.
- Las funciones de registro del hallazgo, gestión de solicitudes y devolución verifican la autorización de LABFIS. El acceso público a la recuperación se limita al envío y a consultar el estado mediante el enlace privado.
- El código del enlace de seguimiento se guarda como hash. El seguimiento devuelve el estado y la fecha del envío, y mantiene reservados la cédula, los demás datos personales y la evidencia.
- El contenedor de fotos de hallazgos permite lecturas públicas de imágenes asociadas a objetos disponibles. El contenedor de evidencias de entrega queda restringido al personal autorizado.
- Los enlaces de imagen duran cinco minutos. Una URL ya emitida conserva esa vigencia aunque después cambie el estado; el catálogo se filtra con el estado actual.
- El cliente puede limpiar cargas propias sin registro, pero no puede borrar la imagen de un hallazgo guardado.

Los avisos informativos de RLS sin políticas en las tablas privadas representan una denegación intencional de todo acceso directo. Las funciones autenticadas `SECURITY DEFINER` también son intencionales: usan `search_path` vacío y comprueban el rol antes de leer o escribir. Ver [seguridad de funciones](https://supabase.com/docs/guides/database/functions) y [políticas de Storage](https://supabase.com/docs/guides/storage/security/access-control).

### Autorizar otro correo de LABFIS

Un administrador puede ejecutar esta operación desde el editor SQL de Supabase o el MCP conectado, usando parámetros o un valor validado:

```sql
insert into private.staff_members(email)
values (lower('persona@dominio.ec'))
on conflict(email) do update set active = true;
```

También existe `npm run staff:grant -- correo@dominio.ec`, que requiere `DATABASE_URL` administrativo en el entorno del proceso. Esa conexión nunca debe estar en el frontend ni en Git. Para revocar acceso, cambia `active` a `false` desde la administración.

### Backend local opcional

Con Docker y la CLI incluida:

```sh
npm run db:start
npm run db:reset
npm run db:configure
npm run dev
```

Las migraciones crean el esquema local, pero no introducen usuarios ni contraseñas por defecto. Habilita explícitamente el correo de la cuenta local de pruebas. `npm run db:configure` sustituye `.env.local` por la URL y clave públicas del backend local.

## Verificación

```sh
npm run check
npm run format:check
npm audit --omit=dev --audit-level=high
```

`check` ejecuta ESLint, pruebas de componentes/validación/PostgreSQL y la compilación de producción con TypeScript estricto. Las políticas se prueban bajo roles anónimo, autenticado sin autorización y personal autorizado, incluyendo los permisos por defecto de Supabase.

Los resultados de cada entrega y los pasos para probar el recorrido completo están en [docs/VERIFICACION.md](docs/VERIFICACION.md#verificación-de-hu-01-a-hu-06).

El script `verify:live` es una prueba de integración para un proyecto de pruebas y cuentas efímeras previamente provisionadas en `.env.e2e`. No forma parte de `check`: crea datos y necesita un conjunto inicial vacío. No se debe ejecutar sobre un proyecto con datos reales.

GitHub Actions ejecuta las comprobaciones en cada push y pull request. No necesita claves privadas ni acceso administrativo a la base de datos.

## Compilar y servir

```sh
npm run build
npm run preview
```

El resultado está en `dist/`. El hosting debe servir `index.html` como alternativa para rutas del frontend y enviar las cabeceras de seguridad incluidas en `public/_headers`. Se proporciona `_redirects` para proveedores compatibles; adapta esas reglas al hosting elegido. Vite es la herramienta de desarrollo y no debe usarse como servidor público de producción.

La tipografía Inter se distribuye con la aplicación; su licencia está en `public/inter-LICENSE.txt`. El diseño mantiene la referencia visual de SIGELAB.
