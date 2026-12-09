/** @param {ReadonlyArray<{created:number}>} rows @param {number|null} start @param {number|null} end */
export function rowsInPeriod(rows,start,end){
 return rows.filter(row=>(start===null||row.created>=start)&&(end===null||row.created<end));
}
/** @param {{capacity:number,used:number,meterOffset?:number|null}} old @param {number} capacity @param {number} stock */
export function balancePatch(old,capacity,stock){
 if(!Number.isSafeInteger(capacity)||capacity<=0||capacity>1000000000||!Number.isSafeInteger(stock)||stock<0||stock>capacity)throw new Error('Saldo fuera de rango.');
 const used=capacity-stock;
 return {capacity,used,...(old.meterOffset==null?{}:{meterOffset:old.meterOffset+old.used-used})};
}