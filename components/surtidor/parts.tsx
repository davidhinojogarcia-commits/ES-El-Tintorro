"use client";
import {useEffect,useId,useRef,useState,type FormEvent,type ReactNode} from "react";
import {ArrowDownToLine, ArrowUpFromLine, BadgeEuro, Check, CircleAlert, Droplet, Droplets, Fuel, Gauge, LockKeyhole, Plus, SlidersHorizontal, Truck, UserRound, X} from "lucide-react";
import {euro,litres,localDate,unitPrice,type Movement,type View} from "@/lib/surtidor/model";
import {fuelBarColor} from "@/lib/surtidor/performance.mjs";

export function Brand({name="E.S. EL TINTORRO"}:{name?:string}){return <div className="brand"><span aria-hidden="true">⛽</span><span>{name}<small>Control de gasoil</small></span></div>;}
export const initial=(name:string)=>name.trim().split(/\s+/).slice(0,2).map(p=>p.charAt(0)).join("").toLocaleUpperCase("es");
export function ErrorNote({children}:{children:ReactNode}){return <div role="alert" className="error-note"><CircleAlert size={18}/><span>{children}</span></div>;}
export function EmptyState({title,children}:{title:string;children?:ReactNode}){return <div className="empty"><span className="empty-icon"><Droplets size={23}/></span><strong>{title}</strong>{children&&<p>{children}</p>}</div>;}
export function NumberField({label,value,onChange,unit,placeholder,autoFocus,id,hint,disabled}:{label:string;value:string;onChange:(s:string)=>void;unit:string;placeholder?:string;autoFocus?:boolean;id?:string;hint?:string;disabled?:boolean}){
  const generated=useId(),fieldId=id || generated;
  return <div className="field"><label htmlFor={fieldId}>{label}</label><div className="number-entry"><input id={fieldId} inputMode="decimal" type="text" autoComplete="off" autoFocus={autoFocus} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder || "0"} maxLength={14} disabled={disabled} aria-describedby={hint?fieldId+"-hint":undefined}/><span>{unit}</span></div>{hint&&<small id={fieldId+"-hint"}>{hint}</small>}</div>;
}
export function TankDrawing({level=null}:{level?:number|null}){
  const id=useId().replace(/[^a-zA-Z0-9_-]/g,""),bounded=Math.min(100,Math.max(0,level??0)),y=122-78*bounded/100;
  return <svg className="tank-drawing" viewBox="0 0 235 151" fill="none" aria-hidden="true">
    <defs><clipPath id={id}><rect x="28" y="46" width="178" height="77" rx="34"/></clipPath><pattern id={id+"grid"} x="0" y="0" width="13" height="13" patternUnits="userSpaceOnUse"><path d="M13 0H0V13" stroke="currentColor" opacity=".21" strokeWidth=".7"/></pattern></defs>
    <rect x="2" y="14" width="230" height="130" fill={"url(#"+id+"grid)"}/>
    <g stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round">
      <path d="M61 122l-3 13m15-12-2 12m88-12 2 12m10-13 3 13M50 136h29m76 0h27"/>
      <path d="M70 45V33h23v12m-27-12v-5h31v5m52 11V33m-6-3a6 6 0 1 0 12 0 6 6 0 0 0-12 0zm6 0 2-2"/>
      <rect x="27" y="44" width="180" height="81" rx="35"/>
    </g>
    {level!==null&&<g clipPath={"url(#"+id+")"}><path d={"M22 "+y+" Q50 "+(y-3)+" 80 "+y+" T140 "+y+" T210 "+y+" V125H22Z"} fill="currentColor" opacity=".40"/><path d={"M22 "+y+" Q50 "+(y-3)+" 80 "+y+" T140 "+y+" T210 "+y} stroke="currentColor"/></g>}
    <g stroke="currentColor" opacity=".85" strokeWidth="1.5"><path d="M65 47c-14 17-14 59 0 75m101-75c15 17 15 59 0 75M207 77h8v15h-9m9-7h9m-4-7v14"/><path d="M37 67h12m-13 8h7m-8 9h12m-11 9h7m-5 9h10" opacity=".8"/></g>
  </svg>;
}
export function Gate({error,onRetry,onJoin}:{error:string;onRetry:()=>void;onJoin:(token:string)=>Promise<void>}){
  const [link,setLink]=useState("");
  const [invalid,setInvalid]=useState(false);
  const [busy,setBusy]=useState(false);
  async function activate(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    let token:string|null;
    try {
      const url=new URL(link.trim());
      token=new URLSearchParams(url.hash.slice(1)).get("acceso");
      if(url.origin!==location.origin || url.pathname!=="/" || !token) throw new Error();
    } catch {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setBusy(true);
    try { await onJoin(token); } finally { setBusy(false); }
  }
  return <main className="shell gate"><section className="gate-hero"><div className="gate-text"><div className="eyebrow"><Fuel size={16}/> Depósito compartido</div><h1>Control de gasoil</h1><p>Registra los litros que repostas y consulta su importe desde el móvil.</p></div><div className="gate-tank"><TankDrawing/></div></section>
  {error&&<ErrorNote>{error} <button type="button" className="text-button" onClick={onRetry}>Volver a intentar</button></ErrorNote>}
  <div className="gate-grid"><section className="card gate-action"><span className="icon-tile"><UserRound size={23}/></span><h2>Voy a repostar</h2><p>Copia tu enlace personal de WhatsApp y pégalo aquí para activar tu perfil en esta aplicación.</p>
    <form onSubmit={activate}>
      <label htmlFor="personal-link">Enlace personal</label>
      <input id="personal-link" type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} required value={link} onChange={e=>{setLink(e.target.value);setInvalid(false);}}/>
      {invalid&&<ErrorNote>Copia el enlace completo que te envió el responsable.</ErrorNote>}
      <button className="btn primary" type="submit" disabled={busy}>{busy?"Activando…":"Activar mi perfil"}</button>
    </form></section><section className="card gate-action"><span className="icon-tile muted"><SlidersHorizontal size={23}/></span><h2>Gestiono el depósito</h2><p>Entra para configurar el depósito, el precio y dar acceso a las personas que repostan.</p><a className="btn primary" href="/admin" target="_top"><LockKeyhole size={17}/>Acceso del responsable</a></section></div></main>;
}
export function TankPanel({view,onDraw}:{view:View;onDraw:()=>void}){
  const t=view.tank!,level=t.stock/t.capacity*100,percent=level===0||level===100?String(level):level<1?"<1":level>99?">99":String(Math.round(level));
  return <section className="tank-card" aria-label="Nivel del depósito"><div className="tank-row"><div><div className="eyebrow"><Droplet size={16}/> Gasoil disponible</div><div className="level-number">{litres(t.stock)} <span>L</span></div><p>de {litres(t.capacity)} L de capacidad</p></div><TankDrawing level={level}/></div>
  <div className="gauge-label"><span>Nivel del depósito</span><strong>{percent} %</strong></div><div className="meter" role="meter" aria-label="Depósito" aria-valuemin={0} aria-valuemax={t.capacity/1000} aria-valuenow={t.stock/1000}><span style={{width:level+"%",backgroundColor:fuelBarColor(level),transition:"width .25s ease, background-color .25s ease"}}/></div>
  <button className="btn lime" onClick={onDraw} disabled={t.stock<=0}><Plus size={19}/>{t.stock<=0?"Depósito vacío":"Registrar repostaje"}</button></section>;
}
export function Metrics({view}:{view:View}) {
  const t=view.tank!;
  return <div className="metrics"><article className="metric"><div><span className="metric-icon"><Fuel size={19}/></span><span>Contador total del surtidor</span></div>
    {t.meter===null?<p>Pendiente de lectura inicial</p>:<strong>{litres(t.meter)} <small>L</small></strong>}</article><article className="metric"><div><span className="metric-icon"><ArrowUpFromLine size={19}/></span><span>{view.role==="owner"?"Litros registrados del ciclo":"Mis litros del ciclo"}</span></div><strong>{litres(view.recordedTotals.used)} <small>L</small></strong><p>{view.recordedTotals.draws} {view.recordedTotals.draws===1?"repostaje registrado":"repostajes registrados"}</p></article><article className="metric"><div><span className="metric-icon yellow"><BadgeEuro size={20}/></span><span>Precio actual</span></div><strong>{unitPrice(t.price)} <small>€/L</small></strong><p>Por litro repostado</p></article><article className="metric"><div><span className="metric-icon yellow"><BadgeEuro size={20}/></span><span>{view.role==="owner"?"Importe acumulado del ciclo":"Mis repostajes · importe"}</span></div><strong>{euro(view.recordedTotals.cost)}</strong><p>{view.recordedTotals.unpriced>0?`${view.recordedTotals.unpriced} sin importe; total conocido`:"Total de repostajes registrados"}</p></article></div>;
}
export function Row({m}:{m:Movement}){
  const fill=m.kind==="fill";
  return <div className="movement"><span className={"row-icon "+(fill?"fill":"")} aria-hidden="true">{fill?<Truck size={19}/>:<Fuel size={18}/>}</span><div className="movement-detail"><strong>{fill?"Entrega al depósito":m.name}</strong><small>{localDate(m.created)}</small></div><div className="movement-numbers"><strong>{fill?"+":""}{litres(m.ml)} L</strong><small>{fill?"Entrada":euro(m.cents || 0)}{!fill&&m.price!==null&&<span className="row-price"> · {unitPrice(m.price)} €/L</span>}</small></div></div>;
}
export function Dialog({title,children,onClose,busy=false}:{title:string;children:ReactNode;onClose:()=>void;busy?:boolean}){
  const ref=useRef<HTMLDialogElement>(null),id=useId();
  useEffect(()=>{const d=ref.current;if(!d)return;d.showModal();const prev=document.body.style.overflow;document.body.style.overflow="hidden";return()=>{d.close();document.body.style.overflow=prev;};},[]);
  return <dialog ref={ref} className="dialog" aria-labelledby={id} onCancel={e=>{e.preventDefault();if(!busy)onClose();}} onClick={e=>{if(e.target===ref.current && !busy)onClose();}}><div className="dialog-body"><div className="dialog-heading"><h2 id={id}>{title}</h2><button aria-label="Cerrar" type="button" className="icon-button" disabled={busy} onClick={onClose}><X size={21}/></button></div>{children}</div></dialog>;
}
export function Receipt({m,onDone,onCorrect}:{m:Movement;onCorrect:()=>void;onDone:()=>void}){
  const fill=m.kind==="fill";
  return <Dialog title={fill?"Entrega registrada":"Repostaje registrado"} onClose={onDone}><div className="receipt"><span className="success-icon"><Check size={26}/></span><p>{fill?"Litros añadidos al depósito":"Importe a pagar"}</p><div className="receipt-value">{fill?litres(m.ml)+" L":euro(m.cents || 0)}</div></div><dl className="details"><div><dt>Persona</dt><dd>{m.name}</dd></div><div><dt>Litros</dt><dd>{litres(m.ml)} L</dd></div>{m.price!==null&&<div><dt>Precio aplicado</dt><dd>{unitPrice(m.price)} €/L</dd></div>}<div><dt>Fecha</dt><dd>{localDate(m.created,true)}</dd></div></dl><button autoFocus className="btn primary full" onClick={onDone}>Hecho</button>{!fill&&<button className="text-button" onClick={onCorrect}>Corregir repostaje</button>}</Dialog>;
}
export const panelIcons={level:Gauge,draw:Fuel,fill:ArrowDownToLine};
