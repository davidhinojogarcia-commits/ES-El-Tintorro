import {readFile} from 'node:fs/promises';
import {before,after,beforeEach,test} from 'node:test';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,writeBatch,serverTimestamp,collection,getDocs,query,where} from 'firebase/firestore';
let env;
const P='a1111111-1111-4111-8111-111111111111',Q='b2222222-2222-4222-8222-222222222222',key='a'.repeat(64),id='c3333333-3333-4333-8333-333333333333';
before(async()=>{env=await initializeTestEnvironment({projectId:'demo-tintorro',firestore:{rules:await readFile(new URL('../firestore.rules',import.meta.url),'utf8')}});});
after(async()=>{await env?.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await Promise.all([
 setDoc(doc(db,'admins','admin'),{role:'owner'}),
 setDoc(doc(db,'people',P),{name:'Participante',active:true,linkVersion:1}),setDoc(doc(db,'people',Q),{name:'Responsable',active:true,linkVersion:1}),
 setDoc(doc(db,'invites',P),{key,version:1}),setDoc(doc(db,'sessions','member'),{personId:P,key}),
 setDoc(doc(db,'tank','main'),{station:'E.S. EL TINTORRO',capacity:1000000,opening:792000,used:792000,price:1260,loads:0,draws:0,started:1,viewerOwner:Q,lastMovement:''})]);});});
const dbOf=u=>env.authenticatedContext(u,{firebase:{sign_in_provider:'anonymous'}}).firestore();
const record=(over={})=>({kind:'draw',personId:P,name:'Participante',ml:10000,price:1260,cents:1260,created:serverTimestamp(),...over});
function draw(db,over={},patch={}){const b=writeBatch(db);b.set(doc(db,'movements',id),record(over));b.update(doc(db,'tank','main'),{used:802000,draws:1,lastMovement:id,...patch});return b.commit();}
test('visitantes sin enlace y usuarios no vinculados no acceden al depósito',async()=>{await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'tank','main')));await assertFails(getDoc(doc(dbOf('stranger'),'tank','main')));});
test('un usuario no puede convertirse en administrador, leer invitaciones ni consultar otro perfil',async()=>{const db=dbOf('member');await assertFails(setDoc(doc(db,'admins','member'),{role:'owner'}));await assertFails(getDoc(doc(db,'invites',P)));await assertFails(getDoc(doc(db,'people',Q)));await assertFails(getDocs(collection(db,'people')));await assertFails(updateDoc(doc(db,'tank','main'),{price:999}));});
test('el enlace correcto permite vincular una sesión, el incorrecto no',async()=>{const db=dbOf('new');await assertFails(setDoc(doc(db,'sessions','new'),{personId:P,key:'b'.repeat(64)}));await assertSucceeds(setDoc(doc(db,'sessions','new'),{personId:P,key}));await assertSucceeds(getDoc(doc(db,'tank','main')));});
test('repostaje atómico válido e historial privado',async()=>{const db=dbOf('member');await assertSucceeds(draw(db));await assertSucceeds(getDocs(query(collection(db,'movements'),where('personId','==',P))));await assertFails(getDocs(collection(db,'movements')));await assertFails(draw(db));});
test('se rechaza un registro sin consumo asociado y un consumo sin registro',async()=>{const db=dbOf('member');await assertFails(setDoc(doc(db,'movements',id),record()));await assertFails(updateDoc(doc(db,'tank','main'),{used:802000,draws:1,lastMovement:id}));});
test('se rechazan el precio o importe falsificado y cambios ajenos al repostaje',async()=>{const db=dbOf('member');await assertFails(draw(db,{cents:0}));await assertFails(draw(db,{price:1,cents:1}));await assertFails(draw(db,{}, {station:'Alterada'}));await assertFails(draw(db,{personId:Q,name:'Responsable'}));});
test('la desactivación invalida sesiones existentes',async()=>{const admin=dbOf('admin');await assertSucceeds(updateDoc(doc(admin,'people',P),{active:false,linkVersion:2}));await assertFails(getDoc(doc(dbOf('member'),'tank','main')));});
test('solo administrador ajusta capacidad y consumo, sin saldo negativo',async()=>{const admin=dbOf('admin');await assertSucceeds(updateDoc(doc(admin,'tank','main'),{capacity:1200000,used:900000}));await assertFails(updateDoc(doc(admin,'tank','main'),{used:1200001}));});

test('el contador físico se comparte, solo el responsable lo calibra y el saldo es independiente',async()=>{
  const adminTank=doc(dbOf('admin'),'tank','main');
  const member=dbOf('member'), memberTank=doc(member,'tank','main');
  await assertFails(updateDoc(memberTank,{meterOffset:11658000}));
  await assertSucceeds(updateDoc(adminTank,{meterOffset:11658000}));
  const readMeter=async()=>{const t=(await getDoc(memberTank)).data();return t.used+t.meterOffset;};
  const {strictEqual}=await import('node:assert');
  strictEqual(await readMeter(),12450000);
  await assertSucceeds(draw(member));
  strictEqual(await readMeter(),12460000);
  await assertFails(updateDoc(adminTank,{used:0}));
  await assertSucceeds(updateDoc(adminTank,{used:0,meterOffset:12460000}));
  strictEqual(await readMeter(),12460000);
});

function correct(db,patch,balance){
  const batch=writeBatch(db);
  batch.update(doc(db,'movements',id),{editedAt:serverTimestamp(),...patch});
  batch.update(doc(db,'tank','main'),{lastMovement:id,...balance});
  return batch.commit();
}
test('corrección y anulación propias con precio original y saldo coordinado',async()=>{
  const db=dbOf('member');
  await assertSucceeds(draw(db));
  await assertSucceeds(updateDoc(doc(dbOf('admin'),'tank','main'),{price:1500}));
  const edit={ml:12000,cents:1512,revision:1}, balance={used:804000,draws:1};
  await assertFails(correct(db,{...edit,cents:1800},balance));
  await assertFails(correct(db,edit,{...balance,used:803000}));
  await assertFails(updateDoc(doc(db,'movements',id),{...edit,editedAt:serverTimestamp()}));
  await assertSucceeds(correct(db,edit,balance));
  await assertSucceeds(correct(db,{voided:true,revision:2},{used:792000,draws:0}));
  await assertFails(correct(db,{voided:true,revision:3},{used:780000,draws:0}));
});
test('solo el administrador puede corregir el repostaje de otra persona',async()=>{
  const admin=dbOf('admin');
  await assertSucceeds(draw(admin,{personId:Q,name:'Responsable'}));
  const patch={ml:5000,cents:630,revision:1},balance={used:797000,draws:1};
  await assertFails(correct(dbOf('member'),patch,balance));
  await assertSucceeds(correct(admin,patch,balance));
});
