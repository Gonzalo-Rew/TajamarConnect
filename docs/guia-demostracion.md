# Demostración de TajamarConnect

**Objetivo** · Ana quiere participar en un hackathon y necesita transporte. Leo coordina el equipo. Sigue la solicitud hasta su aprobación y enseña cómo Ana organiza el desplazamiento.

## Antes de empezar

1. Completa la [instalación del ensayo](instalacion.md). Abre también [el vídeo local](recorrido.mp4) en un reproductor. Dura 50 segundos, lleva rótulos y no necesita sonido.
2. Cierra las ventanas con datos personales. Ejecuta `npm --prefix tests run demo` desde la raíz. Usa la ventana que abre el comando. El navegador habitual en el puerto 5173 puede estar conectado a datos reales.
3. Deja los campos ficticios precargados. La fecha simulada es el 3 de enero de 2030 en Madrid. Pulsa **Entrar**. El atajo **Alt + U** alterna entre Ana y Leo y recarga la sección. Solo funciona en el ensayo.
4. Si necesitas empezar de nuevo, cierra la ventana y repite el comando. Las operaciones del ensayo se descartan.

## Recorrido de 15 minutos

| Tiempo | Qué hacer | Qué comprobar |
|---|---|---|
| 0–2 min | Como Ana, abre [Eventos](capturas/eventos.png). Localiza **Hackathon de movilidad** del 4 de enero. Alterna la lista y el calendario. | El calendario permite consultar el pasado. En la lista prueba el filtro de semana y vuelve a todos. |
| 2–4 min | Selecciona de nuevo el hackathon. Baja a [Bit a bit](capturas/equipo.png), lee la idea y pulsa **Solicitar unirme** una vez. | Aparece [Solicitud pendiente](capturas/solicitud.png). Ana aún necesita la aprobación del responsable. |
| 4–6 min | Pulsa **Alt + U**. Como Leo abre la campana y pulsa **Aceptar** en [la solicitud](capturas/bandeja.png). Espera a que se actualice la bandeja. | Pulsa **Alt + U** de nuevo. Comprueba que Ana figura en el equipo. |
| 6–8 min | En la ficha pulsa **Ver viajes del evento**. Oculta el mapa para centrarte en [el resultado](capturas/filtro.png). | El viaje desde Atocha está vinculado al hackathon. Quita el filtro para comparar con [todos los viajes](capturas/viajes.png). |
| 8–10 min | En una serie pulsa **Solicitar varios días**. Examina [las fechas](capturas/reservas.png) y cierra sin enviar. | Una tarjeta representa varias salidas. En la aplicación real el conductor aprueba cada fecha por separado. |
| 10–12 min | Abre [Actividad](capturas/actividad.png), localiza los viajes de Ana y recarga la página. Después abre [Perfil](capturas/perfil.png). | La URL conserva la sección. Distingue los planes del historial de acciones. |
| 12–14 min | Vuelve al calendario y selecciona **Club de lectura** del 2 de enero. | Se pueden consultar los detalles. La participación está cerrada aunque se muestre el pasado. |
| 14–15 min | Enseña [la vista móvil](capturas/movil-viajes.png) y resume el recorrido. | Ana ha entrado en el equipo y sabe qué trayectos le sirven para llegar. |

**Si solo tienes tres minutos**, empieza en Bit a bit, envía la solicitud, cambia a Leo, acepta y vuelve a Ana para abrir los viajes filtrados.

## Límites y recuperación

El simulador reproduce el acceso y la solicitud de equipo. Los viajes y el historial contienen ejemplos precargados. No demuestra persistencia, permisos del servidor, envío real de reservas ni servicios externos de mapas. Para probarlos utiliza un entorno autorizado de pruebas y dos cuentas distintas, sin emplear el atajo. Evita borrar eventos compartidos porque también desaparecen sus viajes.

Si la campana está vacía, confirma que has enviado la solicitud como Ana y que estás viendo la cuenta de Leo. Si el puerto 4189 está ocupado, cierra la sesión anterior del ensayo. Si falla el navegador, usa el vídeo o abre las capturas enlazadas en orden.
