# ⛽ E.S. EL TINTORRO

Aplicación de gestión del depósito y los repostajes, con Next.js, Firebase Authentication y Cloud Firestore. Las existencias se calculan restando los litros consumidos a la capacidad del depósito.

## Desarrollo

Copia `.env.example` a `.env.local` y completa la configuración web de tu proyecto Firebase. Instala las dependencias con `npm ci` y arranca con `npm run dev`. Para comprobar el proyecto, ejecuta `npm test`, `npm run test:rules` (requiere Firebase CLI y Java) y `npm run build`.

## Acceso y publicación

Activa la autenticación anónima para los enlaces personales y correo y contraseña para el administrador. El administrador debe tener su rol provisionado en Firestore. Los usuarios acceden al depósito y sus movimientos. El administrador también gestiona la configuración y los usuarios.

La publicación de esta versión actualiza los archivos estáticos de Hosting.

## PWA 3.1.0

Icono rojo propio generado en tamaños Android y Apple al compilar. El botón Instalar app abre el diálogo del navegador cuando está disponible. En Safari: Compartir > Añadir a pantalla de inicio > Abrir como app web si aparece. No se puede forzar la instalación. El service worker solo conserva una pantalla sin conexión; los datos privados no se almacenan en su caché. Los repostajes requieren internet. Antes de desplegar, verificar la compilación, reglas y acceso real por roles. No incluir archivos .env.local ni credenciales de administrador en este repositorio público.

## Publicar en es-el-tintorro

En Cloud Shell, desde una copia del repositorio, el propietario configura la conexión una vez con `bash scripts/conectar-hosting.sh`. Utiliza Firebase Hosting clásico. La cuenta de publicación obtiene credenciales temporales de Google mediante el flujo manual de este repositorio en la rama main.

En GitHub Actions, abre **Publicar en Firebase Hosting**, selecciona **Run workflow** y elige **main**. El flujo valida el proyecto, compila la aplicación, comprueba los iconos y prueba las reglas en el emulador. El despliegue actualiza únicamente Hosting. La dirección pública es https://es-el-tintorro.web.app/.
