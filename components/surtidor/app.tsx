"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {ArrowDownToLine, CalendarDays, Check, ClipboardList, Droplets, Fuel, Gauge, History, List, LogOut, RefreshCw, SlidersHorizontal, Truck, UserRound, Users} from "lucide-react";
import {call,messageOf} from "@/lib/surtidor/client";
import {AUTO_REFRESH_MS,allowAutoRefresh} from "@/lib/surtidor/performance.mjs";
import {EMPTY,euro,litres,localDate,type Cursor,type Member,type Movement,type View} from "@/lib/surtidor/model";
import {Brand,Dialog,EmptyState,ErrorNote,Gate,Metrics,Receipt,Row,TankPanel,initial} from "./parts";
import {CorrectDraw,Group,MovementForm,PersonDialog,MeterSettings,StationSettings,PriceForm,Setup,ShareDialog,type LinkInfo} from "./forms";

type Tab="panel"|"history"|"people"|"settings";
type Sheet= {type:"draw"|"fill"|"leave"} | {type:"receipt"|"correct";record:Movement} | {type:"person";member:Member} | {type:"link";info:LinkInfo};
const tabs=[{key:"panel" as const,label:"Depósito",icon:Gauge},{key:"history" as const,label:"Movimientos",icon:History},{key:"people" as const,label:"Usuarios",icon:Users},{key:"settings" as const,label:"Configuración",icon:SlidersHorizontal}];
function Nav({tab,choose,owner,location}:{tab:Tab;choose:(k:Tab)=>void;owner:boolean;location:"top"|"bottom"}){
  return <nav className={"nav "+location} aria-label={location==="top"?"Navegación principal":"Navegación móvil"}>{tabs.filter(t=>owner||t.key==="panel"||t.key==="history").map(({key,label,icon:Icon})=><button key={key} type="button" className={tab===key?"current":""} aria-current={tab===key?"page":undefined} onClick={()=>choose(key)}><Icon size={19}/><span>{label}</span></button>)}</nav>;
}
function HistoryView({view,filter,setFilter,onCorrect}:{onCorrect:(m:Movement)=>void;view:View;filter:string;setFilter:(v:string)=>void}){
  const [rows,setRows]=useState<Movement[]>([]),[next,setNext]=useState<Cursor|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const generation=useRef(0);
  const load=useCallback(async(cursor?:Cursor)=>{
    const seq=++generation.current;setBusy(true);setError("");const search=new URLSearchParams({view:"history"});
    if(filter)search.set("person",filter);if(cursor){search.set("time",String(cursor.time));search.set("id",cursor.id);}
    try{const result=await call<{movements:Movement[];next:Cursor|null}>("?"+search);if(seq!==generation.current)return;setRows(old=>cursor?[...old,...result.movements]:result.movements);setNext(result.next);}catch(e){if(seq===generation.current)setError(messageOf(e));}finally{if(seq===generation.current)setBusy(false);}
  },[filter]);
  const m=view.members.find(x=>x.id===(filter||view.me));
  const historySignature=JSON.stringify(view.movements.map(x=>[x.id,x.revision,x.ml,x.cents,x.created]));
  const filterSignature=filter?`${m?.used}:${m?.cost}:${m?.draws}:${m?.unpriced}`:"";
  useEffect(()=>{
    if(!filter){generation.current++;setBusy(false);setRows(view.movements);setNext(view.next);setError("");}
    else{setRows([]);setNext(null);void load();}
    return()=>{generation.current++;};
  },[filter,load,historySignature,filterSignature,view.me]);
  const totals=filter?m:view.recordedTotals;
  return <div className="history-layout"><section className="card padded history-card"><div className="section-title"><h2>{filter?m?.name || "Participante":"Historial"}</h2>{view.role==="owner"&&<label className="filter"><span className="sr-only">Filtrar por persona</span><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Todas las personas</option>{view.members.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}</div>
  {totals&&<div className="ledger-summary" aria-label="Totales de repostajes"><div><small>Litros registrados</small><strong>{litres(totals.used)} L</strong></div><div><small>Importe acumulado</small><strong>{euro(totals.cost)}</strong></div><div><small>Repostajes</small><strong>{totals.draws}</strong></div>{!!totals.unpriced&&<p className="hint">{totals.unpriced} sin importe: solo se suman los importes conocidos.</p>}</div>}
  {view.role==="owner"&&!filter&&<p className="hint">Totales de movimientos registrados, sin incluir el consumo inicial sin historial.</p>}
  {rows.map(x=><div key={x.id}><Row m={x}/>{x.kind==="draw"&&<button className="text-button" onClick={()=>onCorrect(x)}>Corregir repostaje</button>}</div>)}{!rows.length&&!busy&&!error&&<EmptyState title="Aún no hay movimientos">Los registros aparecerán aquí con su fecha e importe.</EmptyState>}
  {busy&&<p className="hint" role="status">Cargando movimientos…</p>}{error&&<ErrorNote>{error} <button type="button" onClick={()=>load(rows.length&&next?next:undefined)} className="text-button">Reintentar</button></ErrorNote>}
  {next&&!busy&&!error&&<button className="btn secondary full" onClick={()=>load(next)}>Ver movimientos anteriores</button>}</section>{view.role==="owner"&&<section className="card padded history-card"><div className="section-title"><h2>Consumo por usuario</h2><span className="count">{view.members.length}</span></div><p className="hint">Pulsa un usuario para consultar sus movimientos.</p><div className="people-list">{view.members.map(p=><button type="button" className={"person-row ledger-person"+(filter===p.id?" selected":"")} aria-pressed={filter===p.id} key={p.id} onClick={()=>setFilter(filter===p.id?"":p.id)}><span className="avatar">{initial(p.name)}</span><span className="person-name"><strong>{p.name}</strong><small>{p.draws} {p.draws===1?"repostaje":"repostajes"}{!p.active?" · Inactivo":""}{p.unpriced?" · "+p.unpriced+" sin importe":""}</small></span><span className="person-sum"><strong>{litres(p.used)} L</strong><small>{euro(p.cost)}</small></span></button>)}</div></section>}</div>;
}
export default function Surtidor(){
  const [view,setView]=useState<View|null>(null),[error,setError]=useState(""),[accessError,setAccessError]=useState(""),[tab,setTab]=useState<Tab>("panel"),[filter,setFilter]=useState(""),[sheet,setSheet]=useState<Sheet|null>(null),[refreshing,setRefreshing]=useState(false);
  const [historyVersion,setHistoryVersion]=useState(0);
  const requestId=useRef(0),joinPending=useRef<string|null>(null);
  const refreshActivity=useRef({pending:0,lastStarted:-Infinity});
  const refresh=useCallback(async()=>{
    const version=++requestId.current;
    refreshActivity.current.pending++;refreshActivity.current.lastStarted=performance.now();
    try{const state=await call<View>();if(version===requestId.current){setView(state);setError("");} }
    catch(e){if(version===requestId.current)setError(messageOf(e));throw e;}
    finally{refreshActivity.current.pending--;}
  },[]);
  const start=useCallback(async(personalToken?:string)=>{
    const hash=new URLSearchParams(location.hash.slice(1)),token=personalToken||hash.get("acceso")||joinPending.current;
    if(token){
      joinPending.current=token; history.replaceState(null,"",location.pathname+location.search);
      try{await call("",{action:"join",token});joinPending.current=null;setAccessError("");setSheet(null);setTab("panel");setFilter("");}
      catch(e){setAccessError(messageOf(e));setView(EMPTY);return;}
    }
    try{await refresh();}catch{setView(v=>v??EMPTY);}
  },[refresh]);
  useEffect(()=>{void start();const h=()=>{void start();};window.addEventListener("hashchange",h);return()=>window.removeEventListener("hashchange",h);},[start]);
  useEffect(()=>{
    if(!view||view.role==="guest")return;
    const sync=()=>{if(allowAutoRefresh({...refreshActivity.current,visible:document.visibilityState==="visible",online:navigator.onLine,now:performance.now()}))void refresh().catch(()=>{});};
    const timer=setInterval(sync,AUTO_REFRESH_MS);window.addEventListener("focus",sync);window.addEventListener("online",sync);document.addEventListener("visibilitychange",sync);
    return()=>{clearInterval(timer);window.removeEventListener("focus",sync);window.removeEventListener("online",sync);document.removeEventListener("visibilitychange",sync);};
  },[view?.role,refresh]);
  useEffect(()=>{if(view?.role==="guest"){setSheet(null);setTab("panel");setFilter("");}},[view?.role]);
  const owner=view?.role==="owner",ready=!!view?.tank&&view.role!=="guest";
  const choose=(k:Tab)=>{setSheet(null);setTab(k);setFilter("");window.scrollTo(0,0);};
  const goHistory=(id="")=>{setSheet(null);setTab("history");setFilter(id);window.scrollTo(0,0);};
  const doRefresh=async()=>{setRefreshing(true);try{await refresh();}catch{}finally{setRefreshing(false);}};
  const onSaved=(m:Movement)=>{setSheet({type:"receipt",record:m});void refresh().catch(()=>{});};
  const retry=()=>{setAccessError("");void start();};
  const mine=view?.members.find(m=>m.id===view.me);
  return <div className={"app "+(ready?"has-nav":"")}><header className="topbar"><div className="bar-inner"><Brand name={view?.tank?.station ?? view?.station}/>{ready&&<Nav tab={tab} choose={choose} owner={owner} location="top"/>}
    {view&&view.role!=="guest"?<div className="profile"><span className="avatar sm">{initial(view.display)}</span><strong>{view.display}</strong>{<button className="leave" aria-label="Salir de este perfil" title="Salir de este perfil" onClick={()=>setSheet({type:"leave"})}><LogOut size={17}/></button>}</div>:<span className="header-note"><Droplets size={18}/><span>Depósito compartido</span></span>}</div></header>
    {!view?<main className="shell loading" aria-busy="true"><div className="spinner"/><p>Abriendo el surtidor…</p></main>:view.role==="guest"?<Gate onJoin={start} error={accessError||error} onRetry={retry}/>:!view.tank&&owner?<>{error&&<div className="shell"><ErrorNote>{error}</ErrorNote></div>}<Setup display={view.display} onDone={refresh}/></>:!view.tank?<Gate onJoin={start} error={error} onRetry={retry}/>:<main className="shell workspace"><div className="page-title"><div><div className="eyebrow dark">{tab==="panel"?<Fuel size={15}/>:tab==="history"?<ClipboardList size={15}/>:tab==="people"?<Users size={15}/>:<SlidersHorizontal size={15}/>} Surtidor compartido</div><h1>{tab==="panel"?"Mi depósito":tab==="history"?"Movimientos":tab==="people"?"Usuarios":"Configuración"}</h1></div>{tab==="panel"&&<button type="button" className="refresh" title="Actualizar datos" aria-label="Actualizar datos" onClick={doRefresh} disabled={refreshing}><RefreshCw size={17} className={refreshing?"spin":""}/><span>Actualizar</span></button>}</div>
    {error&&<ErrorNote>{error} <button className="text-button" onClick={doRefresh}>Reintentar</button></ErrorNote>}
    {tab==="panel"&&<div className="board"><div className="board-main"><TankPanel view={view} onDraw={()=>setSheet({type:"draw"})}/><Metrics view={view}/>{view.role==="member"&&mine&&<section className="card personal-line"><span className="icon-tile"><UserRound size={20}/></span><div><h3>Mi consumo acumulado</h3><span>{litres(mine.used)} L · {euro(mine.cost)}</span></div></section>}</div><div className="board-side"><section className="card padded"><div className="section-title"><h2>{owner?"Últimos movimientos":"Mis últimos repostajes"}</h2><button className="text-button" onClick={()=>goHistory()}>Ver todos</button></div>{view.movements.length?view.movements.slice(0,4).map(m=><Row key={m.id} m={m}/>):<EmptyState title="Sin movimientos todavía">Aquí aparecerá el primer registro del surtidor.</EmptyState>}</section>
    </div></div>}
    {tab==="history"&&<HistoryView key={historyVersion} onCorrect={record=>setSheet({type:"correct",record})} view={view} filter={filter} setFilter={setFilter}/>}
    {tab==="people"&&owner&&<Group view={view} onRefresh={refresh} onLink={info=>setSheet({type:"link",info})} onPerson={member=>setSheet({type:"person",member})}/>}
    {tab==="settings"&&owner&&<div className="group-grid"><MeterSettings key={String(view.tank.meter)+"-"+view.tank.draws} view={view} refresh={refresh}/><StationSettings view={view} refresh={refresh}/><PriceForm view={view} refresh={refresh}/><section className="card padded tank-info"><span className="icon-tile"><Gauge size={22}/></span><h2>Datos del depósito</h2><dl className="details"><div><dt>Capacidad</dt><dd>{litres(view.tank.capacity)} L</dd></div><div><dt>Existencias iniciales</dt><dd>{litres(view.tank.opening)} L</dd></div><div><dt>Entregas recibidas</dt><dd>{litres(view.tank.loads)} L</dd></div><div><dt>Total consumido</dt><dd>{litres(view.tank.used)} L</dd></div><div><dt>Disponible</dt><dd>{litres(view.tank.stock)} L</dd></div></dl></section></div>}
    </main>}
    {ready&&<Nav tab={tab} choose={choose} owner={owner} location="bottom"/>}
    {sheet&&view&&((sheet.type==="draw"||(owner&&sheet.type==="fill"))&&view.tank?<MovementForm kind={sheet.type} view={view} onClose={()=>setSheet(null)} onSaved={onSaved} refresh={refresh}/>:sheet.type==="correct"?<CorrectDraw record={sheet.record} onClose={()=>setSheet(null)} onChanged={()=>{setSheet(null);void refresh().finally(()=>setHistoryVersion(v=>v+1)).catch(()=>{});}}/>:sheet.type==="receipt"?<Receipt onCorrect={()=>setSheet({type:"correct",record:sheet.record})} m={sheet.record} onDone={()=>setSheet(null)}/>:sheet.type==="link"&&owner?<ShareDialog info={sheet.info} onClose={()=>setSheet(null)}/>:sheet.type==="person"&&owner?<PersonDialog member={sheet.member} ownerId={view.me} onClose={()=>setSheet(null)} onRefresh={refresh} onLink={info=>setSheet({type:"link",info})} onHistory={()=>goHistory(sheet.member.id)}/>:sheet.type==="leave"?<Dialog title="Salir de este perfil" onClose={()=>setSheet(null)}><p className="dialog-copy">{owner?"Para volver a administrar el surtidor, inicia sesión con tu cuenta.":`Para volver a repostar como ${view.display}, abre otra vez tu enlace personal.`}</p><div className="actions"><button className="btn secondary" onClick={()=>setSheet(null)}>Cancelar</button><button className="btn primary" onClick={async()=>{try{await call("",{action:"leave"});setSheet(null);setTab("panel");await refresh();}catch(e){setSheet(null);setError(messageOf(e));}}}>Salir del perfil</button></div></Dialog>:null)}
  </div>;
}
