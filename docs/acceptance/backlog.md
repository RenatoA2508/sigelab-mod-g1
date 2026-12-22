# SIGELAB — Criterios de aceptación y casos de prueba

- **Grupo:** 01
- **Módulo:** Gestión de objetos perdidos A
- **Proyecto:** SIGELAB / LABFIS
- **Cobertura:** 6 historias de usuario, 20 criterios de aceptación, 20 escenarios Gherkin y 6 casos de prueba funcionales.

## Objetivo

Consolidar los criterios de aceptación de las historias de usuario actualizadas y un caso de prueba **positivo (happy path)** por historia, con campos compatibles con la plantilla **Test Case (Text)** de TestRail: _Preconditions_, _Steps_ y _Expected Result_.

> **Alcance de la entrega:** HU-01 a HU-06. Queda pendiente definir la política de custodia de 30 días y completar el inventario de laboratorios con el levantamiento de la FIS.

---

## HU-01 — Registrar objetos encontrados

**Historia:** Como personal encargado de LABFIS, quiero registrar los objetos encontrados en los laboratorios, incluyendo nombre de la persona que lo reportó, descripción del objeto, fotografía, lugar y fecha del hallazgo, para facilitar su identificación y posterior recuperación por parte de sus propietarios.

Queda pendiente completar el selector con el [inventario vigente de laboratorios FIS](inventario-laboratorios-fis.md).

### Criterios de aceptación

- **CA-01:** El encargado puede registrar un objeto con reportante, descripción general, rasgos privados, fotografía, fecha, laboratorio y horario. Lugar admite una descripción opcional. El laboratorio y el horario se muestran en la confirmación del personal.
- **CA-02:** No se guarda el registro si faltan campos obligatorios.
- **CA-03:** No se guarda el registro si no se adjunta la fotografía requerida.

### Escenarios Gherkin

```gherkin
# language: es
Característica: Registrar objetos encontrados

  Escenario: Registro exitoso
    Dado que el encargado de LABFIS está en el formulario de registro
    Cuando ingresa reportante, descripción general, rasgos privados, fotografía, fecha, laboratorio y horario
    Y escribe la fecha en ocho dígitos con barras automáticas o la elige en el calendario
    Y confirma el registro
    Entonces el sistema guarda el objeto
    Y muestra una confirmación de registro exitoso

  Escenario: Campos obligatorios incompletos
    Dado que el encargado está en el formulario de registro
    Cuando intenta guardar un objeto con campos obligatorios vacíos
    Entonces el sistema identifica los campos faltantes
    Y no guarda el registro

  Escenario: Fotografía no adjuntada
    Dado que el encargado ha ingresado los demás datos del objeto
    Cuando intenta guardar sin adjuntar una fotografía
    Entonces el sistema solicita la fotografía
    Y no registra el objeto
```

### Caso de prueba TC-HU01 — Registro exitoso de un objeto encontrado

**Tipo:** Funcional · **Prioridad:** Alta

**Preconditions**

- El personal de LABFIS inició sesión y tiene permisos de registro.
- Dispone de los datos y la fotografía del objeto.
- **Datos de prueba:** reportante Juan Pérez; objeto mochila negra; rasgo privado iniciales en el bolsillo interior; archivo `mochila.jpg`; lugar Segunda fila; fecha 09/11/2026; laboratorio E20/P3/E003; horario 07:00–09:00.

**Steps**

1. Abrir el formulario de registro de objetos encontrados.
2. Ingresar los datos de prueba. Para la fecha, escribir 09112026 y comprobar que se muestra 09/11/2026.
3. Confirmar el registro.
4. Consultar el objeto recién registrado.

**Expected Result**

- SIGELAB guarda el objeto y muestra confirmación de registro exitoso.
- El personal puede consultar el laboratorio y el horario registrados en la confirmación. El objeto aparece disponible en el catálogo público.

---

## HU-02 — Consultar objetos encontrados

**Historia:** Como estudiante o docente, quiero consultar los objetos encontrados que han sido registrados en LABFIS, para identificar si alguno corresponde a una pertenencia que he extraviado.

### Criterios de aceptación

- **CA-01:** Se muestra el listado de objetos disponibles para recuperación.
- **CA-02:** Si no hay objetos disponibles, se informa al usuario.
- **CA-03:** Los objetos devueltos no se presentan como disponibles.

### Escenarios Gherkin

