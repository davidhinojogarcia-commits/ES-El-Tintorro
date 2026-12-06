// Pure migration: source snapshots remain unchanged; millilitres are integers.
export function normalize(source){
  if(!Array.isArray(source?.people)||!Array.isArray(source?.tank)||source.tank.length!==1||!Array.isArray(source?.movements))throw Error('Formato de respaldo no válido.');
  const t=source.tank[0], people=source.people, movements=source.movements;
  const integer=(n,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  const id=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if(!integer(t.capacity_ml,1,1e9)||!integer(t.opening_ml,0,t.capacity_ml)||!integer(t.price_mills,1,1e5)||!integer(t.started,0)||typeof t.station!=='string'||!t.station.trim()||t.station.length>50)throw Error('Depósito no válido.');
  const ids=new Set(),peopleMap=new Map();
  for(const p of people){if(!id.test(p.id)||ids.has(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>50||!integer(p.link_version,1)||![0,1].includes(p.active))throw Error('Usuario no válido o duplicado.');ids.add(p.id);peopleMap.set(p.id,p);}
  if(!peopleMap.get(t.owner_id)?.active)throw Error('No existe responsable activo.');
  const moveIds=new Set();let consumed=0,loads=0,draws=0;
  const records=movements.map(m=>{if(!id.test(m.id)||moveIds.has(m.id)||!ids.has(m.person_id)||!integer(m.ml,1,1e9)||!integer(m.created,0)||!['draw','fill'].includes(m.kind))throw Error('Movimiento no válido o duplicado.');moveIds.add(m.id);
    if(m.kind==='draw'){if(!integer(m.price_mills,1,1e5)||!integer(m.amount_cents,0)||m.amount_cents!==Math.floor((m.ml*m.price_mills+5000)/10000))throw Error('Importe histórico no válido.');consumed+=m.ml;draws++;}else{if(m.price_mills!=null||m.amount_cents!=null)throw Error('Entrega histórica no válida.');loads+=m.ml;}
    return {id:m.id,kind:m.kind,personId:m.person_id,name:peopleMap.get(m.person_id).name,ml:m.ml,price:m.price_mills??null,cents:m.amount_cents??null,created:m.created};});
  if(!Number.isSafeInteger(t.used_correction??0)||!Number.isSafeInteger(t.stock_correction??0))throw Error('Correcciones no válidas.');
  const used=consumed+(t.used_correction??0),legacyStock=t.opening_ml+(t.stock_correction??0)+loads-consumed;
  if(!integer(used,0,t.capacity_ml))throw Error('El consumo excede la capacidad: reconciliación manual necesaria.');
  const tank={station:t.station,capacity:t.capacity_ml,opening:t.opening_ml,price:t.price_mills,used,loads,draws,started:t.started,viewerOwner:t.owner_id,lastMovement:''};
  return {tank,people:people.map(p=>({id:p.id,name:p.name,active:!!p.active,linkVersion:p.link_version})),movements:records,report:{people:people.length,movements:records.length,capacityL:tank.capacity/1000,consumedL:tank.used/1000,stockL:(tank.capacity-tank.used)/1000,legacyStockL:legacyStock/1000,needsStockConfirmation:legacyStock!==tank.capacity-tank.used}};
}
