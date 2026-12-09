import test from 'node:test';
import assert from 'node:assert/strict';
import {rowsInPeriod,balancePatch} from '../lib/surtidor/cycles.mjs';
import {recordedSummary} from '../lib/surtidor/performance.mjs';
test('los cierres separan movimientos sin perder ni duplicar los de la frontera',()=>{
 const rows=[{created:10,kind:'draw',personId:'a',ml:10000,cents:1260},{created:20,kind:'draw',personId:'b',ml:20000,cents:2520},{created:30,kind:'draw',personId:'a',ml:5000,cents:630}];
 assert.deepEqual(rowsInPeriod(rows,null,20),[rows[0]]);
 assert.deepEqual(rowsInPeriod(rows,20,30),[rows[1]]);
 assert.deepEqual(rowsInPeriod(rows,30,null),[rows[2]]);
 assert.deepEqual(recordedSummary(rowsInPeriod(rows,31,null)).total,{used:0,cost:0,draws:0,unpriced:0});
 assert.equal(recordedSummary(rowsInPeriod(rows,null,20)).total.cost,1260);
});
test('recarga o cierre manual conserva el contador físico, incluso si cambia capacidad',()=>{
 const t={capacity:1000000,used:926000,meterOffset:3982000};
 for(const [capacity,stock] of [[1000000,1000000],[1200000,800000],[1000000,74000]]){
 const patch=balancePatch(t,capacity,stock);assert.equal(patch.capacity-patch.used,stock);assert.equal(patch.used+patch.meterOffset,4908000);
 }
 assert.deepEqual(balancePatch({capacity:1000000,used:926000},1000000,1000000),{capacity:1000000,used:0});
 assert.throws(()=>balancePatch(t,1000000,1000001));
});