```gherkin
# language: es
Característica: Consultar objetos encontrados

  Escenario: Consulta con objetos disponibles
    Dado que existen objetos encontrados disponibles en LABFIS
    Cuando un estudiante o docente abre la sección de objetos encontrados
    Entonces el sistema muestra el listado con información general de cada objeto

  Escenario: Consulta sin objetos disponibles
    Dado que no hay objetos disponibles para recuperación
    Cuando un estudiante o docente abre la sección de objetos encontrados
    Entonces el sistema informa que no hay objetos disponibles
    Y presenta el listado vacío

  Escenario: Objetos ya devueltos
    Dado que existen objetos previamente devueltos
    Cuando un estudiante o docente consulta los objetos disponibles
    Entonces los objetos devueltos no aparecen como disponibles para recuperación
```

### Caso de prueba TC-HU02 — Consulta exitosa de objetos encontrados

**Tipo:** Funcional · **Prioridad:** Alta

**Preconditions**

- SIGELAB está disponible.
- Existen objetos registrados, incluido al menos uno disponible para recuperación y otro ya devuelto.

**Steps**

1. Acceder a SIGELAB como estudiante o docente.
2. Abrir la sección de objetos encontrados.
3. Revisar el listado y la información general.
4. Verificar que el objeto devuelto no figure como disponible.

**Expected Result**

- Se muestra el listado de objetos disponibles, con información general para su identificación.
- Los objetos devueltos no aparecen como disponibles para recuperación.

---

## HU-03 — Buscar objetos por sus características

**Historia:** Como estudiante o docente, quiero buscar objetos encontrados según sus características o el lugar donde fueron hallados, para localizar más fácilmente una pertenencia perdida.

### Criterios de aceptación

- **CA-01:** Es posible buscar por características del objeto.
- **CA-02:** Es posible buscar por lugar del hallazgo.
- **CA-03:** Se informa cuando no existen coincidencias.

### Escenarios Gherkin

```gherkin
# language: es
Característica: Buscar objetos por características o lugar

  Escenario: Búsqueda por características
    Dado que existen objetos disponibles con diferentes características
    Cuando un estudiante o docente busca por una característica
    Entonces el sistema muestra los objetos que coinciden con la búsqueda

  Escenario: Búsqueda por lugar
    Dado que existen objetos encontrados en distintos laboratorios
    Cuando un estudiante o docente escribe un lugar descriptivo del hallazgo
    Entonces el sistema muestra los objetos disponibles encontrados allí

  Escenario: Búsqueda sin coincidencias
    Dado que el usuario está en la sección de búsqueda
    Cuando busca una característica o lugar sin resultados
    Entonces el sistema informa que no encontró coincidencias
    Y muestra el listado de resultados vacío
```

### Caso de prueba TC-HU03 — Búsqueda exitosa por características

**Tipo:** Funcional · **Prioridad:** Alta

**Preconditions**

- SIGELAB está disponible.
- Hay una mochila registrada y disponible, además de objetos que no coinciden con esa característica.
- **Dato de prueba:** término de búsqueda `mochila`.

**Steps**

1. Acceder como estudiante o docente y abrir el buscador de objetos.
2. Escribir `mochila` en el campo de características.
3. Ejecutar la búsqueda.
4. Revisar los resultados.

**Expected Result**

- Aparecen los objetos disponibles que coinciden con `mochila`.
- No aparecen objetos que no cumplan el criterio indicado.

---

## HU-04 — Consultar los detalles de un objeto

**Historia:** Como estudiante o docente, quiero visualizar la información genérica no detallada de un objeto encontrado, para determinar si coincide con la pertenencia que estoy buscando.

### Criterios de aceptación

- **CA-01:** La consulta muestra información general del objeto.
- **CA-02:** La ficha pública protege los rasgos privados ingresados en el registro y los datos personales del reportante.
- **CA-03:** Se informa cuando el objeto ya no está disponible.

### Escenarios Gherkin

```gherkin
# language: es
Característica: Consultar información general de un objeto

  Escenario: Consulta de información general
    Dado que existe un objeto encontrado registrado
    Cuando un estudiante o docente selecciona el objeto
    Entonces el sistema muestra su descripción general
    Y ofrece información para identificar una posible coincidencia

  Escenario: Protección de información reservada
    Dado que el objeto tiene características reservadas para verificar la propiedad
    Cuando un estudiante o docente consulta el objeto
    Entonces el sistema oculta esas características específicas
    Y no muestra los datos personales de quien reportó el hallazgo

  Escenario: Objeto no disponible
    Dado que un objeto ya no está disponible para recuperación
    Cuando un usuario intenta consultar un enlace anterior de ese objeto
    Entonces el sistema informa que ya no está disponible
    Y no permite iniciar una solicitud de recuperación
```

