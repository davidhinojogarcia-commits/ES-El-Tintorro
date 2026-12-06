# ⛽ E.S. EL TINTORRO

Aplicación de gestión del depósito y los repostajes, con Next.js, Firebase Authentication y Cloud Firestore. Las existencias se calculan restando los litros consumidos a la capacidad del depósito.

## Desarrollo

Copia `.env.example` a `.env.local` y completa la configuración web de tu proyecto Firebase. Instala las dependencias con `npm ci` y arranca con `npm run dev`. Para comprobar el proyecto, ejecuta `npm test`, `npm run test:rules` (requiere Firebase CLI y Java) y `npm run build`.

## Acceso y publicación

Activa la autenticación anónima para los enlaces personales y correo y contraseña para el administrador. El administrador debe tener su rol provisionado en Firestore. Los usuarios acceden al depósito y sus movimientos. El administrador también gestiona la configuración y los usuarios.

Con el proyecto inicializado y una sesión autorizada de Firebase CLI, ejecuta `firebase deploy --only firestore:rules,hosting --project PROJECT_ID` desde la carpeta del proyecto tras compilar. El despliegue publica el contenido de `out/` y las reglas de acceso.
