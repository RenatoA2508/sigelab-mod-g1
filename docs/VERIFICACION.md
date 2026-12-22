# Verificación del primer incremento

17 de noviembre de 2026 · HU-01 y HU-02.

## Comprobaciones automáticas

- TypeScript estricto y ESLint.
- 30 pruebas de validación, componentes y PostgreSQL/RLS.
- Compilación de producción de React/Vite, con módulos separados.
- Dependencias de producción auditadas con npm: ninguna vulnerabilidad detectada.

Las pruebas de base de datos ejecutan las migraciones en PostgreSQL embebido con roles y políticas reales. Se reproducen además los permisos de funciones que Supabase concede por defecto.

## Integración contra el Supabase conectado

Se comprobaron mediante la API y cuentas ficticias:

1. Reconocimiento del personal autorizado.
2. Rechazo de una cuenta sin autorización.
3. Catálogo inicialmente vacío.
4. Inaccesibilidad de la función interna para el público.
5. Privacidad de una imagen cargada que aún no está vinculada a un hallazgo.
6. Rechazo de datos obligatorios vacíos en PostgreSQL.
7. Rechazo de un registro sin una imagen cargada.
8. Registro de datos públicos e internos, incluido el nombre original del archivo.
9. Reintento sin duplicación.
10. Ausencia del reportante y del nombre original del archivo en los datos públicos.
11. Inaccesibilidad de la información interna para otra cuenta.
12. Descarga real de la fotografía de un objeto disponible.
13. Recuperación del registro tras iniciar una nueva sesión.

Se preparó un objeto devuelto y se verificó que no apareciera en el catálogo disponible. Las funciones están protegidas frente al acceso anónimo. La revisión de salud de Supabase no presentó incidencias.

## Navegador

- Consulta del catálogo vacío, conectado a Supabase.
- Redirección de un visitante anónimo al acceso del personal al intentar registrar.
- Inicio de sesión de una cuenta de prueba autorizada.
- Selección de una imagen local y validación de los cuatro campos textuales vacíos.
- Registro desde la interfaz, visualización del resumen y recarga de su enlace persistente.
- Rechazo de un registro sin fotografía, conservando los cuatro campos completados.
- Catálogo con fotografías cargadas, sin el objeto devuelto ni el nombre del reportante.
- Catálogo a 390 píxeles y registro a 320 píxeles, sin desbordamiento horizontal.
- Cierre de sesión y retorno al catálogo público.

## Trazabilidad

| Criterio  | Prueba del proyecto | Comprobaciones                                             |
| --------- | ------------------- | ---------------------------------------------------------- |
| HU01-CA01 | TC-HU01             | Componentes, operación SQL, API remota y navegador         |
| HU01-CA02 | TC-HU01-02          | Validación, componente, operación SQL y navegador          |
| HU01-CA03 | TC-HU01-03          | Validación, componente, SQL/API y navegador sin fotografía |
| HU02-CA01 | TC-HU02             | Componente, consulta RLS y API remota                      |
| HU02-CA02 | TC-HU02-02          | Componente, API real y navegador                           |
| HU02-CA03 | TC-HU02-03          | PostgreSQL, API y navegador con un objeto Devuelto         |

## Limpieza de la verificación

Se retiraron los cuatro hallazgos ficticios y sus fotografías mediante Storage, y las dos cuentas temporales de acceso. La comprobación final encontró cero hallazgos, reportes, fotografías y cuentas temporales; el correo del responsable sigue autorizado y las dos migraciones siguen aplicadas.

## Verificación en GitHub

