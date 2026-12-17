# Feature 03: Shell principal y navegación

- **Estado:** Implementada en dev · verificar criterios en cada entrega
- **Rama Spec:** `spec/app-shell`
- **Rama de Implementación:** `feat/front-app-shell`
- **Autor(es):** Equipo Frontend TajamarConnect

---

## 1. Objetivo y Contexto

Definir la estructura visual y de navegación que aparece después del login: cabecera con marca TajamarConnect, pestañas principales, identidad del usuario, acceso a notificaciones y cierre de sesión. El diseño se inspira en `campushub-tech/src/components/TopNav.tsx` y `Avatar.tsx`, eliminando los controles de prueba del proyecto de muestra.

## 2. Alcance

### Incluye
- Layout autenticado con `TopNav` fijo y área de contenido por pestaña.
- Pestañas: **Eventos**, **Viajes**, **Perfil** y **Actividad**.
- Navegación de escritorio y móvil; el estado activo se resalta.
- Identidad del usuario autenticado (`AuthenticatedUserDto`): nombre, avatar/ iniciales, rol y curso activo cuando estén disponibles.
- Menú de usuario con **Cerrar sesión** (usa el flujo de la feature `login`).
- Campana activa con contador y bandeja según notificaciones.md.
- Componentes *stub* provisionales para Viajes, Perfil y Actividad, con la firma de props prevista ya montada en `App.tsx`.

### No incluye (Fuera de alcance)
- Funcionalidad de eventos, viajes, perfil, actividad o notificaciones (se entregan en sus features).
- Selector de curso/perfil, cambio de cuenta de prueba ni “Reiniciar datos de prueba” del proyecto de muestra.
- Cambios en `specs/openapi/api.yaml`: el shell solo consume DTOs ya existentes.

## 3. Contrato API

El shell no añade endpoints. Únicamente consume:
- `AuthenticatedUserDto` ya hidratado por `Auth_Me` / `Auth_Login` (feature `login`).
- `Auth_Logout` para el menú de usuario.

## 4. Reglas de UI / UX

1. El nombre de la marca es **TajamarConnect**.
2. La pestaña inicial es **Eventos**.
3. Los *stubs* pueden mostrar un estado vacío, pero deben mantener las props finales previstas:
   - `ViajesView({ onNavigateToEvents })`
   - `PerfilView()`
   - `ActividadView({ onNavigateToEvents, onNavigateToRides })`
   - `EventosView({ onNavigateToRides })` (sustituido en la feature `eventos`).
4. Cada integrante podrá sustituir **su componente** sin editar `App.tsx`: la lógica de datos se encapsula dentro de cada vista.
5. El aspecto general usa el tema oscuro definido en `chore/front-ui-tooling` (`#0B1120`, slate/índigo, Tailwind v4 y `lucide-react`).

## 5. Criterios de Aceptación (Verificables)

- [ ] CA-1: Tras iniciar sesión se muestran las cuatro pestañas y el contenido correspondiente.
- [ ] CA-2: La navegación funciona en escritorio y móvil, resaltando la pestaña activa.
- [ ] CA-3: La cabecera muestra el nombre/rol del usuario autenticado y su curso activo si está disponible.
- [ ] CA-4: La campana está presente pero no simula datos ni acciones de notificación.
- [ ] CA-5: “Cerrar sesión” termina la sesión y devuelve a la pantalla de login.
- [ ] CA-6: Las vistas de Viajes/Perfil/Actividad son *stubs* reemplazables y la app compila con tipado estricto.

## Enlaces y navegación

- Las secciones autenticadas usan /eventos, /viajes, /actividad y /perfil. Al recargar o iniciar sesión desde un enlace se conserva la sección. La raíz abre Eventos. Una ruta desconocida muestra una página de ruta no encontrada con enlace a Eventos.
- Atrás y adelante restauran la sección sin crear entradas duplicadas. Conservar los accesos desde notificaciones y el filtro de viajes del evento. El servidor del frontend debe devolver index.html para estas rutas.
- Comprobar enlaces directos y recargas en las cuatro secciones, incluidos móvil y navegación por teclado.

## Recuperación y carga

- Si una vista falla al renderizar, ofrecer recargar o volver a Eventos sin mostrar trazas. Cargar vistas bajo demanda y mantener un estado de carga accesible.
- Comprobar navegación con teclado sin controles anidados, nombres de notificaciones coherentes con el texto visible y uso en pantallas estrechas.
