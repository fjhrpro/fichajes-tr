# Fichajes TR

[**Abrir Fichajes TR**](https://fjhrpro.github.io/fichajes-tr/)

Registro personal de jornada. No envía fichajes al empleador ni sustituye al registro oficial. No necesita cuenta ni renovación semanal.

## Instalación en iPhone y iPad

1. Abre el enlace en Safari y pulsa Compartir. Según tu versión, encontrarás Compartir dentro de Menú de página.
2. Elige **Añadir a pantalla de inicio**. Si falta, busca **Editar acciones** al final del menú.
3. Activa **Abrir como app web** si aparece y toca **Añadir**.
4. Abre el icono nuevo con conexión y configura tu turno desde ahí.

[Guía de Apple](https://support.apple.com/es-es/guide/iphone/iphea86e5236/ios)

## Instalación en Android

1. Abre el enlace en Chrome y pulsa el menú de tres puntos.
2. Elige **Instalar y crear acceso directo → Instalar**. Según tu versión puede aparecer **Añadir a pantalla de inicio → Instalar** o **Instalar aplicación**.
3. Confirma la instalación y abre Fichajes TR desde el icono con conexión.

[Guía de Google Chrome](https://support.google.com/chrome/answer/9658361?hl=es)

## Configura el turno

Acepta la bienvenida para abrir **Turno de libranza**. Desliza el calendario a izquierda o derecha para cambiar de mes, o usa las flechas.

- **Área técnica**. Marca el miércoles o sábado que inicia una libranza. Se repiten 3 días libres de miércoles a viernes, 7 trabajados, 4 libres de sábado a martes y 7 trabajados.
- **Fines de semana**. Sábados y domingos libres.
- **Personalizado**. Toca fechas para marcar o quitar días libres, también en meses anteriores.
El turno seleccionado se aplica a todo el histórico. Cambiarlo o mover la referencia recalcula los DDT sin modificar las entradas ni las salidas. En Área técnica debes elegir una referencia para aplicar el cambio. Los festivos marcados en versiones anteriores se conservan. Una recuperación de festivo es una ausencia, no un DDT.

## Registrar una jornada

Pulsa **Fichar** al entrar y de nuevo al salir. El botón verde iluminado indica un intervalo abierto. Puedes cerrar la aplicación y volver más tarde. El parcial mide el último intervalo y el acumulado suma los tramos de hoy. Al final verás primero los movimientos más recientes. La flecha verde hacia la derecha marca una entrada y la roja hacia la izquierda, una salida. La entrada muestra la duración en vivo. Al salir, ambas líneas muestran la misma duración del intervalo y se suma una sola vez.

Al superar 7 h 30 min el acumulado pasa a rojo. El aviso se comprueba con la app visible. Con el teléfono bloqueado o la app cerrada no se garantiza un aviso hasta volver a abrirla. Los sonidos dependen de los ajustes del dispositivo.

- **DDT**. Fecha trabajada en libranza o festivo. Se cuenta una sola vez por día.
- **Nocturna**. Fecha con actividad entre las 00:00 y las 07:00, aunque la entrada fuera el día anterior.
- Se utiliza la hora de Madrid. Un intervalo de 23:30 a 01:00 suma 30 minutos al primer día y una hora al segundo. En el cambio de octubre, la edición de una hora repetida interpreta la primera aparición.

## Si ayer no fichaste

Al abrir la aplicación o volver a ella se comprueba si ayer era laborable y no hubo actividad. Si olvidaste fichar, elige la primera opción para añadir la entrada y la salida de ayer. También puedes registrar recuperación de festivos, baja laboral o ausencia justificada. No se asignan horas ficticias. En Histórico puedes corregir el motivo o añadir un fichaje que lo sustituye. Los motivos se incluyen en la copia JSON. Guarda las copias en privado.

En Ajustes puedes permitir notificaciones del sistema. Con la app cerrada no hay envío programado. La pregunta también aparece dentro de la aplicación sin permisos.

## Consultar, corregir y exportar

En **Histórico** se muestran los doce meses. Pulsa en un mes para ver sus días y en una fecha para consultar las horas y el tipo de jornada. Desliza sobre el calendario para avanzar o retroceder. En **Entradas y Salidas** desliza verticalmente para recorrer el listado. Pulsa la hora para cambiarla o el lápiz para escribir una nota. La entrada muestra el tiempo trabajado y la salida, la pausa hasta la siguiente entrada. La papelera pide confirmación. Al borrar una salida intermedia se une el trabajo anterior con el siguiente. Al borrar una entrada intermedia se unen las pausas. En ambos casos desaparecen las dos marcas intermedias y sus notas. Las marcas sin pareja quedan pendientes. Una entrada nueva al final de hoy inicia un fichaje activo.

Selecciona el tipo de jornada para guardarlo al instante. Elige **Automático** para volver a usar el turno y los fichajes. Para justificar parte del día pulsa **Ausencia Justificada** e indica el inicio. La duración llega hasta la siguiente entrada o, después de la última salida, cubre lo que falta hasta 7 h 30 min descontando el trabajo y las ausencias ya justificadas. Sin fichajes queda pendiente. Para justificar el día completo usa el desplegable.

El objetivo anual en horas y minutos descuenta las libranzas del turno y 48 días adicionales (4 de asuntos propios, 30 de vacaciones y 14 festivos). Cada día restante suma 7 h 30 min. En un turno personalizado el cálculo depende de que marques todas las libranzas del año.

El resumen anual o mensual muestra días y horas trabajados en verde. Toca una sección para abrirla y cerrar las demás.

- Azul · Extras. Nocturnas, DDT y exceso diario sobre 7 h 30 min únicamente en días ordinarios. Los DDT no suman horas extra.
- Violeta · Ausencias justificadas. Asuntos propios (4 al año), bajas médicas, horas parciales, días completos, recuperaciones de festivos (14 al año) y otros.
- Coral · Vacaciones disfrutadas (30 días al año).

Los fondos de las fechas usan estos mismos colores. El naranja indica libranza. Las fechas con trabajo y ausencia parcial combinan dos colores. Las ausencias futuras se ven en el calendario y se cuentan al llegar su fecha.

En **Tipo de día** selecciona el motivo o vuelve a **Según turno** para eliminarlo. Las ausencias parciales se indican en horas y minutos y pueden coexistir con fichajes. Los días completos no suman horas de ausencia. Una jornada trabajada admite solo ausencia parcial.

En **Ajustes → Exportar**, elige año, mes o día y una fecha de referencia. Usa **Exportar CSV** para Excel o **Imprimir / PDF** para guardar el informe mediante el diálogo del sistema.

## Privacidad, uso sin conexión y copias

Los registros permanecen en IndexedDB en tu dispositivo. No se envían a GitHub ni se sincronizan entre instalaciones. Las páginas bajo el mismo dominio de GitHub Pages comparten origen. Usa solo código de confianza. No subas tus copias al repositorio.

Después de la primera carga completa puedes usar la app sin conexión. Para recibir cambios cierra todas las ventanas de la app y vuelve a abrirla con conexión. No borres los datos del sitio para actualizar.

En **Ajustes** puedes guardar una copia JSON en Archivos e importarla en otro dispositivo. Importar sustituye el registro actual. Se guardan también copias locales de hasta 30 días con cambios. Si borras los datos del sitio puedes perder tanto el histórico como las copias internas. Exporta una copia externa regularmente y antes de cambiar de teléfono.

## Actualizaciones

La aplicación comprueba si hay una versión nueva al abrirla, al volver a primer plano, al recuperar la conexión y cada 30 minutos de uso. Cuando la nueva versión está descargada y pendiente de activación, pulsa **Actualizar ahora** para recargarla o **Más tarde** para seguir usando la actual. Al cerrar todas las ventanas el navegador puede activar una actualización automáticamente. Los turnos y fichajes se guardan por separado en IndexedDB. No desinstales la aplicación ni borres los datos del sitio para actualizar.

Para publicar cambios de la interfaz, incrementa la versión de la caché en sw.js en el mismo commit.
