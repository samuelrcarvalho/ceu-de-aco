// Pacote da CrazyGames: conteúdo, SDK (falso), avisos de jogo, toque, idioma, letras, física e capturas.
import {readdir,stat} from 'node:fs/promises';
import {execFileSync,execFile} from 'node:child_process';
import {join} from 'node:path';
import {open,eq,ok,fim,RAIZ} from './cdp.mjs';
import {mkdirSync} from 'node:fs';
const root=join(RAIZ,'dist-cg'), parte=process.argv[2];
// Sem argumento: monta o pacote e roda as três partes ao mesmo tempo. `fotos <pasta>`: só as capturas de tela, sobre o pacote já montado.
if(!parte){
  execFileSync('node',[join(RAIZ,'tools/build-cg.mjs')],{stdio:'inherit'});
  const r=await Promise.all(['jogo','sdk','fisica'].map(n=>new Promise(f=>execFile('node',[import.meta.filename,n],(e,o,err)=>{ console.log('== '+n+'\n'+o+err); f(!e); }))));
  process.exit(r.every(Boolean)?0:1);
}
const LOOP='window.__noLoop=true; { let s=11; Math.random=()=>(s=s*16807%2147483647)/2147483647; }';
const sdk=({locale='en-US',device='desktop',init='Promise.resolve()',env='crazygames'}={})=>`window.ev=[]; window.CrazyGames={SDK:{environment:'${env}',init:()=>${init},
  get game(){ if('${env}'==='disabled') throw Error('disabled'); return {gameplayStart(){ev.push('start')},gameplayStop(){ev.push('stop')}}; }, get user(){ if('${env}'==='disabled') throw Error('disabled'); return {systemInfo:{locale:'${locale}',device:{type:'${device}'}}}; }}};`;
const abre=(o={})=>open({root,lang:'en-US',init:LOOP,...o,fetch:u=>/crazygames-sdk-v3/.test(u)?(o.sdk||sdk(o)):undefined});

