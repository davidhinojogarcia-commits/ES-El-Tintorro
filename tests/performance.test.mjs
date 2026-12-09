import test from 'node:test';
import assert from 'node:assert/strict';
import {AUTO_REFRESH_MS,AUTO_REFRESH_MIN_GAP_MS,allowAutoRefresh,totalsByPerson,fuelBarColor} from '../lib/surtidor/performance.mjs';
test('los cuatro colores mantienen los límites exactos del depósito',()=>{
 for(const [level,color] of [[0,'#f87171'],[14.999,'#f87171'],[15,'#fb923c'],[34.999,'#fb923c'],[35,'#facc15'],[60,'#facc15'],[60.001,'#86ef75'],[100,'#86ef75']])assert.equal(fuelBarColor(level),color);
});
test('acumulados en una pasada equivalen al cálculo previo por persona, incluso con entradas, correcciones y céntimos nulos',()=>{
 const rows=[{kind:'draw',personId:'a',ml:10000,cents:1260},{kind:'draw',personId:'b',ml:5000,cents:630},{kind:'fill',personId:'a',ml:100000,cents:null},{kind:'draw',personId:'a',ml:1234,cents:null},{kind:'draw',personId:'b',ml:12000,cents:1512}];
 const totals=totalsByPerson(rows);
 for(const id of ['a','b','c']){
  const old=rows.filter(m=>m.kind==='draw'&&m.personId===id);
  assert.deepEqual(totals.get(id)??{used:0,cost:0,draws:0},{used:old.reduce((n,m)=>n+m.ml,0),cost:old.reduce((n,m)=>n+(m.cents??0),0),draws:old.length});
 }
 assert.equal(totalsByPerson([]).size,0);
});
test('acumulados de un historial extenso no mezclan usuarios ni pierden movimientos',()=>{
 const rows=Array.from({length:10000},(_,i)=>({kind:'draw',personId:String(i%100),ml:1000,cents:126}));
 const totals=totalsByPerson(rows);assert.equal(totals.size,100);
 for(const value of totals.values())assert.deepEqual(value,{used:100000,cost:12600,draws:100});
});
test('actualización automática sin ráfagas, sin solaparse y sin consultar en segundo plano',()=>{
 const state={visible:true,online:true,pending:0,lastStarted:1000,now:6000};
 assert.equal(AUTO_REFRESH_MS,60000);assert.equal(AUTO_REFRESH_MIN_GAP_MS,5000);
 assert.equal(allowAutoRefresh(state),true);
 assert.equal(allowAutoRefresh({...state,visible:false}),false);
 assert.equal(allowAutoRefresh({...state,online:false}),false);
 assert.equal(allowAutoRefresh({...state,pending:1}),false);
 assert.equal(allowAutoRefresh({...state,pending:2}),false);
 assert.equal(allowAutoRefresh({...state,now:5999}),false);
 assert.equal(allowAutoRefresh({...state,lastStarted:-Infinity}),true);
});
