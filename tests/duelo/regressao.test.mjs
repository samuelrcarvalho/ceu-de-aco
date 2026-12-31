// A campanha tem de voar exatamente como antes do duelo. referencia.json é do voo arcade, gravada com o index.html do main, que não tem duelo:
//   GRAVA=676498e node --test tests/duelo/regressao.test.mjs
// A preferência "arc" no navegador só serve para gravar com versões antigas, que ainda tinham o modo realista.
import {test} from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import {execFileSync} from 'node:child_process';
import {subirArquivos,abreChrome,PARADO,SEMENTE,RAIZ} from './util.mjs';
const REF=path.join(RAIZ,'tests/duelo/referencia.json'), G=process.env.GRAVA;
const voa=i=>`(()=>{ const g=__game,r=[]; g.startMission(${i}); const K=g.K; for(const k in K) K[k]=false; K.thrUp=true;
  for(let f=0;f<1800;f++){ const t=f/30; const y=g.P.pos.y,sobe=-g.P.mesh.getWorldDirection(g.P.vel.clone()).y; K.upk=g.P.speed>85&&y<900&&sobe<.25||t>40&&t<43; K.down=y>1200&&sobe>0; K.left=t>30&&t<30.3; K.rightk=t>36&&t<36.3; K.fire=t>20&&t<21; if(f===750) g.action('gear'); if(f%300===299) g.action('fire'); if(f%400===399) g.action('flare'); if(f%500===0) g.action('weapon');
    g.step(1/30); if(f%150===149) r.push([g.P.pos.x,g.P.pos.y,g.P.pos.z,g.P.hp,g.P.fuel,...g.info().ammo,g.info().alive,g.missiles().length].map(v=>+v.toFixed(6))); } return r; })()`;
test('missões e replay iguais aos de antes',async()=>{ const s=await subirArquivos({index:G&&execFileSync('git',['show',G+':index.html'],{cwd:RAIZ,encoding:'utf8',maxBuffer:1e8})}), c=await abreChrome();
  try{ const r={}; await Promise.all([0,1,3].map(async i=>{ const p=await c.aba(s.url,SEMENTE+PARADO+'localStorage.setItem("ceudeaco_voo","arc");'); await p.ate('__game.P.mesh.userData.real',20000,'modelo 3D');   // o carregamento do modelo gasta sorteios: antes dele, a semente da missão varia
      r[i]=await p.ev(voa(i));
      const fim=await p.ev(`(()=>{ const g=__game; g.action('pause'); g.rep.start(); for(let k=0;k<4000&&g.rep.st().i<g.rep.rec().dt.length;k++) g.step(1/30); return {bad:g.rep.st().bad,i:g.rep.st().i,n:g.rep.rec().dt.length,x:+g.P.pos.x.toFixed(6)}; })()`);
      assert.equal(fim.bad,false); assert.equal(fim.i,fim.n); assert.ok(fim.n>300); assert.equal(fim.x,r[i].at(-1)[0]); assert.deepEqual(p.erros,[]); }));
    if(process.env.VE) for(const i in r) console.log(i,r[i].map(v=>[Math.round(v[1]),v[3],v.slice(5).join('/')].join(' ')).join(' | '));
    for(const i in r) assert.ok(r[i].at(-1)[1]>400,'o avião '+i+' decolou e segue voando');
    if(G) fs.writeFileSync(REF,JSON.stringify(r)+'\n'); else assert.deepEqual(r,JSON.parse(fs.readFileSync(REF,'utf8')));
  }finally{ await c.fim(); s.parar(); } });
