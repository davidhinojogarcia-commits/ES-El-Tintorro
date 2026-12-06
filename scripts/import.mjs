import {readFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {normalize} from './normalize.mjs';
const [source,project,uid,...flags]=process.argv.slice(2);
if(!source)throw Error('Uso: npm run import -- /ruta/privada/surtidor.json PROJECT_ID ADMIN_UID [--apply] [--confirm-stock]');
const data=normalize(JSON.parse(await readFile(source,'utf8')));console.log(JSON.stringify(data.report,null,2));
if(!flags.includes('--apply')){console.log('Simulación: ningún dato escrito.');process.exit(0);}
if(!project||!uid)throw Error('Falta el ID de proyecto o el UID del administrador.');
if(data.report.needsStockConfirmation&&!flags.includes('--confirm-stock'))throw Error('El saldo anterior difiere del calculado. Comprueba el nivel físico y confirma explícitamente con --confirm-stock.');
if(data.people.length*2+data.movements.length+2>500)throw Error('Más de 500 escrituras: preparar importación por lotes revisada.');
const {initializeApp,applicationDefault}=await import('firebase-admin/app');
const {getFirestore,Timestamp}=await import('firebase-admin/firestore');
const {getAuth}=await import('firebase-admin/auth');
const app=initializeApp({credential:applicationDefault(),projectId:project});const db=getFirestore(app);
const admin=await getAuth(app).getUser(uid);if(admin.disabled||!admin.email||!admin.providerData.some(p=>p.providerId==='password'))throw Error('El UID no corresponde a una cuenta activa de correo/contraseña.');
for(const c of ['tank','people','movements','admins','invites','sessions'])if(!(await db.collection(c).limit(1).get()).empty)throw Error('El destino no está vacío: no se modificará.');
const b=db.batch();b.create(db.doc('admins/'+uid),{role:'owner'});b.create(db.doc('tank/main'),data.tank);
for(const {id,...p} of data.people){b.create(db.doc('people/'+id),p);if(p.active&&id!==data.tank.viewerOwner)b.create(db.doc('invites/'+id),{key:randomBytes(32).toString('hex'),version:p.linkVersion});}
for(const {id,created,...m} of data.movements)b.create(db.doc('movements/'+id),{...m,created:Timestamp.fromMillis(created)});
await b.commit();const [p,m,t]=await Promise.all([db.collection('people').count().get(),db.collection('movements').count().get(),db.doc('tank/main').get()]);
if(p.data().count!==data.people.length||m.data().count!==data.movements.length||t.data()?.used!==data.tank.used||t.data()?.capacity!==data.tank.capacity)throw Error('Verificación posterior no conforme. No cambiar usuarios al nuevo sitio.');
console.log('Importación y recuentos verificados. Los enlaces personales nuevos se comparten desde Usuarios.');
