# ⛽ E.S. EL TINTORRO

Aplicación de gestión del depósito y los repostajes, con Next.js, Firebase Authentication y Cloud Firestore. Las existencias se calculan restando los litros consumidos a la capacidad del depósito.

## Desarrollo

Copia `.env.example` a `.env.local` y completa la configuración web de tu proyecto Firebase. Instala las dependencias con `npm ci` y arranca con `npm run dev`. Para comprobar el proyecto, ejecuta `npm test`, `npm run test:rules` (requiere Firebase CLI y Java) y `npm run build`.

## Acceso y publicación

Activa la autenticación anónima para los enlaces personales y correo y contraseña para el administrador. El administrador debe tener su rol provisionado en Firestore. Los usuarios acceden al depósito y sus movimientos. El administrador también gestiona la configuración y los usuarios.

Con el proyecto inicializado y una sesión autorizada de Firebase CLI, ejecuta `firebase deploy --only firestore:rules,hosting --project PROJECT_ID` desde la carpeta del proyecto tras compilar. El despliegue publica el contenido de `out/` y las reglas de acceso.

## PWA 3.1.0

Icono rojo propio generado en tamaños Android y Apple al compilar. El botón Instalar app abre el diálogo del navegador cuando está disponible. En Safari: Compartir > Añadir a pantalla de inicio > Abrir como app web si aparece. No se puede forzar la instalación. El service worker solo conserva una pantalla sin conexión; los datos privados no se almacenan en su caché. Los repostajes requieren internet. Antes de desplegar, verificar la compilación, reglas y acceso real por roles. No incluir archivos .env.local ni credenciales de administrador en este repositorio público.

## Publicación en Firebase (proyecto es-el-tintorro)

Se usa Firebase Hosting clásico con exportación estática, no App Hosting. No se requiere activar Blaze para este flujo, dentro de las cuotas Spark. La configuración pública del SDK web se obtiene del proyecto durante el despliegue. No se añade al repositorio ninguna credencial privada ni UID de administrador.

- Desde una sesión autorizada de Cloud Shell: clonar main y ejecutar `bash scripts/publicar-firebase.sh UID_ADMINISTRADOR`. Si faltan credenciales de aplicación, el propietario debe autorizarlas con Google. El script instala Firebase CLI temporalmente mediante npx si no está disponible, valida el proyecto, compila, comprueba los iconos y conserva los documentos existentes. Si el destino está vacío, crea el depósito y el administrador confirmados; si está parcialmente inicializado, se detiene.
- Desde GitHub Actions: el flujo manual **Publicar en Firebase Hosting** de main requiere los secretos `FIREBASE_SERVICE_ACCOUNT_ES_EL_TINTORRO` (cuenta de servicio autorizada con los permisos necesarios para Hosting, reglas, lectura de Authentication e inicialización Firestore) y `TINTORRO_ADMIN_UID`. El propietario debe configurarlos de forma segura en GitHub Settings → Secrets and variables → Actions; nunca enviarlos por chat ni guardarlos en commits. El flujo valida las reglas en el emulador y publica únicamente tras las comprobaciones. No se ejecuta automáticamente en cada push.

URL prevista: https://es-el-tintorro.web.app/ . Confirmar el despliegue, el acceso del responsable y la instalación en iOS/Android antes de utilizarlo en producción.
