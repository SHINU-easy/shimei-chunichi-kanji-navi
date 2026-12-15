import { transformSync } from 'esbuild';
import fs from 'fs';
const src = fs.readFileSync('widgets.jsx', 'utf8');
const out = transformSync(src, { loader: 'jsx', jsxFactory: 'h', format: 'esm' }).code;
const prelude = `
const VARS={'--cds-text-primary':'#1f2328','--cds-text-secondary':'#59606a','--cds-chart-axis':'#8a9099','--cds-chart-grid':'#d5d9de','--cds-chart-categorical-1':'#2f6db5','--cds-chart-categorical-2':'#c2612f','--cds-chart-categorical-3':'#2f9363','--cds-chart-status-good':'#2e8b57','--cds-chart-status-warning':'#c98500'};
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const att=k=>k.startsWith('data-')||['viewBox','refX','refY','markerWidth','markerHeight'].includes(k)?k:k.replace(/[A-Z]/g,m=>'-'+m.toLowerCase());
const val=v=>String(v).replace(/var\\((--[a-z0-9-]+)\\)/g,(_,n)=>VARS[n]||'#000');
function h(tag,props,...kids){const a=Object.entries(props||{}).map(([k,v])=>' '+att(k)+'="'+esc(val(v)).replace(/"/g,'&quot;')+'"').join('');
const flat=kids.flat(Infinity).map(c=>typeof c==='string'&&!c.startsWith('<')?esc(c):String(c)).join('');
return '<'+tag+a+(tag==='svg'?' xmlns="http://www.w3.org/2000/svg"':'')+'>'+flat+'</'+tag+'>';}
`;
fs.writeFileSync('widgets_built.mjs', prelude + out);
const m = await import('./widgets_built.mjs?' + Date.now());
for (const k of ['w1','w2','w3','w4']) fs.writeFileSync(k + '.svg', m[k]());
console.log('ok');
