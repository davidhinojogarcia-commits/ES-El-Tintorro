import {signInAnonymously,signOut} from 'firebase/auth';
import {collection,doc,getDocFromServer,getDocsFromServer,query,where,runTransaction,setDoc,writeBatch,serverTimestamp,Timestamp,type DocumentData} from 'firebase/firestore';
import {firebase} from './firebase';
import {recordedSummary} from './performance.mjs';
import {EMPTY,MAX_PRICE_MILLS,MAX_VOLUME_ML,amountCents,type View,type Movement,type Member,type Tank} from './model';
export class ApiError extends Error {constructor(public status:number,message:string){super(message);}}
export const messageOf=(e:unknown)=>e instanceof Error?e.message:'No se ha podido completar la operación.';
const fail=(s:number,m:string):never=>{throw new ApiError(s,m);};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const int=(x:unknown,min:number,max:number)=>{if(typeof x!=='number'||!Number.isSafeInteger(x)||x<min||x>max)return fail(400,'Revisa el valor introducido.');return x;};
const nameOf=(x:unknown)=>{const s=typeof x==='string'?x.trim().replace(/\s+/g,' '):'';if(!s||s.length>50)return fail(400,'Escribe un nombre válido.');return s;};
const secret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
const tokenFor=(id:string,key:string)=>id+'.'+key;
const permission=(e:unknown)=> (e as {code?:string})?.code==='permission-denied';
type Actor={role:'owner'|'member';id:string;name:string};
async function actor():Promise<Actor|null>{
  const {db,auth}=firebase();await auth.authStateReady();const uid=auth.currentUser?.uid;if(!uid)return null;
  const a=await getDocFromServer(doc(db,'admins',uid));
  if(a.exists()) {const t=await getDocFromServer(doc(db,'tank','main'));const id=t.data()?.viewerOwner;if(!id)return null;const p=await getDocFromServer(doc(db,'people',id));return {role:'owner',id,name:p.data()?.name||'Responsable'};}
  const s=await getDocFromServer(doc(db,'sessions',uid));if(!s.exists())return null;
  const id=s.data().personId;try{const p=await getDocFromServer(doc(db,'people',id));if(p.exists())return {role:'member',id,name:p.data().name};}catch(e){if(!permission(e))throw e;}return null;
}
function movementOf(id:string,d:DocumentData):Movement{return {revision:d.revision??0,id,kind:d.kind,personId:d.personId,name:d.name,ml:d.ml,price:d.price,cents:d.cents,created:d.created instanceof Timestamp?d.created.toMillis():d.created};}
async function movements(a:Actor,filter?:string):Promise<Movement[]>{const {db}=firebase();const who=a.role==='member'?a.id:filter;const c=collection(db,'movements');const snap=await getDocsFromServer(who?query(c,where('personId','==',who)):c);return snap.docs.filter(x=>x.data().voided!==true).map(x=>movementOf(x.id,x.data())).sort((x,y)=>y.created-x.created||y.id.localeCompare(x.id));}
function page(rows:Movement[],params?:URLSearchParams){const id=params?.get('id'),time=Number(params?.get('time'));if(id)rows=rows.filter(x=>x.created<time||(x.created===time&&x.id<id));const visible=rows.slice(0,35),last=visible.at(-1);return {movements:visible,next:rows.length>35&&last?{time:last.created,id:last.id}:null};}
async function read(a:Actor):Promise<View>{const {db}=firebase();const [t,p,rows]=await Promise.all([getDocFromServer(doc(db,'tank','main')),a.role==='owner'?getDocsFromServer(collection(db,'people')):getDocFromServer(doc(db,'people',a.id)),movements(a)]);const data=t.data();if(!data)return fail(409,'No se ha restaurado el depósito.');const tank:Tank={station:data.station,capacity:data.capacity,opening:data.opening,price:data.price,stock:data.capacity-data.used,meter:data.meterOffset == null ? null : data.meterOffset + data.used,used:data.used,loads:data.loads,draws:data.draws,started:data.started,viewerOwner:data.viewerOwner};const docs='docs' in p?p.docs:[p],summary=recordedSummary(rows);const members:Member[]=docs.map(x=>{const d=x.data()!;return {id:x.id,name:d.name,active:d.active?1:0,...(summary.people.get(x.id)??{used:0,cost:0,draws:0}),unpriced:summary.unpriced.get(x.id)??0};}).sort((x,y)=>y.active-x.active||x.name.localeCompare(y.name,'es'));return {role:a.role,me:a.id,display:a.name,tank,members,recordedTotals:summary.total,...page(rows)};}
async function execute(path:string,input?:Record<string,unknown>):Promise<unknown>{
  const {db,auth}=firebase();await auth.authStateReady();
  if(input?.action==='join'){
    const t=String(input.token??'').split('.');if(t.length!==2||!uuid.test(t[0])||!/^[a-f0-9]{64}$/.test(t[1]))return fail(403,'Pide al responsable tu nuevo enlace personal.');
    if(auth.currentUser&&!auth.currentUser.isAnonymous)await signOut(auth);
    const user=auth.currentUser??(await signInAnonymously(auth)).user;
    await setDoc(doc(db,'sessions',user.uid),{personId:t[0],key:t[1]});return {ok:true};
  }
  if(input?.action==='leave'){await signOut(auth);return {ok:true};}
  const a=await actor();if(!a){if(input||path)return fail(403,'Abre tu enlace personal.');return EMPTY;}
  if(!input){const params=new URLSearchParams(path.replace(/^\?/,''));return params.get('view')==='history'?page(await movements(a,params.get('person')||undefined),params):read(a);}
  const action=input.action, tr=doc(db,'tank','main');
  if(action==='draw'){
    const id=String(input.id??''),personId=a.role==='owner'?String(input.person??a.id):a.id;
    if(!uuid.test(id)||!uuid.test(personId))return fail(400,'Reabre el formulario de repostaje.');
    const ml=int(input.ml,1,MAX_VOLUME_ML),price=int(input.price,1,MAX_PRICE_MILLS),mr=doc(db,'movements',id),pr=doc(db,'people',personId);
    const receipt=await runTransaction(db,async tx=>{
      const existing=await tx.get(mr);if(existing.exists()){const m=movementOf(id,existing.data());if(m.personId!==personId||m.kind!=='draw'||m.ml!==ml||m.price!==price)return fail(409,'El movimiento ya está registrado con otros datos.');return m;}
      const [ts,ps]=await Promise.all([tx.get(tr),tx.get(pr)]);const t=ts.data(),p=ps.data();if(!t||!p?.active)return fail(409,'Acceso no disponible.');if(t.price!==price)return fail(409,'Ha cambiado el precio por litro.');if(ml>t.capacity-t.used)return fail(409,'No quedan esos litros en el depósito.');
      const cents=amountCents(ml,price);const m={kind:'draw' as const,personId,name:p.name,ml,price,cents};tx.set(mr,{...m,created:serverTimestamp()});tx.update(tr,{used:t.used+ml,draws:t.draws+1,lastMovement:id});return null;
    });return {receipt:receipt??movementOf(id,(await getDocFromServer(mr)).data()!)};
  }
  if(action==='correctDraw'){
    const id=String(input.id);
    if(!uuid.test(id))return fail(400,'Repostaje desconocido.');
    const ref=doc(db,'movements',id);
    await runTransaction(db,async tx=>{
      const [movement,tank]=await Promise.all([tx.get(ref),tx.get(tr)]);
      const m=movement.data(), t=tank.data();
      if(!m || !t || m.kind!=='draw' || (a.role!=='owner' && m.personId!==a.id))
        return fail(403,'Solo puedes corregir tus repostajes.');
      if(m.voided || (m.revision??0)!==input.revision)
        return fail(409,'Este repostaje ya ha cambiado. Cierra y actualiza Movimientos.');
      const cancel=input.cancel===true;
      const ml=cancel?0:int(input.ml,1,MAX_VOLUME_ML);
      if(ml===m.ml)return;
      const used=t.used+ml-m.ml, draws=t.draws-(cancel?1:0);
      if(used<0 || used>t.capacity || draws<0 || (t.meterOffset!=null && used+t.meterOffset<0))
        return fail(409,'La corrección dejaría un saldo fuera de rango. Consulta al responsable.');
      const patch=cancel?{voided:true}:{ml,cents:m.price==null?null:amountCents(ml,m.price)};
      tx.update(ref,{...patch,revision:(m.revision??0)+1,editedAt:serverTimestamp()});
      tx.update(tr,{used,draws,lastMovement:id});
    });
    return {ok:true};
  }
  if(a.role!=='owner')return fail(403,'Solo el administrador puede realizar esta operación.');
  if(action==='meter'){
    await runTransaction(db,async tx=>{
      const tank=(await tx.get(tr)).data()!;
      const reading=tank.meterOffset == null ? null : tank.used + tank.meterOffset;
      if(reading!==input.previous || tank.draws!==input.draws)
        return fail(409,'Hay una lectura más reciente. Recarga el depósito antes de ajustar el contador.');
      const value=int(input.value,0,9_999_999_999);
      tx.update(tr,{meterOffset:value-tank.used});
    });
    return {ok:true};
  }
  if(action==='station'||action==='price'||action==='balances'){
    await runTransaction(db,async tx=>{const t=(await tx.get(tr)).data()!;
      if(action==='station'){if(t.station!==input.previous)return fail(409,'El nombre ha cambiado.');tx.update(tr,{station:nameOf(input.station)});}
      else if(action==='price'){if(t.price!==input.previous)return fail(409,'El precio ha cambiado.');tx.update(tr,{price:int(input.price,1,MAX_PRICE_MILLS)});}
      else{if(t.used!==input.oldUsed||t.capacity!==input.oldCapacity)return fail(409,'El saldo ha cambiado. Actualiza los datos.');const capacity=int(input.capacity,1,MAX_VOLUME_ML),used=int(input.used,0,capacity);tx.update(tr,{capacity,used,...(t.meterOffset == null ? {} : {meterOffset:t.meterOffset+t.used-used})});}
    });return {ok:true};
  }
  if(action==='add'){
    const name=nameOf(input.name),people=await getDocsFromServer(collection(db,'people'));if(people.docs.some(p=>String(p.data().name).toLocaleLowerCase('es')===name.toLocaleLowerCase('es')))return fail(409,'Ya hay una persona con ese nombre.');
    const id=crypto.randomUUID(),key=secret(),b=writeBatch(db);b.set(doc(db,'people',id),{name,active:true,linkVersion:1});b.set(doc(db,'invites',id),{key,version:1});await b.commit();return {id,name,token:tokenFor(id,key)};
  }
  if(action==='link'||action==='rotate'||action==='disable'){
    const id=String(input.person??'');if(!uuid.test(id)||id===a.id)return fail(400,'Elige un participante.');const pr=doc(db,'people',id),ir=doc(db,'invites',id);
    return runTransaction(db,async tx=>{const p=(await tx.get(pr)).data(),i=(await tx.get(ir)).data();if(!p)return fail(404,'No existe el participante.');if(action==='link'){if(!p.active||!i)return fail(409,'El acceso no está activo.');return {id,name:p.name,token:tokenFor(id,i.key)};}
      const version=p.linkVersion+1;if(action==='disable'){tx.update(pr,{active:false,linkVersion:version});tx.delete(ir);return {ok:true};}const key=secret();tx.update(pr,{active:true,linkVersion:version});tx.set(ir,{key,version});return {id,name:p.name,token:tokenFor(id,key)};
    });
  }
  return fail(400,'Operación no disponible.');
}
export async function call<T>(path='',data?:Record<string,unknown>,_signal?:AbortSignal):Promise<T>{try{return await execute(path,data) as T;}catch(e){if(e instanceof ApiError)throw e;if(permission(e))throw new ApiError(403,'Acceso no autorizado o enlace caducado.');throw new ApiError(503,messageOf(e));}}
