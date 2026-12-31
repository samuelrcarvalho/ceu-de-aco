// Idiomas e teclas. `node tests/idioma.mjs` testa; `--base arquivo.html` regrava a referência dos textos em português a partir daquele arquivo.
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {open,eq,ok,fim,encerrar,RAIZ} from './cdp.mjs';
const REF=join(RAIZ,'tests/idioma-pt.json');
export const INIT='window.__noLoop=true; { let s=11; Math.random=()=>(s=s*16807%2147483647)/2147483647; }';
// Percorre telas, câmeras, missões e finais, e junta todo texto desenhado. Números viram #, para sobrar só o que é texto.
export const COLETA=`(async()=>{
  const G=__game, out=new Set(), put=s=>{ s=(''+s).replace(/[+−-]?\\d+([.,]\\d+)*/g,'#').trim(); if(s) out.add(s); };
  __dbg.renderer.render=()=>{}; const cp=CanvasRenderingContext2D.prototype, ft=cp.fillText; cp.fillText=function(s){ put(s); return ft.apply(this,arguments); };
  const $=id=>document.getElementById(id), lines=e=>{ const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT); while(w.nextNode()) put(w.currentNode.data); };
  const tela=()=>lines($('card')), clica=q=>{ const b=$('card').querySelector(q); if(!b) throw Error('sem '+q); b.click(); tela(); }, run=t=>{ for(let i=0;i<t*30;i++) G.step(1/30); };
  const tecla=c=>dispatchEvent(new KeyboardEvent('keydown',{code:c,bubbles:true,cancelable:true}));
  put(document.title); for(const id of ['touch','rep','help']) lines($(id)); put($('repT').getAttribute('aria-label')); tela(); tecla('KeyH'); lines($('help')); tecla('KeyH');
  for(let i=0;i<5;i++){
    const b=document.createElement('button'); b.dataset.brief=i; $('card').append(b); b.click(); tela(); clica('[data-arm]'); clica('[data-pre="2"]'); clica('[data-go]');
    const P=G.P, ar=()=>{ P.pos.y=5000; P.q.set(0,0,0,1); P.speed=230; P.thr=1; P.onGround=false; P.airT=20; P.gear=false; P.hp=1e6; };
    G.action('gear'); run(.2); ar(); for(let c=0;c<8;c++){ G.set({cam:c}); for(let w=0;w<5;w++){ G.set({w}); G.step(1/30); } ar(); run(.4); }
    G.set({cam:1}); G.action('gear'); run(.1); P.speed=120; G.action('gear'); run(1); for(let k=0;k<21;k++) G.action('flare'); run(.2);
    for(let k=0;k<4;k++){ G.action('weapon'); for(let n=0;n<4;n++) G.action('fire'); run(.8); ar(); }
    for(let k=0;k<4;k++){ ar(); P.fuel=k?500:0; run(28); }
    G.action('pause'); G.step(1/30); tela(); clica('[data-unit="imp"]'); clica('[data-dev]'); clica('[data-resume]'); G.set({cam:1}); run(.2); G.set({cam:7}); run(.2); G.action('pause'); clica('[data-unit="met"]'); clica('[data-dev]'); clica('[data-resume]');
    for(const e of [...G.ents()]) if(e.team===1) G.kill(e); run(.2);
    P.pos.set(26000,3000,0); run(4); if(G.state()!=='end') run(4); tela();
    if(i<2){ G.rep.start(); run(1); G.set({cam:8}); run(.2); G.set({cam:9}); run(.2); G.rep.toggle(); run(.1); G.rep.exit(); G.step(1/30); tela(); }
  }
  return [...out].sort(); })()`;
const SAIDAS=/[ãõçáéíóúâêôàÁÉÍÓÚÃÕÇÂÊÔ]|(^|[^A-Za-z])(ALVO|ARMA|TREM|POT|COMB|FREIO|FOGO|PAUSA|TRAVADO|SEM|VOLTAR|SAIR|DECOLAR|APAGADO|BAIXADO|RECOLHIDO|MOTOR|MANETE|ESTOL|LIVRE|ROTA|pouse|Voo|Alvo|Bombardeiro|Escolta|Patrulha|Cobertura|Interceptador|disparado|liberada|entrega|recomendada|Desenvolvimento|Unidades)(?![A-Za-z])/;

