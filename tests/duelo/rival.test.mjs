import {test,before,after} from 'node:test'; import assert from 'node:assert/strict';
import {subirServidor,abreChrome,duasAbas,dorme} from './util.mjs';
let S,C; before(async()=>{ [S,C]=await Promise.all([subirServidor({vars:{ICE_VAZIO:'1'}}),abreChrome()]); }); after(async()=>{ C&&await C.fim(); S&&S.parar(); });
const voando=async o=>{ const j=await duasAbas({servidor:S,chrome:C,...o}); await j.entra(); await j.passo(1/30,95); return j; };
const pos='__game.P.pos.toArray()', riv='__duel.D.rival.pos.toArray()', dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
test('segue o adversário',async()=>{ const j=await voando(); await j.a.ev('__game.K.upk=__game.K.left=true'); const tr=[]; let pior=0;
  for(let i=0;i<300;i++){ await j.passo(1/30); tr.push(await j.a.ev(pos)); if(i>30){ const r=await j.b.ev(riv); pior=Math.max(pior,dist(r,tr[i-3])); } }
  assert.ok(pior<15,'erro '+pior); assert.ok(dist(tr[0],tr[299])>500);
  const ang=await j.a.ev('__game.P.q.toArray()').then(q=>j.b.ev('__duel.D.rival.mesh.quaternion.angleTo(__duel.D.rival.mesh.quaternion.clone().fromArray('+JSON.stringify(q)+'))')); assert.ok(ang<.52,'giro '+ang);   // no arcade o avião rola a 3,8 rad/s e o rival é mostrado 3 a 4 quadros atrás
 
  for(const p of [j.a,j.b]) assert.deepEqual(p.erros,[]); await j.fim(); });
test('atraso, perda e troca de ordem não fazem saltar',async()=>{ const j=await voando();
  await j.a.ev('(()=>{let s=7;const r=()=>(s=s*16807%2147483647)/2147483647,N=__duel.NET,f=N.rapido.bind(N),g=__game.step;window.__f=[];N.rapido=m=>{if(r()>.1)__f.push([__t+.04+r()*.08,JSON.parse(JSON.stringify(m))]);};__game.step=d=>{g(d);__f=__f.filter(x=>x[0]>__t||(f(x[1]),false));};})()');
  await j.a.ev('__game.K.upk=__game.K.rightk=true'); await j.passo(1/30,20); let u=await j.b.ev(riv), pior=0; for(let i=0;i<240;i++){ await j.passo(1/30); const r=await j.b.ev(riv), v=await j.b.ev('__duel.D.rival.vel.length()'); pior=Math.max(pior,dist(r,u)-v/30); u=r; }
  assert.ok(pior<10,'salto '+pior); await j.fim(); });
test('sem dados: extrapola pouco, avisa e volta',async()=>{ const j=await voando(); await j.passo(1/30,20); await j.a.ev('window.__r=__duel.NET.rapido;__duel.NET.rapido=()=>{}'); const p0=await j.b.ev(riv), v=await j.b.ev('__duel.D.rival.vel.length()');
  await j.passo(1/30,40); const p1=await j.b.ev(riv); await j.passo(1/30,20); assert.deepEqual(await j.b.ev(riv),p1); assert.ok(dist(p0,p1)<v*.42); await j.passo(1/30,35); assert.match(await j.b.ev('__duel.D.mis.status()'),/adversário sem sinal/);
  await j.a.ev('__duel.NET.rapido=__r'); await j.passo(1/30,10); assert.doesNotMatch(await j.b.ev('__duel.D.mis.status()'),/sem sinal/); await j.fim(); });
test('estado velho é descartado',async()=>{ const j=await voando(); await j.passo(1/30,10); const e=(n,vida)=>'__duel.duelMsg({t:"e",n:'+n+',vida:'+vida+',tm:__t,p:[1,2,3],q:[0,0,0,1],v:[0,0,0],eng:0,gt:1,hp:5,f:0})';
  await j.b.ev(e(1,'__duel.D.rival.vida')); await j.b.ev(e(99999,'__duel.D.rival.vida-1')); await j.passo(1/30,5); assert.equal(await j.b.ev('__duel.D.rival.hp'),100); assert.ok(dist(await j.b.ev(riv),[1,2,3])>1000); await j.fim(); });
test('modelo: pós-combustor, trem e trava',async()=>{ const j=await voando(); for(const p of [j.a,j.b]) await p.ate('__game.P.mesh.userData.real',20000,'modelo 3D');
  await j.a.ev('__game.P.thr=1'); await j.b.ev('__game.P.thr=.5'); await j.passo(1/30,90); const fogo='.userData.flames.map(f=>f.visible)', pw='.userData.flames[0].children.find(c=>c.isMesh||c.children.length)';
  assert.deepEqual(await j.b.ev('__duel.D.rival.mesh'+fogo),[true,true]); assert.deepEqual(await j.b.ev('__game.P.mesh'+fogo),[false,false]); assert.deepEqual(await j.a.ev('__duel.D.rival.mesh'+fogo),[false,false]);
  const brilho=m=>'(()=>{let v;'+m+'.userData.flames[0].traverse(o=>{if(o.material&&o.material.uniforms)v=o.material.uniforms.pw.value});return v})()'; assert.ok(await j.b.ev(brilho('__duel.D.rival.mesh'))>.5); assert.ok(await j.b.ev(brilho('__game.P.mesh'))<.01);
  const perna='.userData.gearRig.legs[0].pv.visible'; assert.equal(await j.b.ev('__duel.D.rival.mesh'+perna),false); await j.a.ev('__game.P.gearT=0;__game.P.gear=true'); await j.passo(1/30,8); assert.equal(await j.b.ev('__duel.D.rival.mesh'+perna),true); assert.equal(await j.b.ev('__game.P.mesh'+perna),false); await j.a.ev('__game.P.gearT=1;__game.P.gear=false');
  await j.b.ev('__game.set({w:2})'); await j.a.ev('__game.P.thr=1'); for(let i=0;i<40&&dist(await j.a.ev(pos),await j.b.ev(pos))>13000;i++) await j.passo(1/30,15); await j.passo(1/30,40); const f=await j.b.ev('__game.info()'); assert.equal(f.tgt,'Adversário'); assert.ok(f.lockT>1);
  await j.b.ev('__game.set({cam:0})'); await j.passo(1/30,2); assert.equal(await j.b.ev('__duel.D.rival.mesh.visible'),true); for(const p of [j.a,j.b]) assert.deepEqual(p.erros,[]); await j.fim(); });
