# Continuidad del módulo de objetos perdidos

SIGELAB reúne los módulos de LABFIS. El Grupo 1 desarrolla el registro, la consulta y la recuperación de pertenencias. Las seis historias están implementadas y cuentan con pruebas locales. El [README](README.md) explica cómo levantar la aplicación, configurar el entorno de pruebas y habilitar una cuenta de personal.

## Qué construir

El [backlog completo](docs/acceptance/backlog.md) contiene los actores, criterios, escenarios Gherkin y casos de prueba para las seis [historias originales](docs/acceptance/Grupo01_SIGELAB_HistoriasUsuario.pdf). Cada criterio se identifica dentro de su historia. Por ejemplo, HU-02/CA-03 corresponde a excluir del catálogo los objetos devueltos.

| Historia           | Estado       | Resultado que se comprueba                                                                                |
| ------------------ | ------------ | --------------------------------------------------------------------------------------------------------- |
| HU-01 · Registro   | Implementada | El personal guarda un hallazgo con fotografía, lugar opcional y rasgos privados para verificar propiedad. |
| HU-02 · Catálogo   | Implementada | El visitante consulta únicamente objetos disponibles y su información pública.                            |
| HU-03 · Búsqueda   | Implementada | Se filtran los objetos disponibles por características o lugar antes de paginar.                          |
| HU-04 · Detalle    | Implementada | La ficha muestra datos públicos y advierte si el objeto ya fue retirado.                                  |
| HU-05 · Solicitud  | Implementada | El visitante envía una solicitud y consulta el estado con su enlace privado.                              |
| HU-06 · Devolución | Implementada | El personal verifica presencialmente la propiedad y registra una sola entrega con evidencia privada.      |

## Dónde continuar

- **Pantallas y permisos.** En [las rutas](src/App.tsx), `/objetos` es el catálogo público, `/objetos/:id` muestra el detalle y `/objetos/:id/recuperar` abre la solicitud. `/seguimiento` usa el código privado del enlace. `/registrar`, `/hallazgos/:id/confirmacion` y `/gestion/solicitudes` requieren autorización del personal.
- **Código.** [Objetos](src/features/objects) contiene el catálogo, la búsqueda, el detalle y el registro de hallazgos. [Recuperación](src/features/recovery) contiene la solicitud, el seguimiento y la gestión del personal. El [layout compartido](src/components/Layout.tsx) mantiene la navegación de LABFIS.
- **Persistencia.** Las [migraciones](supabase/migrations) mantienen separados el estado del objeto y el de la solicitud, y guardan el reporte interno y la evidencia de entrega fuera del catálogo. Los flujos de escritura se ejecutan mediante funciones transaccionales. Actualizar los [tipos del cliente](src/lib/database.types.ts) al cambiar el esquema o una función expuesta.
- **Verificación.** El [recorrido de prueba HU-01 a HU-06](docs/VERIFICACION.md#verificación-de-hu-01-a-hu-06) reúne los pasos para comprobar la entrega con sesiones separadas. El prototipo anterior se conserva como [referencia visual](docs/mockup/sigelab.html).

## Decisiones de negocio abiertas

- **Inventario FIS.** Completar el selector de laboratorio de HU-01 con el inventario presencial de la FIS o un listado vigente validado por LABFIS. La [ficha de continuidad del inventario](docs/acceptance/inventario-laboratorios-fis.md) reúne las fuentes y los puntos por confirmar.
- **Custodia.** La consigna menciona 30 días. Queda por definir desde qué fecha se cuentan, qué sucede al vencer y cómo afecta al catálogo y a las solicitudes activas.

## Acuerdos para la futura integración con G2

- La rama [`codex/integracion-objetos-g1-g2`](https://github.com/AnthoAl/ObjPerdidosB-G2/tree/codex/integracion-objetos-g1-g2) usa el Supabase de G2. Al portar la recuperación, vincular las solicitudes a `objetos_perdidos_b.id` y conservar el expediente, la custodia, el QR y los permisos de G2.
- Ampliar la ficha pública de G2 con descripción general, lugar y fecha del hallazgo. Mantener privadas las fotografías y los rasgos reservados. El lugar donde la persona cree que perdió el objeto se registra aparte, en la solicitud privada. El bloque de clases basta como horario del hallazgo.
- En G2, pasar el expediente a «En revisión» al aceptar una solicitud y ocultarlo del catálogo. Al rechazarla, devolver el expediente a «En custodia» para que aparezca otra vez y admita una nueva solicitud. Una entrega confirmada pasa a «Devuelto». Actualizar el estado del expediente y de la solicitud en la misma transacción.
- Trasladar la verificación presencial con pregunta distintiva y respuesta obligatorias, así como el registro del nombre del encargado, la fecha y hora de entrega y la foto privada de la persona junto al objeto.

## Cómo comprobar una entrega

1. Desde la raíz, usar la versión de Node de [.nvmrc](.nvmrc) e instalar las dependencias con `npm ci` en un clon nuevo. Seguir el [README](README.md) para elegir el backend conectado o un entorno local con Docker.
2. Ejecutar `npm run check` y `npm run format:check`. El primero ejecuta lint, Vitest y compilación. Las [pruebas de PostgreSQL](tests/database/policies.test.ts) cargan las migraciones en PGlite. La suite local puede ejecutarse sin credenciales administrativas.
3. Para cada historia nueva, comprobar el caso funcional y los escenarios alternativos de su sección del backlog. Registrar el criterio, los pasos o la prueba automatizada y el resultado observado. La [trazabilidad del primer incremento](docs/VERIFICACION.md) ofrece un ejemplo fechado.
4. Repetir HU-01 y HU-02. En una sesión de personal, registrar un hallazgo con [la foto de prueba](tests/fixtures/mochila.jpg). Desde una sesión de visitante independiente, recargar el catálogo y comprobar que aparecen el objeto y la foto, que el reportante, el laboratorio y el horario permanecen privados y que el visitante solo dispone de la consulta. Usar una base de pruebas para estas escrituras.
5. Probar el recorrido de recuperación con una sesión de visitante y otra de personal. Al entregar, actualizar la tabla de estado y enlazar la evidencia de las historias completadas. El [acta de verificación](docs/VERIFICACION.md) conserva los resultados históricos de HU-01 y HU-02.

## Material del primer incremento

- [Criterios detallados de HU-01 y HU-02](docs/acceptance/criterios.md), [escenarios de registro](docs/acceptance/HU-01.feature), [escenarios de consulta](docs/acceptance/HU-02.feature) y [casos para TestRail](docs/acceptance/casos-testrail.md).
- [Consigna y rúbrica](docs/entrega/Presentacion_final_LABFIS.md), [diapositivas](docs/entrega/grupo1_presentacion.pptx) y [guion de uso y demostración](docs/entrega/Guion_SIGELAB_Final.docx). Son materiales de la exposición del primer incremento. Para el estado técnico actual, consultar el código y ejecutar la suite.