if(process.argv[2]==='--base'){
  const p=await open({arquivos:{'/index.html':process.argv[3]},init:INIT}); const t=await p.ev(COLETA); console.log(t.length+' textos; erros: '+JSON.stringify(p.errors));
  await writeFile(REF,JSON.stringify(t,null,1)+'\n'); await p.close(); await encerrar(); process.exit(0);
}

// --- textos na tela
const ref=JSON.parse(await readFile(REF,'utf8'));
{ const p=await open({init:INIT}), t=await p.ev(COLETA), novos=t.filter(x=>!ref.includes(x)), sumidos=ref.filter(x=>!t.includes(x));
  // mudanças de propósito: linha do freio, botão de idioma e o texto de fechar a ajuda, que virou três pedaços
  eq('português: textos novos',novos,['ENGLISH','Idioma','PORTUGUÊS','freio aerodinâmico e de roda enquanto segurar · Shift+B trava e destrava','ou Esc','para fechar. O jogo fica em pausa enquanto esta lista está aberta.']);
  eq('português: textos que sumiram',sumidos,['H ou Esc para fechar. O jogo fica em pausa enquanto esta lista está aberta.','freio aerodinâmico e de roda enquanto segurar · Ctrl+B trava e destrava']);
  eq('português: título e lang',await p.ev('[document.title,document.documentElement.lang]'),['Céu de Aço','pt-BR']); eq('português: sem erros',p.errors,[]); await p.close(); }
{ const p=await open({init:INIT,lang:'en-US'}), t=await p.ev(COLETA);
  eq('inglês: nada em português',t.filter(x=>x!=='PORTUGUÊS'&&SAIDAS.test(x)),[]); ok('inglês: mesma quantidade de textos',Math.abs(t.length-ref.length)<25,t.length+' contra '+ref.length);
  eq('inglês: título e lang',await p.ev('[document.title,document.documentElement.lang]'),['Steel Sky','en']); eq('inglês: sem erros',p.errors,[]); await p.close(); }

