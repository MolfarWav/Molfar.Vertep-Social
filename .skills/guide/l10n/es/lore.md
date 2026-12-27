<!-- source: 53ca93c34695 -->
# Social: Lore

Lore es aquello de lo que está hecho tu mundo: el pueblo, sus reglas y facciones, y la vida privada de cada personaje. Lo escribes como entradas cortas. Cuando juegas una escena o escribes en el Messenger, al modelo se le dicen las entradas que encajan con el lugar y con lo que se está diciendo, así que la cafetería es la misma cafetería cada vez. Ábrelo con "Más" al pie de la barra lateral, luego "Lore" (en un teléfono: el mosaico "Lore" en "Más").

Lore no es un registro de lo que pasó. Lo que los personajes dijeron en los chats, las notas que guarda el Messenger y los resúmenes de las escenas se quedan donde están. Lore es la parte que tú escribes y que cambia despacio.

## Dos libros

- **Mundo** es un solo libro, compartido por todos en una escena: el pueblo, sus leyes, un gremio, una inundación hace tres primaveras.
- **Personaje** es un libro propio para cada personaje. Solo ese personaje lo conoce. En una escena con varios personajes a cada uno se le dice solo su propio libro, y el prompt lo dice; las entradas de otro personaje nunca se ponen bajo su nombre. Elige el personaje en la parte superior de la pestaña. El mismo libro aparece en el perfil del personaje, en **Vida**, pestaña **Libro de la vida**, junto a las semanas que el personaje recuerda; su **Abrir en Lore** te trae aquí con ese personaje elegido.

Cada pestaña muestra cuántas entradas tiene. Pulsa "Entrada nueva" (en la barra de título; en un teléfono, en la página) para escribir una. Cada entrada es una tarjeta con una franja del color de su tipo, sus claves como chips y su texto (los largos se pliegan: "Más"). Los botones de una tarjeta: **Editar** (el diálogo), **Desactivar** (se queda, pero nadie la lee; pulsa otra vez para activarla), **Recordar siempre** (la fija como el interruptor "Siempre") y **Eliminar** (pregunta primero). Un cuadro de búsqueda mira en los títulos, los textos y las palabras clave; las píldoras encima de la lista filtran por tipo y muestran cuántas entradas tiene cada tipo.

## Una entrada

- **Título** (60 caracteres) y **tipo**: lugar, barrio, facción, evento, regla u otro. El tipo es una etiqueta para ti, salvo para un evento, que tiene una hora (ver Eventos más abajo).
- **Lo que es cierto**: hechos llanos en tercera persona, hasta 1000 caracteres (súbelo en Ajustes > Lore). El modelo los lee como trasfondo, nunca como órdenes; los corchetes angulares y las etiquetas se recortan.
- **Siempre activa**: la entrada va en cada escena. Ten estas pocas.
- **Palabras clave** (hasta doce): la entrada entra cuando una de ellas se dice en las últimas tres líneas de la escena. Una palabra clave puede ser una frase; cada palabra de ella debe estar. Las terminaciones no importan ("gate" encuentra "gates", "зона" encuentra "зоні"). Escribe las palabras clave en inglés y en cada idioma elegido en Ajustes > Lore.
- **Dónde se aplica**: barrios y lugares del pueblo. La entrada entra cuando la escena está en uno de esos lugares, o en cualquier punto de uno de esos barrios.
- **Activa**: desactivada conserva la entrada pero las escenas la saltan.
- **Privada** (solo el libro del mundo): nunca se muestra al foro, a los clubes ni a los mensajes que los personajes se escriben entre ellos. Las escenas y el Messenger la leen de todos modos.

## Lo que lee una escena

Cuando entras, y otra vez en cada turno, la escena elige entradas en este orden hasta llenar su espacio: las de siempre activa, luego las atadas a este lugar, luego las atadas a este barrio, luego aquellas cuya palabra clave se dijo. Las entradas del mundo entran una vez, bajo el lugar. Las entradas propias de un personaje entran en el bloque de ese personaje. Una entrada que no cabe se salta y otra más pequeña puede entrar todavía. El guion de una escena se escribe solo a partir del lugar (su nombre y su línea); un turno también lee las últimas tres líneas.

El espacio es en caracteres, fijado en Ajustes > Lore: siempre activa 2500, el guion de una escena 6000, el turno de una escena 4000, una respuesta del Messenger 3000, una publicación del foro 2000, un mensaje de club 2000, un mensaje entre personajes 2000, una entrada 1000. Son techos, no metas: súbelos si se quedan entradas fuera.

## Lo que lee el Messenger

Cada respuesta de un personaje en el Messenger, y cada mensaje que escribe primero, recibe el mismo tipo de entradas: el libro del mundo y el libro propio de ese personaje, nunca el de otro personaje. El orden es el mismo (siempre activa, lugar, barrio, palabras clave), y las palabras clave se buscan en los últimos tres mensajes del chat, los tuyos y los suyos. El lugar y el barrio cuentan solo cuando "Decirle al personaje dónde está" está activado en Ajustes > Messenger; si no, una entrada de lugar revelaría dónde está el personaje. Al personaje se le dicen los hechos del mundo como trasfondo del que echar mano y sus propios hechos como cosas que solo él sabe.

