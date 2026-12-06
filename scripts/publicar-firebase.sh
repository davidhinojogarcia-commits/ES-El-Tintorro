#!/usr/bin/env bash
# Ejecutar únicamente en una sesión de Google Cloud autorizada.
# No crea claves, no activa facturación y no borra documentos.
set -euo pipefail
cd "$(dirname "$0")/.."
project=es-el-tintorro
app='1:29255875733:web:73ce7db42b3996116def9c'
if [[ $# -ne 1 ]]; then echo "Uso: bash scripts/publicar-firebase.sh UID_ADMINISTRADOR"; exit 1; fi
if [[ ! "$1" =~ ^[a-zA-Z0-9_-]{1,128}$ ]]; then echo "UID no válido"; exit 1; fi
export TINTORRO_ADMIN_UID="$1"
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
npm ci
npm test
npm run build
if [[ "${TINTORRO_VALIDATE_RULES:-0}" == 1 ]]; then
  "${firebase_cli[@]}" emulators:exec --only firestore --project demo-tintorro "node --test tests/firestore.rules.mjs"
fi
# No publicar un paquete sin iconos y manifiesto.
for f in index.html sw.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png icon-maskable-512.png; do test -s "out/$f"; done
# Crear la configuración inicial solamente en un destino completamente vacío.
# Si ya está inicializado, comprobar el responsable y conservar todos los datos.
node --input-type=module <<'NODE'
import {randomUUID} from 'node:crypto';
import {initializeApp,applicationDefault} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
const projectId='es-el-tintorro',uid=process.env.TINTORRO_ADMIN_UID;
const app=initializeApp({projectId,credential:applicationDefault()});
const auth=getAuth(app),db=getFirestore(app);
const user=await auth.getUser(uid);
if(user.disabled||!user.email||!user.providerData.some(p=>p.providerId==='password'))throw Error('Cuenta de administrador no válida.');
const tankRef=db.doc('tank/main'),adminRef=db.doc('admins/'+uid);
await db.runTransaction(async tx=>{
 const [tank,admin]=await Promise.all([tx.get(tankRef),tx.get(adminRef)]);
 if(tank.exists&&admin.exists){
  const owner=tank.data().viewerOwner;
  if(admin.data().role!=='owner'||typeof owner!=='string'||!(await tx.get(db.doc('people/'+owner))).exists)throw Error('Estado previo incompleto; no se modifica.');
  console.log('Depósito y administrador existentes: conservados.');
  return;
 }
 for(const collection of ['tank','admins','people','movements','invites','sessions']){
  if(!(await tx.get(db.collection(collection).limit(1))).empty)throw Error('La base de datos no está vacía; no se modifica.');
 }
 const id=randomUUID();
 tx.create(adminRef,{role:'owner'});
 tx.create(db.doc('people/'+id),{name:'Responsable',active:true,linkVersion:1});
 tx.create(tankRef,{station:'E.S. EL TINTORRO',capacity:1000000,opening:1000000,used:792000,price:1260,loads:0,draws:0,started:Date.now(),viewerOwner:id,lastMovement:''});
 console.log('Inicialización limpia: 1000 L de capacidad, 792 L de consumo y 208 L disponibles.');
});
await db.terminate();
NODE
"${firebase_cli[@]}" deploy --only firestore:rules,hosting --project "$project" --non-interactive
echo 'Despliegue finalizado. Comprueba https://es-el-tintorro.web.app/ y el acceso del responsable.'
