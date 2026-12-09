import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const require=createRequire(import.meta.url);
const source=readFileSync(new URL('../components/surtidor/personal-consumption.tsx',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}});
const exports={};
new Function('require','exports',outputText)(require,exports);
const PersonalConsumption=exports.default;
const render=props=>renderToStaticMarkup(createElement(PersonalConsumption,props));
test('el consumo personal presenta los litros y el importe destacado juntos',()=>{
 const html=render({litresLabel:'134 L',costLabel:'168,84 €',draws:4,unpriced:0});
 assert.match(html,/Mi consumo acumulado/);assert.match(html,/<strong>134 L<\/strong>/);
 assert.match(html,/class="personal-cost"><small>Importe acumulado<\/small><strong>168,84 €<\/strong>/);
 assert.match(html,/4 repostajes registrados/);assert.doesNotMatch(html,/sin importe/);
});
test('ceros, singular y aviso de importe desconocido',()=>{
 const empty=render({litresLabel:'0 L',costLabel:'0,00 €',draws:0,unpriced:0});assert.match(empty,/<strong>0 L<\/strong>/);assert.match(empty,/<strong>0,00 €<\/strong>/);
 const unknown=render({litresLabel:'10 L',costLabel:'0,00 €',draws:1,unpriced:1});assert.match(unknown,/1 repostaje registrado/);assert.match(unknown,/1 repostaje sin importe/);
});
