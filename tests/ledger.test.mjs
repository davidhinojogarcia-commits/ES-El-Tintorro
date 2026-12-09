import test from 'node:test';
import assert from 'node:assert/strict';
import {recordedSummary} from '../lib/surtidor/performance.mjs';
test('importe registrado: precios históricos, sin entregas ni anulados, con correcciones y sin importe identificados',()=>{
 const rows=[{kind:'draw',personId:'a',ml:10000,cents:1260},{kind:'draw',personId:'a',ml:20000,cents:3000},{kind:'draw',personId:'b',ml:5000,cents:700},{kind:'draw',personId:'b',ml:12000,cents:null},{kind:'draw',personId:'a',ml:100000,cents:12600,voided:true},{kind:'fill',personId:'a',ml:100000,cents:10000}];
 const s=recordedSummary(rows);
 assert.deepEqual(s.total,{used:47000,cost:4960,draws:4,unpriced:1});
 assert.deepEqual(s.people.get('a'),{used:30000,cost:4260,draws:2});
 assert.deepEqual(s.people.get('b'),{used:17000,cost:700,draws:2});
 assert.equal(s.unpriced.get('b'),1);
 assert.equal(s.unpriced.get('a'),undefined);
});
test('acumulados de todas las páginas y usuario autorizado, incluidos ceros',()=>{
 const rows=Array.from({length:80},(_,i)=>({kind:'draw',personId:i%2?'a':'b',ml:1000,cents:126}));
 assert.deepEqual(recordedSummary(rows).total,{used:80000,cost:10080,draws:80,unpriced:0});
 assert.deepEqual(recordedSummary(rows.filter(m=>m.personId==='a')).total,{used:40000,cost:5040,draws:40,unpriced:0});
 assert.deepEqual(recordedSummary([]).total,{used:0,cost:0,draws:0,unpriced:0});
});