### Caso de prueba TC-HU04 — Consulta de información general de un objeto

**Tipo:** Funcional · **Prioridad:** Alta

**Preconditions**

- SIGELAB está disponible.
- Existe una mochila negra registrada con datos generales y características reservadas para verificar propiedad.
- **Dato de prueba reservado:** inscripción con iniciales en el interior de la mochila.

**Steps**

1. Acceder como estudiante o docente al listado de objetos encontrados.
2. Seleccionar la mochila negra.
3. Revisar la información mostrada.
4. Verificar que no se revele la inscripción interior ni información personal de quien reportó el objeto.

**Expected Result**

- Se presenta información general para identificar una posible pertenencia.
- No se muestran características reservadas ni datos personales del reportante.

---

## HU-05 — Solicitar la recuperación de un objeto

**Historia:** Como estudiante o docente que ha identificado una posible pertenencia, quiero solicitar su recuperación mediante SIGELAB, para iniciar el proceso de devolución del objeto.

### Criterios de aceptación

- **CA-01:** Se puede enviar una solicitud de recuperación de un objeto disponible.
- **CA-02:** Se validan nombre completo, cédula de diez dígitos y lugar, fecha y hora aproximados de pérdida. El lugar declarado se guarda como dato privado de la solicitud, separado del lugar del hallazgo.
- **CA-03:** No se permiten solicitudes sobre objetos ya devueltos.
- **CA-04:** La solicitud queda pendiente de verificación y recibe un enlace privado de seguimiento. Se admite una solicitud activa por objeto. Una solicitud rechazada libera el objeto para recibir otra.

### Escenarios Gherkin

```gherkin
# language: es
Característica: Solicitar recuperación de un objeto

  Escenario: Solicitud exitosa
    Dado que un usuario identifica un objeto disponible que podría pertenecerle
    Cuando completa los datos requeridos y envía la solicitud
    Entonces el sistema registra la solicitud vinculada al objeto
    Y confirma su recepción con un enlace privado
    Y la deja pendiente de verificación

  Escenario: Solicitud incompleta
    Dado que el usuario está en el formulario de recuperación
    Cuando intenta enviar una solicitud con campos obligatorios vacíos
    Entonces el sistema señala los campos faltantes
    Y no registra la solicitud

  Escenario: Objeto ya devuelto
    Dado que un objeto ya fue devuelto
    Cuando el usuario intenta solicitar su recuperación
    Entonces el sistema indica que no está disponible
    Y no registra la solicitud

  Escenario: Solicitud no equivale a devolución
    Dado que el usuario envió correctamente una solicitud de recuperación
    Cuando el sistema registra la solicitud
    Entonces la solicitud queda pendiente de verificación
    Y el objeto sigue disponible en el catálogo
    Y una segunda solicitud se rechaza mientras la primera esté activa
```

### Caso de prueba TC-HU05 — Solicitud exitosa de recuperación

**Tipo:** Funcional · **Prioridad:** Alta

**Preconditions**

- SIGELAB está disponible.
- El estudiante o docente identificó una posible pertenencia que continúa disponible.
- Dispone de nombre completo, cédula y una estimación de lugar, fecha y hora de pérdida.

**Steps**

1. Acceder como estudiante o docente y seleccionar el objeto.
2. Elegir «Solicitar recuperación».
3. Completar los campos obligatorios del formulario.
4. Enviar la solicitud.
5. Guardar el enlace privado y abrirlo en otra sesión para consultar su estado.

**Expected Result**

- La solicitud se registra asociada al objeto y se muestra una confirmación.
- La solicitud queda «Pendiente de verificación» y el objeto aún no figura como «Devuelto».

---

## HU-06 — Verificar y realizar la devolución de un objeto

**Historia:** Como personal encargado de LABFIS, quiero verificar que una persona sea la propietaria legítima de un objeto reclamado y registrar su devolución, para garantizar que la pertenencia sea entregada a quien corresponde.

### Criterios de aceptación

