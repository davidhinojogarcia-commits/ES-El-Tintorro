#!/usr/bin/env bash
# Ejecutar únicamente en una sesión de Google Cloud autorizada.
# No crea claves, no activa facturación y no borra documentos.
set -euo pipefail
cd "$(dirname "$0")/.."
project=es-el-tintorro
app='1:29255875733:web:73ce7db42b3996116def9c'
export GOOGLE_CLOUD_PROJECT="$project"
export GCLOUD_PROJECT="$project"
if command -v firebase >/dev/null; then
  firebase_cli=(firebase)
else
  firebase_cli=(npx --yes --package firebase-tools -- firebase)
fi
if [[ -n "${GOOGLE_APPLICATION_CREDENTIALS:-}" ]]; then
  test -r "$GOOGLE_APPLICATION_CREDENTIALS" || { echo "No se puede leer la credencial autorizada."; exit 1; }
else
  command -v gcloud >/dev/null || { echo "Se necesita una sesión de Google Cloud autorizada."; exit 1; }
  gcloud auth print-access-token >/dev/null
  gcloud auth application-default print-access-token >/dev/null || { echo "Autoriza las credenciales de aplicación en Cloud Shell: gcloud auth application-default login"; exit 1; }
fi
# Obtener los datos públicos del SDK desde el proyecto autorizado.
"${firebase_cli[@]}" apps:sdkconfig WEB "$app" --project "$project" --non-interactive --json | node --input-type=module -e '
import {readFileSync,writeFileSync} from "node:fs";
const data=JSON.parse(readFileSync(0,"utf8"));
const c=data.result?.sdkConfig;
if(!c||c.projectId!=="es-el-tintorro"||c.appId!=="1:29255875733:web:73ce7db42b3996116def9c")throw Error("Configuración Firebase inesperada");
const pairs={API_KEY:c.apiKey,AUTH_DOMAIN:c.authDomain,PROJECT_ID:c.projectId,APP_ID:c.appId};
if(Object.values(pairs).some(x=>typeof x!=="string"||!x||/[\r\n]/.test(x)))throw Error("Configuración incompleta");
writeFileSync(".env.local",Object.entries(pairs).map(([k,v])=>"NEXT_PUBLIC_FIREBASE_"+k+"="+v).join("\n")+"\n",{mode:0o600});
'
# 3.2.0 introduce el archivo histórico y requiere desplegar sus reglas.
# Nunca publicar el frontend de esta versión sin las reglas correspondientes.
if [[ "$(node -p "require('./package.json').version")" == "3.2.0" && "${PUBLICAR_REGLAS:-false}" != true ]]; then
  echo "La versión 3.2.0 requiere publicar las reglas de Firestore antes de Hosting."; exit 1
fi
npm ci
npm test
npm run build
if [[ "${TINTORRO_VALIDATE_RULES:-0}" == 1 ]]; then
  "${firebase_cli[@]}" emulators:exec --only firestore --project demo-tintorro "node --test tests/firestore.rules.mjs"
fi
# No publicar un paquete sin iconos y manifiesto.
for f in index.html sw.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png icon-maskable-512.png; do test -s "out/$f"; done
if [[ "${PUBLICAR_REGLAS:-false}" == true ]]; then
  "${firebase_cli[@]}" deploy --only firestore:rules --project "$project" --non-interactive
fi
"${firebase_cli[@]}" deploy --only hosting --project "$project" --non-interactive