El código se subió a `main`. GitHub Actions no llegó a iniciar ningún paso: GitHub informó que la cuenta está bloqueada por un problema de facturación. La ejecución puede revisarse [aquí](https://github.com/RenatoA2508/sigelab-mod-g1/actions/runs/44100135557). Las 30 pruebas, ESLint, TypeScript, la compilación, el formato y la auditoría de producción se comprobaron localmente; esta última encontró cero vulnerabilidades.

## Límites de la entrega

La verificación corresponde al primer incremento. El frontend está preparado para ejecutarse localmente o compilarse para un hosting estático; el backend remoto y las migraciones están configurados. No se ha actualizado TestRail automáticamente.

## Verificación de HU-01 a HU-06

Entrega del 22 de diciembre de 2026. Las 55 pruebas locales cubren el flujo de recuperación mediante componentes React y PostgreSQL embebido con las migraciones y los roles del proyecto. También se ejecutaron ESLint, TypeScript, la compilación de producción y la revisión de formato. La comprobación integrada en un navegador conectado a Supabase queda pendiente para el entorno de pruebas.

| Historia | Evidencia automatizada                                                                                                                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| HU-01    | Validación del formulario, fecha automática y calendario, fotografía y rasgos privados. La consulta interna conserva la compatibilidad con los hallazgos anteriores.                                                     |
| HU-02    | Catálogo vacío y disponible, permisos de lectura pública y exclusión de devueltos.                                                                                                                                       |
| HU-03    | Filtros por descripción y lugar en PostgreSQL, búsquedas sobre más de una página y estado sin coincidencias.                                                                                                             |
| HU-04    | Ficha pública y enlace a un objeto retirado. La tabla y la búsqueda públicas solo devuelven información general.                                                                                                         |
| HU-05    | Datos obligatorios, envío desde la ficha, enlace de seguimiento en otra sesión, reintento y una sola solicitud activa. Se rechazan solicitudes nuevas tras la devolución.                                                |
| HU-06    | Acceso del personal, verificación positiva y negativa, habilitación de la entrega, nombre y foto obligatorios e idempotencia de la entrega. Los roles públicos no pueden leer los datos ni las fotografías de evidencia. |

### Recorrido reproducible para pruebas del equipo

1. Aplica las migraciones a un entorno de pruebas y abre la aplicación con la configuración de ese entorno. Sigue la sección de backend local del [README](../README.md#backend-local-opcional) si necesitas una base aislada con Docker.
2. Como personal autorizado, registra una mochila ficticia. Escribe una descripción pública, un lugar descriptivo y un rasgo privado, como iniciales dentro de un bolsillo. Usa el archivo [mochila.jpg](../tests/fixtures/mochila.jpg) como foto de prueba.
3. Abre otra sesión de navegador sin iniciar sesión. Busca por «mochila» y por el lugar, prueba una búsqueda sin resultados y abre la ficha. Comprueba que la ficha y el catálogo mantienen privados el reportante, los rasgos, el laboratorio y el horario.
4. Envía una solicitud con datos ficticios y un lugar de pérdida distinto al lugar de hallazgo. Conserva el enlace y ábrelo en otra sesión para confirmar «Pendiente de verificación». Intenta enviar una segunda solicitud para comprobar que se rechaza mientras la primera siga activa.
5. Entra como personal y abre **Solicitudes de recuperación**. Verifica que aparecen ambos lugares. Intenta rechazar con la pregunta o la respuesta vacías, luego regístralas y rechaza la primera solicitud. Verifica el resultado en su enlace privado y envía una nueva solicitud para el mismo objeto.
6. Registra la pregunta y la respuesta de la segunda solicitud y confirma la propiedad. Comprueba que se habilita **Registrar entrega**. Intenta entregarla sin fotografía, luego guarda el nombre del personal y una imagen ficticia para simular la foto de la persona junto con el objeto.
7. Recarga la solicitud como personal para comprobar que se guardaron el nombre y la foto de evidencia. Desde la sesión pública, vuelve al enlace de seguimiento y confirma «Devuelto». Actualiza el catálogo y vuelve a abrir el enlace de la ficha pública para comprobar que el objeto se retiró y que no se ofrece una nueva solicitud.

### Ajuste tras la aclaración del cliente

Pasaron 56 pruebas, ESLint, TypeScript, la compilación y la revisión de formato. Se comprobó que la solicitud rechaza un lugar de pérdida vacío y que solo el personal puede consultarlo, registrar la pregunta y la respuesta y habilitar la entrega. El enlace de seguimiento sigue devolviendo únicamente el estado y la fecha de envío. Las solicitudes ya verificadas que carecen de pregunta y respuesta deben completar la verificación antes de entregarse.
