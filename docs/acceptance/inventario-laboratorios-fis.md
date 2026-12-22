# HU-01 · Corrección pendiente del inventario de laboratorios FIS

Revisión de fuentes públicas del 21 de diciembre de 2026. El selector de SIGELAB admite 11 códigos físicos y la opción «Fuera de un laboratorio». Faltan laboratorios. La lista definitiva queda pendiente del recorrido presencial o de un inventario vigente validado por LABFIS.

## Hallazgos para el recorrido

| Espacio                                         | Evidencia y dato por verificar                                                                                                                                                                                                                                                                                                                                     |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Beta                                            | La ficha de docencia lo ubica bajo tercer piso, pero le asigna `E20/P5/E004`, que también aparece para Pi. El diseño curricular asocia Beta a `E20/P4/E010`, código que docencia asigna a Tau. Confirmar el código físico vigente de Beta, Pi y Tau. [Docencia FIS][docencia] · [Diseño curricular, tabla 6][curriculo]                                            |
| Gamma, Kappa, Lambda, Sigma y Épsilon           | Las dos fuentes coinciden respectivamente en `E20/P3/E003`, `E20/P3/E004`, `E20/P3/E005`, `E20/P3/E008` y `E20/P3/E009`. Revisar su rótulo y uso actual. [Docencia FIS][docencia] · [Diseño curricular, tabla 6][curriculo]                                                                                                                                        |
| Delta                                           | La ficha de docencia y la de LABFIS usan `E20/P3/E010`. El diseño curricular lo asocia a `E20/P4/E008` y un horario antiguo clasifica este segundo código como aula. Confirmar qué espacio está operativo como laboratorio. [Docencia FIS][docencia] · [Ficha de Delta][delta] · [Diseño curricular, tabla 6][curriculo] · [Horario histórico FET, figura 30][fet] |
| Rho, Chi y Omega                                | Docencia publica respectivamente `E20/P4/E001`, `E20/P5/E002` y `E20/P5/E003`. El horario histórico clasifica el espacio de Chi como aula. Confirmar el uso actual y el código de cada uno. [Docencia FIS][docencia] · [Horario histórico FET, figura 30][fet]                                                                                                     |
| LASINAC                                         | La ficha FIS indica edificio 20, cuarto piso, aula 407. El horario histórico lo asocia a `E20/P4/E004-L`. Confirmar el código actual y la relación entre el código académico y el número de puerta. [Ficha de LASINAC][lasinac] · [Horario histórico FET, figura 30][fet]                                                                                          |
| Smart Lab                                       | La ficha FIS indica edificio 20, cuarto piso, aula 408. El horario histórico muestra «I. SmartC» asociado a `E20/P4/E007-L`. Confirmar si es el mismo laboratorio y su código vigente. [Ficha de Smart Lab][smart] · [Horario histórico FET, figura 30][fet]                                                                                                       |
| FabLab                                          | La ficha de la FIS ubica el laboratorio en el subsuelo del edificio 20, en Gestión de Transferencia Tecnológica. Recoger su código de espacio. [Ficha de FabLab][fablab]                                                                                                                                                                                           |
| ADA, ADN-Software, Alan Turing, LudoLab y LAPDI | Figuran en el directorio de investigación de la FIS. Confirmar qué espacios físicos ocupan, si comparten sala y qué código corresponde a cada una. [Directorio de investigación FIS][investigacion]                                                                                                                                                                |

Un comunicado de la FIS de julio de 2023 menciona siete laboratorios en el tercer piso. Sirve de referencia para revisar ese piso, junto con los seis códigos distintos de tercer piso que actualmente ofrece el selector. La guía académica de la EPN explica los segmentos del código y remite al sistema académico para consultar el aula de cada clase. [Comunicado de repotenciación][comunicado] · [Guía de aulas y horarios EPN][guia]

## Datos que debe entregar el levantamiento

1. Recorrer los espacios de la FIS por piso, incluido el subsuelo, y cotejar el listado con LABFIS. Acordar qué laboratorios de docencia e investigación están dentro del alcance del registro de hallazgos y si hay espacios adicionales fuera del edificio 20.
2. Registrar una fila por espacio físico. Si varios laboratorios comparten sala, indicarlo en la misma fila. Anotar el código con barras tal como lo confirme LABFIS o el sistema académico, además del número de puerta si es distinto. Confirmar especialmente el código de Beta y las discrepancias de la tabla.
3. Guardar aquí las filas confirmadas y la fecha del levantamiento, o enlazar el inventario entregado por LABFIS. Marcar cuáles son los espacios vigentes para altas nuevas e identificar los códigos anteriores que ya se usaron en hallazgos.

| Código confirmado | Edificio y piso | Número o rótulo de puerta | Nombre(s) y uso | Vigente e incluido en SIGELAB | Fecha y evidencia |
| ----------------- | --------------- | ------------------------- | --------------- | ----------------------------- | ----------------- |
|                   |                 |                           |                 |                               |                   |

## Implementación cuando esté disponible el inventario

1. Actualizar `LABORATORY_CODES` en [model.ts](../../src/features/objects/model.ts). Este arreglo alimenta el selector de [RegisterPage.tsx](../../src/features/objects/RegisterPage.tsx) y la validación del formulario. Incluir todos los códigos vigentes y conservar la opción «Fuera de un laboratorio».
2. Añadir una migración en [supabase/migrations](../../supabase/migrations) que actualice la validación de `private.found_object_reports.found_laboratory` y mantenga la misma lista de códigos para los registros nuevos. La [migración inicial](../../supabase/migrations/20261221234842_add_found_object_lab_and_time.sql) define la restricción actual. Si cambia un código ya usado, preservar los valores persistidos y su consulta interna al actualizar lo que admite el registro nuevo.
3. Revisar las pruebas de [formulario](../../src/features/objects/RegisterPage.test.tsx) y [PostgreSQL](../../tests/database/policies.test.ts). Si el inventario incluye `E20/P3/E001`, cambiar el caso que hoy lo usa como código rechazado. Comprobar que un laboratorio incorporado aparece en el selector y se guarda, que un código ajeno al inventario se rechaza y que laboratorio y horario siguen siendo datos internos. Ejecutar `npm run check` y `npm run format:check`.
4. Actualizar la nota de inventario en el [README](../../README.md) y el estado pendiente en [AGENTS.md](../../AGENTS.md) con la referencia al levantamiento validado.

[docencia]: https://fis.epn.edu.ec/la-facultad/laboratorios/270-laboratorios-de-computacion/
[curriculo]: https://fis.epn.edu.ec/wp-content/uploads/2026/06/Diseno-curricular-Sistemas-de-informacion.pdf#page=32
[delta]: https://labfis.epn.edu.ec/index.php/icons/p3e10
[fet]: https://bibdigital.epn.edu.ec/bitstream/15000/25515/1/CD%2014005.pdf#page=62
[lasinac]: https://fis.epn.edu.ec/la-facultad/laboratorios-de-investigacion/507-lasinac/
[smart]: https://fis.epn.edu.ec/la-facultad/laboratorios-de-investigacion/167-laboratorio-smartlab/
[fablab]: https://fis.epn.edu.ec/la-facultad/laboratorios-de-investigacion/853-fab-lab/
[investigacion]: https://fis.epn.edu.ec/la-facultad/laboratorios-de-investigacion/
[comunicado]: https://www.epn.edu.ec/wp-content/uploads/2023/09/BENALCAZAR-MARCO.pdf#page=7
[guia]: https://www.epn.edu.ec/estudiante/horarios/