// --- textos raros (mensagens de queda etc.): no código, todo texto com acento tem de estar em T(pt,en) ou ter data-en
{ let s=await readFile(join(RAIZ,'index.html'),'utf8'); const corpo=s.slice(s.indexOf("'use strict'"));
  const semCom=corpo.replace(/\/\*[\s\S]*?\*\//g,'').split('\n').map(l=>l.replace(/(^|[;{}\s,)])\/\/ .*$/,'$1')).join('\n');
  const LIT="'((?:[^'\\\\\\n]|\\\\.)*)'", pares=[...semCom.matchAll(new RegExp('\\bT\\('+LIT+','+LIT+'\\)','g'))];
  const resto=semCom.replace(new RegExp('\\bT\\('+LIT+','+LIT+'\\)','g'),'');
  eq('código: textos fora de T()',[...resto.matchAll(new RegExp(LIT,'g'))].map(m=>m[1]).filter(x=>/[ãõçáéíóúâêôàÁÉÍÓÚÃÕÇÂÊÔ]/.test(x)&&!/>PORTUGUÊS<|^modelo 3D não aplicado$/.test(x)),[]);
  eq('código: frases sem acento fora de T()',[...resto.matchAll(new RegExp(LIT,'g'))].map(m=>m[1]).filter(x=>/^[^<>{};=]*[A-Za-z]{3,}:? [a-z]{2,}[^<>{};=]*$/.test(x)&&!/^(use strict|Replay position|#btns button)$|ui-monospace/.test(x)),[]);
  eq('código: lado inglês sem português',pares.map(m=>m[2]).filter(x=>SAIDAS.test(x)),[]); ok('código: há pares',pares.length>150,pares.length); }

// --- lógica que não pode depender do idioma
const REC=`[0,1,2,3,4].map(i=>{ const c=document.getElementById('card'), b=document.createElement('button'); b.dataset.arm=i; c.append(b); b.click(); return [...c.querySelectorAll('[data-pre]')].findIndex(x=>/recomendada|recommended/.test(x.textContent)); })`;
for(const lang of ['pt-BR','en-US']){ const p=await open({init:INIT,lang}); eq('carga recomendada em '+lang,await p.ev(REC),[0,0,2,0,2]); await p.close(); }
{ const p=await open({init:INIT,lang:'en-US'});
  const r=await p.ev(`(()=>{ const G=__game; __dbg.renderer.render=()=>{}; G.startMission(1); G.K.thrUp=true; for(let i=0;i<1500;i++){ G.K.upk=G.P.speed>85&&i<900; G.step(i%3?1/60:1/45); } const a=G.P.pos.toArray(); G.action('pause'); G.rep.start(); G.rep.exit(); for(let i=0;i<4000&&G.rep.st().on;i++) G.step(1/60); return {bad:G.rep.st().bad,on:G.rep.st().on,igual:a.every((v,i)=>v===G.P.pos.toArray()[i])}; })()`);
  eq('replay em inglês reproduz a partida',r,{bad:false,on:false,igual:true}); await p.close(); }
{ const p=await open({lang:'en-US',init:INIT+"Object.defineProperty(window,'localStorage',{get(){ throw Error('bloqueado'); }});"}); eq('sem localStorage: abre em inglês',[await p.ev('document.documentElement.lang'),p.errors],['en',[]]); await p.close(); }
{ const p=await open({lang:'en-US',init:INIT}); await p.ev(`document.querySelector('[data-lang="pt"]').click()`); await p.ate(`document.documentElement.lang==='pt-BR'&&!!window.__game`);
  eq('idioma escolhido vale sobre o do navegador',await p.ev(`localStorage.getItem('ceudeaco_lang')`),'pt');
  await p.ev(`__game.startMission(0); __game.action('pause')`); eq('na pausa não há botão de idioma',await p.ev(`document.querySelectorAll('[data-lang]').length`),0); await p.close(); }

{ const p=await open({lang:'en-US',init:INIT+"Object.defineProperty(window,'localStorage',{get(){ throw Error('bloqueado'); }});"}); await p.ev(`document.querySelector('[data-lang="pt"]').click()`); await new Promise(r=>setTimeout(r,300)); await p.ate('!!window.__game');
  eq('sem localStorage: trocar o idioma funciona',await p.ev('document.documentElement.lang'),'pt-BR'); await p.ev(`document.querySelector('[data-lang="en"]').click()`); await new Promise(r=>setTimeout(r,300)); await p.ate('!!window.__game'); eq('sem localStorage: e volta',await p.ev('document.documentElement.lang'),'en'); await p.close(); }

// --- teclas
for(const cg of [false,true]){ const p=await open({init:INIT+(cg?'window.__cg={locale:null,touch:null,play(){}};':'')}), n=cg?' (CrazyGames)':' (site)';
  await p.ev('__game.startMission(0)'); const trava=()=>p.ev('__game.info().brakeLock'), pausado=()=>p.ev('__game.info().paused');
  await p.key('KeyB',{ctrl:true}); eq('Ctrl+B não trava o freio'+n,await trava(),false);
  await p.key('KeyB',{shift:true}); eq('Shift+B trava'+n,await trava(),true); await p.key('KeyB',{shift:true}); eq('Shift+B destrava'+n,await trava(),false);
  await p.key('Escape'); eq('Esc pausa só no site'+n,await pausado(),!cg); if(!cg) await p.key('Escape');
  await p.key('KeyP'); eq('P pausa'+n,await pausado(),true); await p.key('KeyP');
  await p.key('KeyH'); const h=await p.ev(`document.getElementById('help').textContent`); eq('ajuda não cita Ctrl; Esc só no site'+n,[/Ctrl/.test(h),/Esc\b/.test(h)],[false,!cg]);
  await p.key('Escape'); eq('Esc fecha a ajuda só no site'+n,await p.ev(`document.getElementById('help').style.display`),cg?'flex':'none'); if(cg) await p.key('KeyH');
  await p.ev('__game.step(1/60); __game.step(1/60); __game.action("pause"); __game.rep.start()'); await p.key('Escape'); eq('Esc sai do replay só no site'+n,await p.ev('__game.rep.st().leave||!__game.rep.st().on'),!cg); await p.close(); }
await fim();
