"use client";
import {useRef,useState, type FormEvent} from "react";
import {BadgeEuro, Check, ClipboardCopy, Copy, ExternalLink, Fuel, Link2, LockKeyhole, Plus, Share2, Truck, Users} from "lucide-react";
import {ApiError,call,messageOf} from "@/lib/surtidor/client";
import {amountCents,euro,FIRST_CAPACITY_L,litres,MAX_PRICE_MILLS,MAX_VOLUME_ML,milli,unitPrice,type Member,type Movement,type View} from "@/lib/surtidor/model";
import {Dialog,ErrorNote,NumberField,TankDrawing,initial} from "./parts";

export function Setup({display,onDone}:{display:string;onDone:()=>Promise<void>}) {
  const [cap,setCap]=useState(String(FIRST_CAPACITY_L)),[opening,setOpening]=useState(""),[price,setPrice]=useState(""),[name,setName]=useState(display || "David"),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  async function submit(e:FormEvent){
    e.preventDefault();if(busy)return;setError("");
    const c=milli(cap),o=milli(opening),p=milli(price);
    if(c===null || c<=0 || c>MAX_VOLUME_ML) return setError("Indica una capacidad válida en litros.");
    if(o===null || o>c) return setError("Indica los litros que contiene ahora el bombo, entre 0 y su capacidad.");
    if(!p || p>MAX_PRICE_MILLS) return setError("Indica un precio por litro válido, con hasta tres decimales.");
    if(!name.trim()) return setError("Escribe tu nombre para identificar tus propios repostajes.");
    setBusy(true);try {await call("",{action:"setup",capacity:c,opening:o,price:p,name:name.trim()});await onDone();}catch(e){setError(messageOf(e));}finally{setBusy(false);}
  }
  return <main className="shell setup"><div className="setup-intro"><div className="eyebrow dark"><Fuel size={16}/> Puesta en marcha</div><h1>Configura tu depósito</h1><p>Introduce los litros que contiene hoy el bombo. Este será el punto de partida para calcular lo que queda después de cada repostaje.</p><div className="setup-drawing"><TankDrawing/></div></div><form className="card setup-form" onSubmit={submit}><h2>Datos iniciales</h2><NumberField label="Capacidad del bombo" unit="L" value={cap} onChange={setCap}/><NumberField label="Litros que hay ahora" unit="L" value={opening} onChange={setOpening} placeholder="Cantidad actual" hint="Si está vacío, introduce 0."/><NumberField label="Precio del gasoil" unit="€/L" value={price} onChange={setPrice} placeholder="Precio por litro" hint="Puedes usar hasta tres decimales y cambiarlo después."/><div className="field"><label htmlFor="owner-name">Tu nombre</label><input id="owner-name" maxLength={50} autoComplete="given-name" value={name} onChange={e=>setName(e.target.value)}/></div>{error&&<ErrorNote>{error}</ErrorNote>}<button className="btn primary full" disabled={busy}><Check size={18}/>{busy?"Guardando…":"Guardar y abrir el depósito"}</button></form></main>;
}
type Draft={cycle?:number;id:string;kind:"draw"|"fill";me:string;ml:number;price:number|null;person:string};
function getPending(me:string,kind:"draw"|"fill"):Draft|null {
  try{const item=JSON.parse(sessionStorage.getItem("surtidor.draft."+me+"."+kind) || "null") as Draft|null;return item?.me===me && item.kind===kind && typeof item.id==="string" && Number.isSafeInteger(item.ml)?item:null;}catch{return null;}
}
function storeDraft(draft:Draft,drop=false){
  try{const key="surtidor.draft."+draft.me+"."+draft.kind;if(drop) sessionStorage.removeItem(key);else sessionStorage.setItem(key,JSON.stringify(draft));}catch{/* The tab may be in private mode. */}
}
export function MovementForm({view,kind,onClose,onSaved,refresh}:{view:View;kind:"draw"|"fill";onClose:()=>void;onSaved:(m:Movement)=>void;refresh:()=>Promise<void>}) {
  const own=view.me!,t=view.tank!,fill=kind==="fill";
  const [savedDraft]=useState(()=>getPending(own,kind));
  const [formCycle]=useState(t.cycleNumber);
  const pendingRef=useRef<Draft|null>(savedDraft);
  const [raw,setRaw]=useState(savedDraft ? String(savedDraft.ml/1000).replace(".",","):""),[person,setPerson]=useState(savedDraft?.person || own);
  const [quoted,setQuoted]=useState(savedDraft?.price ?? t.price),[error,setError]=useState(""),[busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(!!savedDraft);
  const [available,setAvailable]=useState(t.stock);
  const ml=milli(raw),limit=fill?t.capacity-available:available,locked=busy||uncertain;
  function clearDraft(){if(pendingRef.current)storeDraft(pendingRef.current,true);pendingRef.current=null;setUncertain(false);}
  function changeRaw(v:string){if(!locked){setRaw(v);setError("");clearDraft();}}
  async function submit(e:FormEvent){
    e.preventDefault();if(busy)return;setError("");
    if(!ml || ml>MAX_VOLUME_ML) return setError("Introduce los litros del surtidor. Puedes utilizar hasta tres decimales.");
    if(!uncertain && ml>limit) return setError(fill?"La entrega supera el espacio libre.":"La cantidad supera los litros disponibles.");
    let d=pendingRef.current;
    if(!d){ d={id:crypto.randomUUID(),cycle:formCycle,me:own,person,ml,kind,price:fill?null:quoted};pendingRef.current=d;storeDraft(d);}
    setBusy(true);
    try {
      const result=await call<{receipt:Movement}>("",{action:d.kind,id:d.id,person:d.person,ml:d.ml,price:d.price,cycle:d.cycle??1});
      clearDraft();onSaved(result.receipt);
    } catch(e) {
      setError(messageOf(e));
      if(e instanceof ApiError && e.status>=400 && e.status<500){
        clearDraft();
        try { const latest=await call<View>(); if(latest.tank){setQuoted(latest.tank.price);setAvailable(latest.tank.stock);} await refresh(); } catch { /* Leave the server error on screen. */ }
      } else setUncertain(true);
    } finally {setBusy(false);}
  }
  return <Dialog title={fill?"Añadir entrega de gasoil":"Registrar repostaje"} onClose={onClose} busy={busy}><form className="form" onSubmit={submit}>
    {fill?<div className="context"><Truck size={18}/><span>Espacio libre <strong>{litres(limit)} L</strong></span></div>:view.role==="owner"&&view.members.filter(x=>x.active).length>1 ? <div className="field"><label htmlFor="for-person">Persona que reposta</label><select id="for-person" disabled={locked} value={person} onChange={e=>{setPerson(e.target.value);clearDraft();}}>{view.members.filter(x=>x.active).map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></div>:<div className="context"><span className="avatar sm">{initial(view.display)}</span><span>Repostar como <strong>{view.display}</strong></span></div>}
    <NumberField autoFocus={!savedDraft} label={fill?"Litros entregados":"Litros que marca el surtidor"} unit="L" value={raw} onChange={changeRaw} placeholder="0,00" disabled={locked}/>
    {!fill&&!uncertain&&<div className="presets" aria-label="Cantidades frecuentes">{[10,20,50].map(n=><button type="button" disabled={busy||n*1000>limit} key={n} onClick={()=>changeRaw(String(n))}>{n} L</button>)}</div>}
    {fill?<div className="quote"><div><span>Nivel tras la entrega</span><strong>{litres(available+(ml || 0))} L</strong></div><small>Capacidad de {litres(t.capacity)} L</small></div>:<div className="quote" aria-live="polite"><div><span>Importe a pagar</span><strong>{euro(amountCents(ml || 0,quoted))}</strong></div><small>{unitPrice(quoted)} €/L{ml?" × "+litres(ml)+" L":""}</small></div>}
    {uncertain&&<p className="hint">Hay un envío pendiente de confirmar. Reintenta con los mismos datos para recuperar el justificante sin duplicarlo.</p>}
    {error&&<ErrorNote>{error}</ErrorNote>}
    <button className="btn primary full" disabled={busy||!ml}>{fill?<Truck size={17}/>:<Fuel size={17}/>} {busy?"Guardando…":uncertain?"Confirmar envío pendiente":fill?"Confirmar entrega":"Confirmar repostaje"}</button>
  </form></Dialog>;
}
export function PriceForm({view,refresh}:{view:View;refresh:()=>Promise<void>}){
  const [value,setValue]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[success,setSuccess]=useState(false);
  async function submit(e:FormEvent){
    e.preventDefault();if(busy)return;setSuccess(false);setError("");const p=milli(value);
    if(!p||p>MAX_PRICE_MILLS)return setError("Introduce un precio válido con hasta tres decimales.");
    setBusy(true);try{await call("",{action:"price",price:p,previous:view.tank!.price});await refresh();setValue("");setSuccess(true);}catch(e){setError(messageOf(e));try{await refresh();}catch{}}finally{setBusy(false);}
  }
  return <form className="card form settings-card" onSubmit={submit}><span className="icon-tile yellow"><BadgeEuro size={23}/></span><h2>Precio por litro</h2><p>El precio vigente es <strong>{unitPrice(view.tank!.price)} €/L</strong>. El nuevo precio se aplica a los siguientes repostajes.</p><NumberField label="Nuevo precio" unit="€/L" value={value} onChange={s=>{setValue(s);setSuccess(false);}} placeholder={unitPrice(view.tank!.price)}/>{error&&<ErrorNote>{error}</ErrorNote>}{success&&<div className="inline-success" role="status"><Check size={17}/> Precio actualizado.</div>}<button className="btn primary" disabled={busy||!value}>{busy?"Guardando…":"Guardar precio"}</button></form>;
}
export type LinkInfo={name:string;id:string;token:string};
export function Group({view,onRefresh,onLink,onPerson}:{view:View;onRefresh:()=>Promise<void>;onLink:(v:LinkInfo)=>void;onPerson:(m:Member)=>void}){
  const [name,setName]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  async function add(e:FormEvent){
    e.preventDefault();if(busy||!name.trim())return;setBusy(true);setError("");
    try{const result=await call<LinkInfo>("",{action:"add",name});setName("");await onRefresh();onLink(result);}catch(e){setError(messageOf(e));}finally{setBusy(false);}
  }
  return <div className="group-grid"><section className="card padded"><div className="section-title"><h2>Consumos por persona</h2><span className="count">{view.members.length}</span></div><div className="people-list">{view.members.map(m=><button className="person-row" key={m.id} onClick={()=>onPerson(m)}><span className="avatar">{initial(m.name)}</span><span className="person-name"><strong>{m.name}</strong><small>{m.id===view.me?"Responsable":!m.active?"Acceso desactivado":m.draws+" "+(m.draws===1?"repostaje":"repostajes")}</small></span><span className="person-sum"><strong>{litres(m.used)} L</strong><small>{euro(m.cost)}</small></span></button>)}</div></section><form className="card padded form add-person" onSubmit={add}><span className="icon-tile"><Users size={22}/></span><h2>Añadir participante</h2><p>Comparte su enlace personal para que cada repostaje quede a su nombre.</p><div className="field"><label htmlFor="member-name">Nombre o alias</label><input id="member-name" value={name} maxLength={50} placeholder="Nombre del participante" onChange={e=>setName(e.target.value)}/></div>{error&&<ErrorNote>{error}</ErrorNote>}<button className="btn primary" disabled={busy||!name.trim()}><Plus size={17}/>{busy?"Creando…":"Crear acceso personal"}</button></form></div>;
}
export function PersonDialog({member,ownerId,onClose,onRefresh,onLink,onHistory}:{member:Member;ownerId:string|null;onClose:()=>void;onRefresh:()=>Promise<void>;onLink:(v:LinkInfo)=>void;onHistory:()=>void}){
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[confirm,setConfirm]=useState<"disable"|"rotate"|null>(null);
  async function action(a:"link"|"rotate"|"disable"){
    if(busy)return;setError("");setBusy(true);
    try{const result=await call<LinkInfo>("",{action:a,person:member.id});await onRefresh();if(a==="disable")onClose();else onLink(result);}catch(e){setError(messageOf(e));}finally{setBusy(false);}
  }
  return <Dialog title={member.name} onClose={onClose} busy={busy}><div className="person-summary"><span><small>Consumo</small><strong>{litres(member.used)} L</strong></span><span><small>Importe acumulado</small><strong>{euro(member.cost)}</strong></span></div><div className="form stack"><button className="btn secondary full" onClick={onHistory}>Ver sus movimientos</button>{member.id!==ownerId&&<>{confirm?<div className="confirm-box"><p>{confirm==="disable"?"Su enlace dejará de funcionar. Los repostajes que ya hizo se conservarán.":"La persona necesitará el nuevo enlace para volver a registrar repostajes."}</p><div className="actions"><button className="btn secondary" onClick={()=>setConfirm(null)} disabled={busy}>Cancelar</button><button className="btn primary" onClick={()=>action(confirm)} disabled={busy}>{confirm==="disable"?"Desactivar acceso":"Crear nuevo enlace"}</button></div></div>:<>{!!member.active&&<button className="btn primary full" onClick={()=>action("link")} disabled={busy}><Share2 size={17}/>Compartir enlace personal</button>}<button className="text-button" onClick={()=>member.active?setConfirm("rotate"):action("rotate")} disabled={busy}>{member.active?"Renovar enlace":"Reactivar acceso"}</button>{!!member.active&&<button className="text-button danger" disabled={busy} onClick={()=>setConfirm("disable")}>Desactivar acceso</button>}</>}</>}{error&&<ErrorNote>{error}</ErrorNote>}</div></Dialog>;
}
export function ShareDialog({info,onClose}:{info:LinkInfo;onClose:()=>void}){
  const [copied,setCopied]=useState(false),[fallback,setFallback]=useState(false),input=useRef<HTMLInputElement>(null);
  const url=location.origin+"/#acceso="+info.token;
  async function copy(){try{await navigator.clipboard.writeText(url);setCopied(true);}catch{setFallback(true);setTimeout(()=>input.current?.select(),30);}}
  async function share(){if(navigator.share){try{await navigator.share({title:"Mi acceso al surtidor",text:"Acceso al surtidor de "+info.name,url});}catch(e){if(!(e instanceof Error && e.name==="AbortError")) await copy();}}else await copy();}
  return <Dialog title="Acceso personal" onClose={onClose}><div className="share-card"><span className="avatar xl">{initial(info.name)}</span><h3>{info.name}</h3><span><LockKeyhole size={15}/> Enlace privado</span></div><p className="dialog-copy">Envíaselo solo a {info.name}. Los repostajes hechos con este enlace llevarán su nombre.</p><div className="form stack"><button className="btn primary full" onClick={share}><Share2 size={18}/>Compartir enlace</button><button className="btn secondary full" onClick={copy}>{copied?<Check size={18}/>:<Copy size={18}/>} {copied?"Enlace copiado":"Copiar enlace"}</button>{fallback&&<div className="field"><label htmlFor="copy-link">Selecciona y copia su enlace</label><input ref={input} id="copy-link" readOnly value={url} onFocus={e=>e.target.select()}/></div>}</div></Dialog>;
}

export function StationSettings({view,refresh}:{view:View;refresh:()=>Promise<void>}) {
  const tank=view.tank!;
  const [base,setBase]=useState(tank),[name,setName]=useState(tank.station),[capacity,setCapacity]=useState(String(tank.capacity/1000)),[stock,setStock]=useState(String(tank.stock/1000));
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const [pending,setPending]=useState<{capacity:number;stock:number;manual:boolean;id:string}|null>(null);
  function sync(t:typeof tank){setBase(t);setCapacity(String(t.capacity/1000));setStock(String(t.stock/1000));setName(t.station);}
  async function reload(){const current=(await call<View>()).tank!;sync(current);await refresh();}
  async function saveName(e:FormEvent){e.preventDefault();if(busy)return;setBusy(true);setError("");setNotice("");try{await call("",{action:"station",station:name,previous:base.station});await reload();setNotice("Nombre guardado.");}catch(e){setError(messageOf(e));}finally{setBusy(false);}}
  async function commit(p:{capacity:number;stock:number;manual:boolean;id:string},closes:boolean){
    if(busy)return;setBusy(true);setError("");setNotice("");
    try{
      await call("",{action:"balances",...p,closes,oldCapacity:base.capacity,oldUsed:base.used,oldDraws:base.draws,oldLastMovement:base.lastMovement,oldLastBalanceEvent:base.lastBalanceEvent,oldCycle:base.cycleNumber});
      setPending(null);await reload();setNotice(closes?"Ciclo cerrado y archivado. Nuevo ciclo iniciado.":"Saldo guardado sin reiniciar el ciclo.");
    }catch(e){setPending(null);setError(messageOf(e));}finally{setBusy(false);}
  }
  function prepare(e:FormEvent){e.preventDefault();if(busy)return;setError("");setNotice("");const c=milli(capacity),s=milli(stock);
    if(c===null||c<=0||c>MAX_VOLUME_ML||s===null||s>c){setError("El saldo debe estar entre cero y la capacidad.");return;}
    if(c===base.capacity&&s===base.stock){setNotice("No hay cambios de saldo.");return;}
    const p={capacity:c,stock:s,manual:false,id:crypto.randomUUID()};
    if(s>base.stock)setPending(p);else void commit(p,false);
  }
  return <section className="card padded"><h2>Estación de servicio</h2>
    <form className="form" onSubmit={saveName}><div className="field"><label htmlFor="station-name">Nombre de la estación</label><input id="station-name" required maxLength={50} value={name} onChange={e=>setName(e.target.value)}/></div><button className="btn secondary" disabled={busy}>Guardar nombre</button></form>
    <h2>Saldos del depósito</h2><form className="form" onSubmit={prepare}>
    <NumberField label="Capacidad del depósito" unit="L" value={capacity} onChange={setCapacity}/>
    <NumberField label="Saldo disponible real" unit="L" value={stock} onChange={setStock} hint="Introduce los litros que contiene el depósito después de la carga o ajuste."/>
    <div className="quote"><div><span>Saldo actual registrado</span><strong>{litres(base.stock)} L</strong></div><small>Ciclo {base.cycleNumber} · El contador físico no se reinicia.</small></div>
    <button className="btn primary" disabled={busy}>Guardar saldo</button></form>
    <button type="button" className="btn secondary full" disabled={busy} onClick={()=>setPending({capacity:base.capacity,stock:base.stock,manual:true,id:crypto.randomUUID()})}>Iniciar nuevo ciclo manualmente</button>
    {notice&&<p role="status">{notice}</p>}{error&&<ErrorNote>{error}</ErrorNote>}
    <button type="button" className="text-button" disabled={busy} onClick={async()=>{setBusy(true);try{await reload();setError("");setNotice("Datos actualizados.");}catch(e){setError(messageOf(e));}finally{setBusy(false);}}}>Recargar valores actuales</button>
    {pending&&<Dialog title={pending.manual?"Cerrar ciclo actual":"Aumento del saldo del depósito"} onClose={()=>setPending(null)} busy={busy}>
      <dl className="details"><div><dt>Saldo anterior</dt><dd>{litres(base.stock)} L</dd></div><div><dt>Nuevo saldo</dt><dd>{litres(pending.stock)} L</dd></div><div><dt>Variación</dt><dd>{pending.stock>=base.stock?"+":""}{litres(pending.stock-base.stock)} L</dd></div></dl>
      <p className="dialog-copy">Al abrir un nuevo ciclo, los litros, euros y repostajes acumulados pasan a Históricos. El saldo disponible y el contador físico se conservan según los valores indicados.</p>
      <div className="form stack"><button type="button" className="btn primary full" disabled={busy} onClick={()=>void commit(pending,true)}>{busy?"Guardando…":"Confirmar e iniciar nuevo ciclo"}</button>{!pending.manual&&<button type="button" className="btn secondary full" disabled={busy} onClick={()=>void commit(pending,false)}>Guardar sin reiniciar</button>}<button type="button" className="text-button" disabled={busy} onClick={()=>setPending(null)}>Cancelar</button></div>
    </Dialog>}
  </section>;
}

export function MeterSettings({view,refresh}:{view:View;refresh:()=>Promise<void>}) {
  const tank=view.tank!;
  const [value,setValue]=useState(tank.meter===null?"":String(tank.meter/1000));
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[saved,setSaved]=useState(false);
  async function save(e:FormEvent){
    e.preventDefault();
    const reading=milli(value);
    if(reading===null){setError("Introduce los litros con hasta tres decimales.");return;}
    setBusy(true);setError("");setSaved(false);
    try{
      await call("",{action:"meter",value:reading,previous:tank.meter,draws:tank.draws});
      setSaved(true);await refresh();
    }catch(e){setError(messageOf(e));}finally{setBusy(false);}
  }
  return <section className="card padded"><h2>Contador del surtidor</h2>
    <form className="form" onSubmit={save}>
      <NumberField label="Lectura actual del contador físico" unit="L" value={value}
        onChange={v=>{setValue(v);setSaved(false);}} hint="Copia los litros que marca el surtidor. Cada repostaje se sumará a esta lectura."/>
      {error&&<ErrorNote>{error} <button type="button" className="text-button" onClick={()=>void refresh().catch(e=>setError(messageOf(e)))}>Recargar depósito</button></ErrorNote>}
      {saved&&<p role="status">Lectura guardada.</p>}
      <button className="btn primary" disabled={busy}>{busy?"Guardando…":"Guardar lectura"}</button>
    </form></section>;
}

export function CorrectDraw({record,onClose,onChanged}:{record:Movement;onClose:()=>void;onChanged:()=>void}){
  const [value,setValue]=useState(String(record.ml/1000)),[confirm,setConfirm]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const ml=milli(value);
  async function submit(cancel:boolean){
    if(busy)return;
    setBusy(true);setError("");
    try{
      await call("",{action:"correctDraw",id:record.id,revision:record.revision??0,ml,cancel});
      onChanged();
    }catch(e){setError(messageOf(e));}finally{setBusy(false);}
  }
  return <Dialog title={confirm?"¿Anular este repostaje?":"Corregir repostaje"} onClose={onClose} busy={busy}>
    <p>{record.name} · {litres(record.ml)} L</p>
    {confirm?<p>Se devolverán {litres(record.ml)} L al saldo del depósito y se retirará el importe del consumo de esta persona.</p>:
      <><NumberField label="Litros correctos" unit="L" value={value} onChange={setValue}/>
      {record.price!==null && ml!==null && <p>Importe corregido: {euro(amountCents(ml,record.price))}</p>}</>}
    {error&&<ErrorNote>{error}</ErrorNote>}
    <div className="actions">
      <button className="btn primary" disabled={busy||(!confirm&&(ml===null||ml<=0||ml===record.ml||ml>MAX_VOLUME_ML))} onClick={()=>submit(confirm)}>{confirm?"Confirmar anulación":"Guardar corrección"}</button>
      <button className="text-button" disabled={busy} onClick={()=>{setConfirm(!confirm);setError("");}}>{confirm?"Volver":"Anular repostaje"}</button>
    </div></Dialog>;
}