- **CA-01:** El encargado verifica presencialmente la identidad y el conocimiento de los rasgos del objeto. Registra la pregunta distintiva y la respuesta del solicitante para ambos resultados.
- **CA-02:** La entrega requiere una verificación positiva documentada, el nombre del personal que entrega y una foto privada de la persona con el objeto. Se guarda la fecha, hora y cuenta que registra la entrega.
- **CA-03:** No se autoriza la devolución si no se acredita la propiedad.
- **CA-04:** No se permite registrar una segunda devolución del mismo objeto.

### Escenarios Gherkin

```gherkin
# language: es
Característica: Verificar propiedad y devolver un objeto

  Escenario: Verificación exitosa
    Dado que hay una solicitud pendiente y el encargado tiene los datos del objeto
    Cuando comprueba presencialmente la identidad y compara lo descrito con el objeto y sus rasgos privados
    Entonces el sistema permite confirmar la propiedad
    Y habilita el registro de devolución

  Escenario: Devolución exitosa
    Dado que el encargado confirmó la propiedad del solicitante
    Cuando confirma la entrega con su nombre y la fotografía de la persona con el objeto
    Entonces el sistema registra la devolución
    Y cambia el estado a Devuelto
    Y deja de ofrecer el objeto para nuevas solicitudes

  Escenario: Verificación fallida
    Dado que existe una solicitud pendiente de verificación
    Cuando el encargado determina que no se acreditó la propiedad
    Entonces el sistema permite registrar un resultado negativo
    Y no autoriza la devolución
    Y permite que otra persona solicite el objeto

  Escenario: Devolución duplicada
    Dado que un objeto ya tiene una devolución registrada
    Cuando el encargado intenta registrar otra devolución del mismo objeto
    Entonces el sistema informa que ya fue devuelto
    Y rechaza el segundo registro
```

### Caso de prueba TC-HU06 — Verificación y devolución exitosa

**Tipo:** Funcional · **Prioridad:** Alta

**Preconditions**

- El encargado de LABFIS inició sesión y tiene permisos de verificación y devolución.
- Existe una solicitud pendiente y el objeto reclamado está disponible.
- El solicitante dispone de información suficiente para acreditar su propiedad.

**Steps**

1. Acceder a las solicitudes de recuperación pendientes.
2. Seleccionar la solicitud y consultar las características del objeto.
3. Comprobar personalmente su identidad y pedirle que describa el objeto. Comparar su respuesta con los rasgos privados.
4. Registrar la pregunta y la respuesta. Confirmar que el solicitante es propietario legítimo.
5. Registrar la entrega con el nombre del personal y la fotografía de la persona con el objeto.
6. Consultar el estado desde el enlace privado y comprobar que el objeto desapareció del catálogo.

**Expected Result**

- El sistema habilita el registro de devolución tras la verificación positiva.
- La devolución queda registrada y el estado pasa a «Devuelto».
- El objeto deja de estar disponible para nuevas solicitudes de recuperación.

---

## Matriz de trazabilidad

| Historia  | Funcionalidad                      | Criterios de aceptación | Escenarios Gherkin | Caso de prueba | Tipo de prueba |
| --------- | ---------------------------------- | ----------------------: | -----------------: | -------------- | -------------- |
| HU-01     | Registrar objetos encontrados      |                       3 |                  3 | TC-HU01        | Positiva       |
| HU-02     | Consultar objetos encontrados      |                       3 |                  3 | TC-HU02        | Positiva       |
| HU-03     | Buscar por características o lugar |                       3 |                  3 | TC-HU03        | Positiva       |
| HU-04     | Consultar información general      |                       3 |                  3 | TC-HU04        | Positiva       |
| HU-05     | Solicitar recuperación             |                       4 |                  4 | TC-HU05        | Positiva       |
| HU-06     | Verificar propiedad y devolver     |                       4 |                  4 | TC-HU06        | Positiva       |
| **Total** |                                    |                  **20** |             **20** | **6 casos**    |                |

**Uso en TestRail:** Crear un caso por cada identificador `TC-HUXX` en la plantilla **Test Case (Text)** y copiar las secciones **Preconditions**, **Steps** y **Expected Result** en los campos correspondientes. Los identificadores anteriores son referencias internas; TestRail asigna el ID definitivo.

**Cobertura:** Los casos de prueba seleccionados validan un flujo exitoso por historia. Los escenarios alternativos y negativos están especificados en los criterios Gherkin, pero no tienen un caso de prueba independiente en este documento.
