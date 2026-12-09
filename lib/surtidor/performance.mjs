// Pure helpers shared by the UI and regression tests. No persistent user cache.
export const AUTO_REFRESH_MS = 60_000;
export const AUTO_REFRESH_MIN_GAP_MS = 5_000;
/**
 * @param {{visible:boolean,online:boolean,pending:number,lastStarted:number,now:number}} state
 */
export function allowAutoRefresh({visible,online,pending,lastStarted,now}){
 return visible && online && pending===0 && now-lastStarted>=AUTO_REFRESH_MIN_GAP_MS;
}
/**
 * @param {ReadonlyArray<{kind:string,personId:string,ml:number,cents:number|null}>} rows
 */
export function totalsByPerson(rows){
 /** @type {Map<string,{used:number,cost:number,draws:number}>} */
 const totals=new Map();
 for(const row of rows){
  if(row.kind!=='draw')continue;
  const total=totals.get(row.personId)??{used:0,cost:0,draws:0};
  total.used+=row.ml;total.cost+=row.cents??0;total.draws++;
  totals.set(row.personId,total);
 }
 return totals;
}
/** @param {number} level */
export function fuelBarColor(level){
 return level>60?'#86ef75':level>=35?'#facc15':level>=15?'#fb923c':'#f87171';
}

/**
 * Calculate the ledger summary from the complete authorized history, not the current page or tank balance.
 * @param {ReadonlyArray<{kind:string,personId:string,ml:number,cents:number|null,voided?:boolean}>} rows
 */
export function recordedSummary(rows){
 const valid=rows.filter(row=>row.kind==='draw' && row.voided!==true);
 const people=totalsByPerson(valid);
 /** @type {Map<string,number>} */
 const unpriced=new Map();
 const total={used:0,cost:0,draws:0,unpriced:0};
 for(const [id,p] of people){total.used+=p.used;total.cost+=p.cost;total.draws+=p.draws;}
 for(const row of valid){if(row.cents==null){total.unpriced++;unpriced.set(row.personId,(unpriced.get(row.personId)??0)+1);}}
 return {people,unpriced,total};
}
