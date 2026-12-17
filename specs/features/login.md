# Feature 02: Login institucional y sesión

- **Estado:** Implementada en dev · verificar criterios en cada entrega
- **Rama Spec:** `spec/login`
- **Rama de Implementación:** `feat/front-login`
- **Autor(es):** Equipo Frontend TajamarConnect

---

## 1. Objetivo y Contexto

Sustituir el estado inicial del frontend por un flujo de autenticación real basado en el portal institucional. La interfaz toma como referencia visual `campushub-tech/src/components/AuthScreen.tsx`, pero **elimina cualquier modo demo**, selector de cuentas de prueba o creación rápida de alumnos: en TajamarConnect las cuentas viven en el portal compartido del centro.

## 2. Alcance

### Incluye
- Pantalla de acceso con **correo institucional y contraseña**.
- Persistencia del JWT devuelto por `POST /api/auth/login` y rehidratación con `GET /api/auth/me`.
- Cierre de sesión mediante `POST /api/auth/logout` y limpieza del token local.
- Wrapper HTTP con cabecera `Authorization: Bearer <token>` y conversión de respuestas `ProblemDetails` en errores legibles.
- Estados de UI: cargando sesión, invitado (login), autenticado, error de credenciales y error de red.

### No incluye (Fuera de alcance)
- Selector de cuentas demo, login sin contraseña, `demoMode`, `/api/demo/*`, `/api/auth/demo-accounts` ni `POST /api/auth/curso-activo` (no existen en el contrato).
- Registro de usuarios nuevos ni cambio de contraseña.
- Navegación principal de la aplicación (se define en `app-shell`).

## 3. Contrato API (Referencia a `specs/openapi/api.yaml`)

| Operación | Uso en la feature |
| :--- | :--- |
| `Auth_Login` (`POST /api/auth/login`) | Envía `{ email, password }` y guarda `AuthSessionDto.token` + `AuthSessionDto.user`. |
| `Auth_Me` (`GET /api/auth/me`) | Rehidrata la sesión al recargar si existe token almacenado. |
| `Auth_Logout` (`POST /api/auth/logout`) | Cierra la sesión activa; en caso de fallo se limpia el token local de todas formas. |

Todas las llamadas se realizan con el cliente generado por Orval en `frontend/src/api/generated/` y el mutator `frontend/src/api/http-client.ts`. Queda prohibido `fetch`/`axios` ad-hoc y tipos propios que dupliquen los DTO.

## 4. Reglas de Negocio / UI

1. El formulario exige `email` y `password` no vacíos; el botón permanece deshabilitado mientras se envía la petición.
2. Los errores `400`/`401` se muestran en la propia tarjeta de login usando `detail` o `title` del `ProblemDetailsDto` devuelto.
3. Si al rehidratar con `/api/auth/me` se obtiene `401`, se descarta el token y se muestra el login.
4. El token se guarda únicamente en `localStorage` del navegador bajo una clave propia del proyecto; no se envía a ningún destino distinto de la API de TajamarConnect.
5. El texto visible mantiene la marca **TajamarConnect** y el acceso institucional de Tajamar.

## 5. Criterios de Aceptación (Verificables)

- [ ] CA-1: Sin token, la app muestra únicamente la pantalla de login con dos campos (email/contraseña) y sin selector demo.
- [ ] CA-2: Un login correcto almacena el token, hidrata `AuthenticatedUserDto` y permite acceder al resto de la aplicación.
- [ ] CA-3: Credenciales inválidas muestran el mensaje del backend sin romper la aplicación.
- [ ] CA-4: Al recargar con token válido, `GET /api/auth/me` restaura la sesión sin volver a pedir credenciales; con token inválido vuelve al login.
- [ ] CA-5: `POST /api/auth/logout` se invoca al cerrar sesión y el token local se elimina.
- [ ] CA-6: `npm run verify` pasa sin errores y no se editan archivos de `frontend/src/api/generated/**`.
