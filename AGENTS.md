# Continuidad del módulo de objetos perdidos

SIGELAB reúne los módulos de LABFIS. El Grupo 1 desarrolla el registro, la consulta y la recuperación de pertenencias. El punto de partida es el primer incremento, con registro y catálogo funcionales. El [README](README.md) explica cómo levantar la aplicación, configurar el entorno de pruebas y habilitar una cuenta de personal.

## Qué construir

El [backlog completo](docs/acceptance/backlog.md) contiene los actores, criterios, escenarios Gherkin y casos de prueba para las seis [historias originales](docs/acceptance/Grupo01_SIGELAB_HistoriasUsuario.pdf). Cada criterio se identifica dentro de su historia. Por ejemplo, HU-02/CA-03 corresponde a excluir del catálogo los objetos devueltos.

| Historia           | Estado al cierre del primer incremento | Resultado que se comprueba                                                                                                                                                             |
| ------------------ | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HU-01 · Registro   | Implementada                           | El personal autorizado guarda un hallazgo con foto, fecha, laboratorio y horario. El resumen interno persiste después de recargar.                                                     |
| HU-02 · Catálogo   | Implementada                           | El visitante consulta los objetos disponibles, ve el mensaje de catálogo vacío cuando corresponde y nunca ve al reportante.                                                            |
| HU-03 · Búsqueda   | Pendiente                              | Un estudiante o docente filtra objetos disponibles por características o lugar. Una búsqueda sin coincidencias muestra un mensaje propio.                                              |
| HU-04 · Detalle    | Pendiente                              | La ficha pública muestra información general y protege los rasgos reservados. Un enlace a un objeto retirado informa de su indisponibilidad e impide iniciar la recuperación.          |
| HU-05 · Solicitud  | Pendiente                              | La solicitud válida queda vinculada al objeto y pendiente de verificación. Los campos incompletos o un objeto devuelto impiden el registro.                                            |
| HU-06 · Devolución | Pendiente                              | El personal verifica la propiedad antes de registrar una única entrega. Una verificación negativa conserva la disponibilidad. Una devolución confirmada retira el objeto del catálogo. |

Si el próximo Sprint abarca dos historias, HU-03 y HU-04 pueden aprovechar el catálogo existente. Para completar la recuperación, HU-06 depende de las solicitudes de HU-05. Este orden es una propuesta de desarrollo.

## Dónde continuar

- **Pantallas y permisos.** En [las rutas](src/App.tsx), `/objetos` es el catálogo público y `/acceso` es la entrada del personal. `/registrar` y `/hallazgos/:id/confirmacion` requieren autorización. La confirmación incluye información interna. Para la ficha pública de HU-04, tomar como base los datos del catálogo. El [layout compartido](src/components/Layout.tsx) y los [estilos](src/styles.css) conservan la apariencia de LABFIS y distinguen la navegación del visitante y del personal.
- **Objetos.** El [acceso a datos](src/features/objects/api.ts) reúne las consultas y el registro. El [modelo](src/features/objects/model.ts) concentra las validaciones. El catálogo pagina los resultados de doce en doce. La búsqueda de HU-03 deberá encontrar coincidencias también fuera de la página visible.
- **Persistencia.** Las [migraciones](supabase/migrations) definen los estados del objeto `available` y `returned`. El catálogo público y los datos internos del reportante están separados. Actualmente no hay un flujo de entrega desde la interfaz. Mantener el estado de la solicitud distinguible del estado del objeto. Para cambios de esquema, añadir una migración y actualizar los [tipos del cliente](src/lib/database.types.ts). La autorización del personal se verifica también en la base de datos.
- **Referencias de diseño.** El [prototipo HTML](docs/mockup/sigelab.html) ilustra posibles recorridos. La aplicación y sus pruebas determinan qué recorridos funcionan actualmente. La [plantilla docente](https://github.com/RenatoA2508/labfis-plantilla/tree/73452833e1a5dbc29d24d93e15d20d4456c61091) documenta el origen de la interfaz común.

## Decisiones de negocio abiertas

La corrección del selector de laboratorio de HU-01 queda pendiente del inventario presencial de la FIS o de su validación por LABFIS. Consultar la [ficha de continuidad del inventario](docs/acceptance/inventario-laboratorios-fis.md) para recuperar las fuentes, registrar los códigos verificados y actualizar el formulario, la validación de PostgreSQL y sus pruebas.

| Tema        | Qué está definido                                                                                             | Qué queda por precisar                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Custodia    | El encargo general establece 30 días. Las seis historias entregadas no especifican el vencimiento.            | Desde qué fecha se cuentan, qué ocurre al vencer y cómo afecta al catálogo y a las solicitudes abiertas.                       |
| Solicitudes | HU-05 exige validar los campos obligatorios y consultar el estado de la solicitud.                            | Qué campos son obligatorios, cómo accede el solicitante a su estado y cómo se tratan varias solicitudes sobre un mismo objeto. |
| Propiedad   | HU-04 reserva rasgos específicos para la verificación. HU-06 exige comparar la información antes de entregar. | Dónde y cuándo se recogen los rasgos reservados y qué evidencia conserva LABFIS de la entrega.                                 |

El backlog identifica los estados propuestos y otros supuestos de sus criterios. La fotografía obligatoria y la exclusión de objetos devueltos ya forman parte del primer incremento. Cuando LABFIS precise una regla pendiente, registrar la decisión junto a la historia y su escenario de aceptación.

## Cómo comprobar una entrega

1. Desde la raíz, usar la versión de Node de [.nvmrc](.nvmrc) e instalar las dependencias con `npm ci` en un clon nuevo. Seguir el [README](README.md) para elegir el backend conectado o un entorno local con Docker.
2. Ejecutar `npm run check` y `npm run format:check`. El primero ejecuta lint, Vitest y compilación. Las [pruebas de PostgreSQL](tests/database/policies.test.ts) cargan las migraciones en PGlite. La suite local puede ejecutarse sin credenciales administrativas.
3. Para cada historia nueva, comprobar el caso funcional y los escenarios alternativos de su sección del backlog. Registrar el criterio, los pasos o la prueba automatizada y el resultado observado. La [trazabilidad del primer incremento](docs/VERIFICACION.md) ofrece un ejemplo fechado.
4. Repetir HU-01 y HU-02. En una sesión de personal, registrar un hallazgo con [la foto de prueba](tests/fixtures/mochila.jpg). Desde una sesión de visitante independiente, recargar el catálogo y comprobar que aparecen el objeto y la foto, que el reportante, el laboratorio y el horario permanecen privados y que el visitante solo dispone de la consulta. Usar una base de pruebas para estas escrituras.
5. Al entregar, actualizar la tabla de estado y enlazar la evidencia de las historias completadas. El [acta de verificación](docs/VERIFICACION.md) conserva los resultados históricos de HU-01 y HU-02.

## Material del primer incremento

- [Criterios detallados de HU-01 y HU-02](docs/acceptance/criterios.md), [escenarios de registro](docs/acceptance/HU-01.feature), [escenarios de consulta](docs/acceptance/HU-02.feature) y [casos para TestRail](docs/acceptance/casos-testrail.md).
- [Consigna y rúbrica](docs/entrega/Presentacion_final_LABFIS.md), [diapositivas](docs/entrega/grupo1_presentacion.pptx) y [guion de uso y demostración](docs/entrega/Guion_SIGELAB_Final.docx). Son materiales de la exposición del primer incremento. Para el estado técnico actual, consultar el código y ejecutar la suite.
