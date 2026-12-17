# Instalación local

Trabaja desde la raíz del repositorio con Node 22, npm y Git. Usa la rama dev para reproducir la entrega. La primera instalación requiere acceso a los registros de paquetes.

## Ensayo sin cuenta institucional

```sh
npm --prefix frontend ci
npm --prefix frontend run build
npm --prefix tests ci
```

En Windows se usa Edge instalado. En Linux o macOS ejecuta además `cd tests`, `npx playwright install chromium` y vuelve con `cd ..`. Conserva `VITE_API_BASE_URL` sin definir al compilar el ensayo. Ejecuta `npm --prefix tests run demo`. Puedes seguir la [guía en vídeo](recorrido.mp4). Playwright abre una ventana aislada contra 127.0.0.1 en el puerto 4189 y simula la API. Cierra la ventana para terminar.

## Aplicación con servidor

Necesitas el SDK .NET 9, SQL Server con el [esquema y las identidades del centro](base-de-datos.md), conectividad al portal y una cuenta autorizada. Instala el frontend como arriba. En PowerShell configura la conexión en la sesión que arranca la API. Sustituye el ejemplo por un catálogo de pruebas autorizado.

```powershell
$env:ConnectionStrings__DefaultConnection = 'Server=(localdb)\MSSQLLocalDB;Database=CampusPruebas;Integrated Security=true;TrustServerCertificate=true'
npm run verify
dotnet run --project backend/src/TajamarConnect.Api --launch-profile http
```

El ejemplo confía en el certificado solo para LocalDB. Para repetir la configuración local puedes usar Secret Manager del proyecto. `ExternalAuth__BaseUrl` permite seleccionar el portal configurado por el centro. Comprueba el destino antes de introducir credenciales.

En otra terminal ejecuta `npm --prefix frontend run dev`. Abre [la aplicación](http://localhost:5173/eventos) y [Swagger](http://localhost:5150/swagger). El proxy de Vite reenvía /api al puerto 5150.

- Si /api/health devuelve 503, revisa instancia, permisos, red y catálogo. Un 200 solo confirma conexión.
- Si falla el acceso con SQL disponible, verifica portal, usuario y matrícula. No compartas contraseñas ni tokens en incidencias.
- Si cambia el puerto, revisa el proxy de Vite y `Cors__AllowedOrigins__0`. Detén los procesos con Ctrl+C antes de recompilar si Windows bloquea los binarios.
