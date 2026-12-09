"use client";
import {useEffect,useState} from 'react';
import {version} from '../package.json';
type InstallEvent=Event & {prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>};
export default function InstallApp(){
 const [installed,setInstalled]=useState(true),[ios,setIOS]=useState(false),[prompt,setPrompt]=useState<InstallEvent|null>(null),[help,setHelp]=useState(false),[hidden,setHidden]=useState(false);
 useEffect(()=>{
  const media=window.matchMedia('(display-mode: standalone)');
  const sync=()=>setInstalled(media.matches||Boolean((navigator as Navigator & {standalone?:boolean}).standalone));
  sync();setIOS(/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1));
  const before=(e:Event)=>{e.preventDefault();setPrompt(e as InstallEvent);};
  const done=()=>{setInstalled(true);setPrompt(null);setHelp(false);};
  window.addEventListener('beforeinstallprompt',before);window.addEventListener('appinstalled',done);media.addEventListener('change',sync);
  if('serviceWorker' in navigator&&window.isSecureContext)void navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{});
  return()=>{window.removeEventListener('beforeinstallprompt',before);window.removeEventListener('appinstalled',done);media.removeEventListener('change',sync);};
 },[]);
 if(installed||hidden)return null;
 async function install(){if(prompt){try{await prompt.prompt();const result=await prompt.userChoice;if(result.outcome==='accepted')setHidden(true);}catch{setHelp(true);}finally{setPrompt(null);}}else setHelp(v=>!v);}
 return <aside className="pwa-install" aria-label="Instalación de El Tintorro"><div className="pwa-install-inner"><img src={"/icon-192.png?v="+version} width="40" height="40" alt=""/><div className="pwa-copy"><strong>El Tintorro</strong><small>Acceso directo desde tu dispositivo</small></div><button type="button" className="pwa-install-button" onClick={install}>Instalar app</button><button type="button" className="pwa-close" aria-label="Ocultar aviso de instalación" onClick={()=>setHidden(true)}>×</button></div>{help&&<div className="pwa-help" role="status">{ios?<>Abre esta página en Safari, pulsa <b>Compartir</b> (o el menú Más), elige <b>Añadir a pantalla de inicio</b>, activa «Abrir como app web» si aparece y confirma. Si la app instalada no conserva tu sesión, vuelve a identificarte.</>:<>Abre el menú de Chrome o de tu navegador y elige <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>. Si estás dentro de WhatsApp, abre el enlace en el navegador primero.</>}</div>}</aside>;
}