## Más sobre este lugar

El formulario de un lugar y el formulario de un barrio en la Ciudad tienen un campo "Más sobre este lugar". Lo que escribes ahí se guarda como una entrada del libro del mundo, atada a ese lugar o barrio, y se muestra en la ventana de Lore como cualquier otra. Vacía el campo para quitar la entrada.

## Ajustes

Ajustes > Lore tiene un interruptor (desactivado: nada lee lore), los idiomas de las palabras clave (el inglés siempre está activo; añade ucraniano o ruso) y los tamaños de arriba. La primera vez que abres la ventana de Lore se elige por ti el idioma de la app. Empezar de nuevo tiene una parte "Lore" que borra cada entrada; borrar los personajes se lleva sus libros y deja el libro del mundo.

## Eventos

Una entrada de tipo **evento** puede tener una ventana de tiempo: cuándo empieza y cuándo termina. Su estado sigue al reloj: planificado antes de empezar, ocurriendo ahora mientras dura, terminado después. También puedes fijar el estado a mano.

- Un evento **planificado** todavía no lo lee nadie: no ha ocurrido.
- Un evento que está **ocurriendo ahora**, o que terminó en los últimos tres días, se cuenta en cada prompt como una entrada siempre activa, marcado como ocurriendo ahora o hace poco.
- Un evento **antiguo** se encuentra solo por su lugar, cuarto o palabras clave, como cualquier otra entrada. Cuando termina puedes darle una línea, "Qué pasó": esa línea se cuenta en lugar del texto largo. No tienes que escribirla: cuando un evento termina y no tiene línea, el modelo propone una (aparece en Sugerencias, y puedes editarla antes de aceptar).
- **Quién lo sabe**: déjalo vacío y lo saben todos. Nombra algunos personajes y solo a ellos se les cuenta; en una escena con varios personajes el prompt dice quién lo sabe.

El modelo para la línea propuesta se elige en Ajustes > Modelos, "Lore" (vacío: el modelo del Messenger).

### Sucesos que pasan solos

En la pestaña Mundo, **Reglas de sucesos...** abre el ejecutor del mundo. Una regla es un suceso escrito por ti (un título y un texto) con una probabilidad al día, las horas en que puede caer, un cuarto y lugar opcionales, y quién lo vio (vacío: todos). Cada día el ejecutor tira los dados por cada regla activa; cuando acierta, el suceso se escribe en el registro a una hora dentro de tus horas. Entonces todos lo saben como noticia del mundo: se cuenta como una entrada siempre activa durante tres días, y después se encuentra por lugar, cuarto o palabras clave. El registro se lista bajo las entradas del libro del mundo, solo lectura, y los últimos sucesos están en la ventana de reglas, donde puedes quitar uno. Ningún modelo escribe estos sucesos: las palabras son tuyas.

- Como mucho un suceso por regla y día. Una regla guardada al mediodía no registra un suceso de las 9:00.
- **Que pase ahora** en el formulario de una regla escribe su suceso al momento; no consume la tirada del día.
- Mientras Ajustes > Lore esté desactivado, el ejecutor no escribe nada. Bórralo todo con "Empezar de nuevo" > Lore.
- Una regla solo se usa mientras la app está abierta: un suceso cuya hora pasó mientras estaba cerrada se escribe al abrirla, con la hora que le correspondía.

## Sugerencias

Cuando termina una escena, o cuando un chat se pliega en la nota de memoria del personaje, el modelo puede proponer una entrada de lore (y, cuando un suceso termina, una línea de lo que le pasó): algo sobre el mundo, o sobre la vida propia de un personaje, que la escena o el chat dejaron claro. Una escena puede proponer hasta dos, un pliegue una. Esperan en la tercera pestaña, **Sugerencias**, y nadie lee nada de ellas hasta que aceptas.

Una tarjeta muestra la entrada, de qué libro es (el mundo, o el propio de un personaje), de dónde vino y, si corrige una entrada que tienes, cuál. **Aceptar** hace la entrada tal como está. **Editar antes** abre el formulario de la entrada: cambia el texto, las palabras clave o dónde se aplica, y para la sugerencia de un personaje puedes ponerla en el libro del mundo en su lugar. **Rechazar** la descarta, y el mismo título no se propone otra vez. Una entrada hecha así se marca como escrita por el modelo. Una sugerencia que corrige una entrada reescribe esa entrada y conserva sus ajustes.

Esperan hasta treinta a la vez; un modelo que propone con la bandeja llena se ignora. Ajustes > Lore tiene un interruptor, "Los modelos pueden sugerir entradas"; desactivado, no se pide nada nuevo.

## Aún no construido

El diario de Vida, las historias y el journal no leen lore. No se importa nada de Roleplay: la tarjeta de Roleplay de un personaje nunca se lee para lore.