if(parte==='jogo'){
// --- pacote
const lista=execFileSync('unzip',['-Z1',root+'.zip'],{encoding:'utf8'}).trim().split('\n');
ok('zip tem index.html na raiz',lista.includes('index.html')); eq('zip sem sobras',lista.filter(f=>/gbu32|tests|docs|DS_Store|\.md$/.test(f)),[]);
const mb=(await stat(root+'.zip')).size/1048576; ok('zip menor que 20 MB',mb<20,mb); console.log('      '+mb.toFixed(1)+' MB, '+lista.length+' entradas');
let soma=0; for(const f of await readdir(root,{recursive:true,withFileTypes:true})) if(f.isFile()) soma+=(await stat(join(f.parentPath,f.name))).size; ok('pasta menor que 20 MB',soma/1048576<20,soma);

// --- avisos de jogo
{ const p=await abre(), ev=()=>p.ev('ev.slice()'), G=c=>p.ev(`(()=>{ const G=__game; ${c}; })()`), passo='G.step(1/60);';
  await p.ev('__dbg.renderer.render=()=>{}'); eq('só o SDK vem de fora',[...new Set(p.urls)],['https://sdk.crazygames.com/crazygames-sdk-v3.js']);
  await G(passo+passo); eq('menu: nenhum aviso',await ev(),[]);
  await G('G.startMission(0); for(let i=0;i<60;i++) '+passo); eq('voo: um start só',await ev(),['start']);
  await G(`G.action('pause'); ${passo+passo} G.action('pause'); ${passo}`); eq('pausa e volta',await ev(),['start','stop','start']);
  await p.key('KeyH'); await G(passo+passo); eq('ajuda aberta',(await ev()).slice(3),['stop']); await p.key('KeyH'); await G(passo);
  await G(`G.action('pause'); ${passo} G.rep.start(); for(let i=0;i<30;i++) ${passo}`); eq('replay não conta como jogo',(await ev()).slice(4),['start','stop']);
  await G(`G.rep.exit(); for(let i=0;i<100;i++) ${passo} G.action('pause'); ${passo} G.P.pos.set(26000,3000,0); G.P.onGround=false; for(let i=0;i<300;i++) ${passo}`); eq('fim da missão',[(await ev()).slice(6),await p.ev('__game.state()')],[['start','stop'],'end']);
  eq('sem crédito nem modelo da bomba',[await p.ev(`document.querySelector('[data-menu]').click(); !!document.getElementById('helpCr')||/War Thunder/.test(document.getElementById('card').textContent)`),await p.ev(`performance.getEntriesByType('resource').some(r=>/gbu32/.test(r.name))`)],[false,false]);
  ok('sem botão de tela cheia',!/fullscreen/i.test(await p.ev('document.body.innerHTML'))); eq('sem erros',p.errors,[]); await p.close(); }

// --- cada abertura: música em 10%, sons em 50%, só voo arcade e sem telemetria, mesmo com escolhas antigas salvas no navegador
{ const p=await abre({init:LOOP+"for(const [k,v] of [['mus','0.9'],['sfx','1'],['voo','real'],['dev','1']]) localStorage.setItem('ceudeaco_'+k,v);"});
  eq('volumes, voo e telemetria ao abrir',await p.ev('[MUSV,SFXV,ARC,DEV]'),[.1,.5,true,false]);
  eq('Configurações: sem voo nem telemetria',await p.ev(`[document.querySelectorAll('[data-voo],[data-dev]').length,document.querySelectorAll('[data-unit]').length,document.getElementById('musR').value,document.getElementById('sfxR').value]`),[0,2,'10','50']);
  await p.ev(`for(const [i,v] of [['musR',70],['sfxR',30]]){ const e=document.getElementById(i); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); }`);
  eq('ajuste do jogador vale na hora e não é salvo',await p.ev(`[MUSV,SFXV,localStorage.getItem('ceudeaco_mus'),localStorage.getItem('ceudeaco_sfx')]`),[.7,.3,'0.9','1']); await p.close(); }
}
if(parte==='sdk'){
// --- toque e idioma pelo SDK
const toque=p=>p.ev(`__game.startMission(0); document.getElementById('touch').style.display!=='none'`);
for(const [o,v,n] of [[{device:'desktop',touch:10},false,'notebook com tela de toque: sem botões'],[{device:'mobile'},true,'celular: com botões'],[{device:'tablet'},true,'tablet: com botões'],[{sdk:'ERRO',touch:5},true,'sem SDK: vale a detecção do navegador']]){ const p=await abre(o); eq(n,await toque(p),v); await p.close(); }
for(const [o,v] of [[{locale:'pt-BR'},'pt-BR'],[{locale:'de-DE',lang:'pt-BR'},'en'],[{sdk:'ERRO',lang:'pt-BR'},'pt-BR']]){ const p=await abre(o); eq('idioma '+JSON.stringify(o),await p.ev('document.documentElement.lang'),v); await p.close(); }

// --- SDK que responde depois do prazo: o estado atual é avisado quando ele chega
{ const p=await abre({sdk:sdk({init:'new Promise(r=>setTimeout(r,4000))'})}); await p.ev('__dbg.renderer.render=()=>{}; __game.startMission(0); __game.step(1/60)'); eq('SDK atrasado: ainda sem aviso',await p.ev('ev.slice()'),[]);
  await p.ate('ev.length>0',5000).catch(()=>{}); await p.ev('__game.action("pause"); __game.step(1/60)'); eq('SDK atrasado: avisa ao chegar e segue avisando',await p.ev('ev.slice()'),['start','stop']); await p.close(); }

// --- dentro de um iframe, como no portal: clicar no jogo devolve o teclado a ele
{ const p=await abre({page:'/quadro.html',arquivos:{'/quadro.html':join(RAIZ,'tests/quadro.html')},esperar:false}); await p.ate('!!frames[0].__game');
  const pausa=async()=>{ await p.tecla('KeyP','p',80); const v=await p.ev('frames[0].__game.info().paused'); if(v) await p.ev('frames[0].__game.action("pause")'); return v; };
  const botao=async q=>{ const [x,y]=await p.ev(`(()=>{ const b=frames[0].document.querySelector('${q}'); b.scrollIntoView({block:'center'}); const r=b.getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2+40]; })()`); await p.clique(x,y); };
  await botao('[data-m="0"]'); await botao('[data-go]'); eq('iframe: teclas funcionam depois de decolar',[await p.ev('frames[0].__game.state()'),await pausa()],['play',true]);
  await p.clique(20,15); eq('iframe: clique fora tira o teclado do jogo',await pausa(),false);
  const tiros=()=>p.ev(`frames[0].__game.rep.rec().act.filter(a=>a[1]==='fire').length`), t0=await tiros();
  await p.clique(450,270); eq('iframe: clique na tela do voo devolve o teclado',await pausa(),true); eq('iframe: esse clique não atira',[await tiros()-t0,await p.ev('!!frames[0].__game.K.fire')],[0,false]);
  await p.clique(450,270); eq('iframe: o clique seguinte atira e solta',[await tiros()-t0,await p.ev('!!frames[0].__game.K.fire')],[1,false]);
  await p.clique(20,15); const [mx,my]=await p.ev(`(()=>{ const r=frames[0].document.getElementById('thr').getBoundingClientRect(); return [r.x+r.width/2,r.y+15+(r.height-30)*.25+40]; })()`); await p.clique(mx,my);
  eq('iframe: manete no computador leva a 75% e devolve o teclado',[Math.round(await p.ev('frames[0].__game.P.thr')*100),await tiros()-t0,await pausa()],[75,1,true]);
  await p.arrasta(450,270,560,270,'right'); eq('iframe: botão direito gira a câmera sem atirar',[Math.abs(await p.ev(`frames[0].eval('lookA')`))>.3,await tiros()-t0],[true,1]); eq('iframe: sem erros',p.errors,[]); await p.close(); }

// --- SDK com problema: o menu aparece mesmo assim
for(const [n,s] of [['bloqueado','ERRO'],['script não responde','PENDURA'],['init nunca termina',sdk({init:'new Promise(()=>{})'})],['init falha',sdk({init:'Promise.reject({code:"other"})'})],['ambiente disabled',sdk({env:'disabled'})]]){
  const p=await abre({sdk:s}); const menu=await p.ev(`!!document.querySelector('[data-m]')`); ok('SDK '+n+': menu em até 4 s',menu&&p.ms<4000,p.ms); console.log('      '+p.ms+' ms');
  await p.ev('__dbg.renderer.render=()=>{}; __game.startMission(0); __game.step(1/60)'); eq('SDK '+n+': sem erros',p.errors,[]); await p.close(); }

}
if(parte==='fisica'){
// --- dicas do replay cabem na tela
for(const [w,h,touch,lang] of [[800,450,false,'en-US'],[800,450,false,'pt-BR'],[390,780,true,'en-US'],[390,780,true,'pt-BR']]){ const p=await abre({width:w,height:h,device:touch?'mobile':'desktop',locale:lang});
  eq(`dicas cabem em ${w}×${h} ${lang}`,await p.ev(`(()=>{ __dbg.renderer.render=()=>{}; const cp=CanvasRenderingContext2D.prototype, f=cp.fillText, r=new Set(); cp.fillText=function(s,x){ if(this.textAlign==='center'&&/câmera|camera|livre|free|rota|trail|H =|girar|rotate/.test(s)){ const m=this.measureText(s).width/2; if(x-m<0||x+m>innerWidth) r.add(s); } return f.apply(this,arguments); };
    const G=__game; G.startMission(0); G.set({cam:5}); for(let i=0;i<5;i++) G.step(1/60); G.rep.start(); for(const c of [8,9]){ G.set({cam:c}); G.step(1/60); } return [...r]; })()`),[]); await p.close(); }
// --- letras do HUD
{ const p=await abre({width:800,height:450}); const m=await p.ev(`(()=>{ __dbg.renderer.render=()=>{}; const cp=CanvasRenderingContext2D.prototype, f=cp.fillText; let m=99, tr=0; const st=cp.strokeText; cp.strokeText=function(){ tr++; return st.apply(this,arguments); }; cp.fillText=function(){ m=Math.min(m,parseFloat(this.font.match(/([\\d.]+)px/)[1])); return f.apply(this,arguments); };
    __game.startMission(1); for(const c of [0,1,5,7]){ __game.set({cam:c}); for(let i=0;i<20;i++) __game.step(1/60); } window.tr=tr; return m; })()`); ok('letra do HUD tem contorno escuro',await p.ev('tr>0')); ok('HUD em 800×450: letra de pelo menos 11 px',m>=11,m);
  eq('telas em 800×450: letra de pelo menos 11 px',await p.ev(`(()=>{ const r=[]; const v=()=>{ for(const e of document.querySelectorAll('body *')){ if([...e.childNodes].some(n=>n.nodeType===3&&n.data.trim())&&!/SCRIPT|STYLE/.test(e.tagName)&&parseFloat(getComputedStyle(e).fontSize)<11) r.push(e.textContent.slice(0,30)); } }; __game.action('pause'); document.querySelector('[data-menu]').click(); v(); document.querySelector('[data-m="0"]').click(); v(); document.querySelector('[data-arm]').click(); v(); return [...new Set(r)]; })()`),[]); await p.close(); }

// --- física a 60 e 144 Hz: mesmos comandos por tempo
{ const p=await abre(); const voo=hz=>p.ev(`(()=>{ const G=__game,P=G.P,K=G.K,d=1/${hz}; __dbg.renderer.render=()=>{}; for(const k in K) K[k]=false; G.startMission(0); K.thrUp=true; let t=0,dec=0; const r=[]; while(t<45){ K.upk=dec?t<dec+3||(t>dec+15&&t<dec+16):P.speed>82; K.rightk=dec&&t>dec+12&&t<dec+12.4; G.step(d); t+=d; if(!dec&&!P.onGround) dec=t; } K.upk=K.rightk=K.thrUp=false; return {decolagem:dec,vel:P.speed,alt:P.pos.y,vivo:P.alive}; })()`);
  const a=await voo(60), b=await voo(144); console.log('      60 Hz '+JSON.stringify(a)+'\n      144 Hz '+JSON.stringify(b));
  ok('avião voando nas duas',a.vivo&&b.vivo); for(const k of ['decolagem','vel','alt']) ok('60 e 144 Hz: '+k+' com até 5% de diferença',Math.abs(a[k]-b[k])/Math.abs(a[k])<.05,a[k]+' contra '+b[k]); await p.close(); }

}
// --- capturas
if(parte==='fotos'){ const fotos=process.argv[3]; mkdirSync(fotos,{recursive:true}); for(const lang of ['pt-BR','en-US']) for(const [w,h] of [[800,450],[1366,768]]){ const p=await abre({locale:lang,width:w,height:h}), f=n=>p.shot(join(fotos,`${lang.slice(0,2)}-${w}-${n}.png`)); await new Promise(r=>setTimeout(r,2500));
  await p.ev('__game.step(1/60)'); await f('1menu'); await p.ev(`document.querySelector('[data-m="1"]').click()`); await f('2briefing'); await p.ev(`document.querySelector('[data-arm]').click()`); await f('3armas');
  await p.ev(`(()=>{ const G=__game,P=G.P; G.startMission(2); P.pos.y=3000; P.onGround=false; P.airT=20; P.speed=230; P.thr=.95; P.gear=false; G.action('gear'); G.set({cam:1}); for(let i=0;i<20;i++) G.step(1/60); })()`); await f('4hud'); await p.ev(`__game.set({cam:7}); __game.step(1/60); __game.step(1/60)`); await f('5camhud');
  await p.ev(`(()=>{ const G=__game; G.P.pos.set(26000,3000,0); for(let i=0;i<200;i++) G.step(1/60); })()`); await f('6fim'); await p.close(); } }
await fim();
