// Apoio aos testes do duelo: servidor local (wrangler dev), clientes de WebSocket e Chrome sem tela.
import {spawn,execFileSync} from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import net from 'node:net';
export const RAIZ=path.resolve(import.meta.dirname,'../..');
export const dorme=ms=>new Promise(r=>setTimeout(r,ms));
export const portaLivre=()=>new Promise(r=>{ const s=net.createServer(); s.listen(0,'127.0.0.1',()=>{ const p=s.address().port; s.close(()=>r(p)); }); });
export async function espera(f,ms=20000,oque='condição'){ const fim=Date.now()+ms; for(;;){ const v=await f(); if(v) return v; if(Date.now()>fim) throw new Error('tempo esgotado: '+oque); await dorme(50); } }
const mata=p=>{ try{ process.kill(-p.pid,'SIGTERM'); }catch(e){} };

// Cópia do jogo com as bibliotecas de tests/vendor no lugar das de CDN; nunca é a pasta publicada (worker/dist)
export function montaCopia(index){
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'ceu-duelo-')), site=path.join(d,'site');
  execFileSync(path.join(RAIZ,'worker/montar.sh'),[site]);
  fs.cpSync(path.join(RAIZ,'tests/vendor'),path.join(site,'vendor'),{recursive:true});
  const f=path.join(site,'index.html'), h=(index||fs.readFileSync(f,'utf8')).replace(/https:\/\/[^"]*three\.min\.js/,'vendor/three.min.js').replace(/https:\/\/[^"]*GLTFLoader\.js/,'vendor/GLTFLoader.js');
  fs.writeFileSync(f,h); return {d,site};
}
export async function subirServidor({vars={}}={}){
  const {d,site}=montaCopia(), porta=await portaLivre(), insp=await portaLivre(), V={LIMITE_ATIVO:'0',ICE_VAZIO:'0',...vars};
  const a=['--yes','wrangler@4','dev','--config',path.join(RAIZ,'worker/wrangler.jsonc'),'--assets',site,'--port',porta,'--inspector-port',insp,'--ip','127.0.0.1','--persist-to',path.join(d,'estado'),'--show-interactive-dev-session=false'];
  for(const k in V) a.push('--var',k+':'+V[k]);
  let log=''; const p=spawn('npx',a.map(String),{cwd:path.join(RAIZ,'worker'),detached:true,env:{...process.env,CI:'1',WRANGLER_SEND_METRICS:'false'}});
  p.stdout.on('data',b=>log+=b); p.stderr.on('data',b=>log+=b);
  const url='http://127.0.0.1:'+porta;
  try{ await espera(async()=>{ if(p.exitCode!==null) throw new Error('wrangler saiu'); try{ return (await fetch(url+'/404.html')).status>0; }catch(e){ return false; } },60000,'wrangler dev'); }
  catch(e){ mata(p); throw new Error(e.message+'\n'+log); }
  return {url,log:()=>log,parar(){ mata(p); fs.rmSync(d,{recursive:true,force:true}); }};
}
// Cliente de sinalização: guarda o que chega e devolve por tipo
export function cliente(url,{origem=url,q='criar=1'}={}){
  const w=new WebSocket(url.replace('http','ws')+'/ws?'+q,{headers:{Origin:origem}}), fila=[]; let codigo=null;
  w.onmessage=e=>fila.push(JSON.parse(e.data)); w.onclose=e=>{ codigo=e.code; }; w.onerror=()=>{};
  return {w,fila,abriu:()=>espera(()=>w.readyState===1,5000,'abrir'),envia:o=>w.send(typeof o==='string'?o:JSON.stringify(o)),fecha:()=>w.close(),
    proxima:t=>espera(()=>{ const i=fila.findIndex(m=>m.t===t); return i>=0&&fila.splice(i,1)[0]; },5000,'mensagem '+t),
    fechado:()=>espera(()=>codigo!==null&&{codigo},5000,'fechamento').then(r=>r.codigo)};
}

/* ---------- Chrome sem tela ---------- */
const CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export async function abreChrome(){
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'ceu-chrome-'));
  const p=spawn(CHROME,['--headless=new','--remote-debugging-port=0','--user-data-dir='+d,'--enable-unsafe-swiftshader','--mute-audio','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows','--disable-features=WebRtcHideLocalIpsWithMdns','--autoplay-policy=no-user-gesture-required','--window-size=1280,720','about:blank'],{detached:true,stdio:'ignore'});
  const f=path.join(d,'DevToolsActivePort'); await espera(()=>fs.existsSync(f)&&fs.readFileSync(f,'utf8').split('\n')[1],20000,'Chrome');
  const [porta,cam]=fs.readFileSync(f,'utf8').split('\n'), w=new WebSocket('ws://127.0.0.1:'+porta+cam); await espera(()=>w.readyState===1,5000,'DevTools');
  let id=0; const pend=new Map(), ouve=[];
  w.onmessage=e=>{ const m=JSON.parse(e.data); if(m.id){ const q=pend.get(m.id); pend.delete(m.id); m.error?q.no(new Error(m.error.message)):q.ok(m.result); } else for(const g of ouve) g(m); };
  const cmd=(method,params={},sessionId)=>new Promise((ok,no)=>{ pend.set(++id,{ok,no}); w.send(JSON.stringify({id,method,params,sessionId})); });
  return {async aba(url,antes='',tela){                 // cada aba tem o próprio armazenamento, como dois jogadores de verdade
      const {browserContextId}=await cmd('Target.createBrowserContext'), {targetId}=await cmd('Target.createTarget',{url:'about:blank',browserContextId}), {sessionId:s}=await cmd('Target.attachToTarget',{targetId,flatten:true}), erros=[];
      ouve.push(m=>{ if(m.sessionId!==s) return; if(m.method==='Runtime.exceptionThrown') erros.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
        if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error') erros.push(m.params.args.map(a=>a.value||a.description).join(' ')); });
      await cmd('Runtime.enable',{},s); await cmd('Page.enable',{},s);
      if(tela) await cmd('Emulation.setDeviceMetricsOverride',tela,s), tela.mobile&&await cmd('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5},s);
      await cmd('Page.addScriptToEvaluateOnNewDocument',{source:antes},s);
      const ev=async js=>{ const r=await cmd('Runtime.evaluate',{expression:js,awaitPromise:true,returnByValue:true,userGesture:true},s); if(r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text); return r.result.value; };
      const vai=async u=>{ await cmd('Page.navigate',{url:u},s); await espera(async()=>{ try{ return await ev('document.readyState==="complete"&&location.href!=="about:blank"'); }catch(e){ return false; } },30000,'página'); };
      await vai(url);
      return {ev,vai,erros,texto:()=>ev('document.getElementById("card").innerText'),clica:q=>ev('document.querySelector('+JSON.stringify(q)+').click()'),
        ate:(js,ms,o)=>espera(()=>ev(js),ms,o||js),foto:async f=>fs.writeFileSync(f,Buffer.from((await cmd('Page.captureScreenshot',{format:'png'},s)).data,'base64')),fecha:()=>cmd('Target.closeTarget',{targetId})};
    },
    async fim(){ mata(p); await dorme(300); fs.rmSync(d,{recursive:true,force:true,maxRetries:5,retryDelay:200}); }};
}
// O jogo não anda sozinho nos testes: passo() avança os dois lados com um relógio próprio
export const PARADO='window.__noLoop=true;window.__noRender=true;window.__t=100;window.addEventListener("DOMContentLoaded",()=>{ if(window.__duel) window.__duel.agora.set(()=>window.__t); });';
export async function duasAbas({servidor,chrome,antesA='',antesB=''}){
  const a=await chrome.aba(servidor.url,PARADO+antesA); await a.clica('[data-duel=menu]'); await a.clica('[data-duel=criar]');
  const codigo=await a.ate('document.getElementById("duCodigo")&&document.getElementById("duCodigo").textContent',10000,'código na tela');
  const b=await chrome.aba(servidor.url+'/?sala='+codigo,PARADO+antesB);
  return {a,b,codigo,async entra(){ await b.clica('[data-duel=entrar]'); for(const x of [a,b]) await x.ate('__duel.D.fase!=="conectando"&&__duel.D.fase!=="fora"',20000,'conexão'); },
    async passo(dt,n=1,cada){ for(let i=0;i<n;i++){ await Promise.all([a,b].map(x=>x.ev('window.__t+='+dt+';__game.step('+dt+')'))); if(cada) await cada(i); } },
    async fim(){ await a.fecha(); await b.fecha(); }};
}
// Só arquivos, como o python3 -m http.server: serve para a campanha e para o caso sem servidor de salas
export async function subirArquivos({index}={}){
  const http=await import('node:http'), {d,site}=montaCopia(index), tipos={'.html':'text/html; charset=utf-8','.js':'text/javascript','.gltf':'model/gltf+json'};
  const s=http.createServer((q,r)=>{ const f=path.join(site,path.normalize(decodeURIComponent(new URL(q.url,'http://x').pathname)).replace(/\/$/,'/index.html')); if(!f.startsWith(site)||!fs.existsSync(f)){ r.writeHead(404); r.end(); return; } r.writeHead(200,{'Content-Type':tipos[path.extname(f)]||'application/octet-stream'}); fs.createReadStream(f).pipe(r); });
  await new Promise(k=>s.listen(0,'127.0.0.1',k)); return {url:'http://127.0.0.1:'+s.address().port,parar(){ s.closeAllConnections(); s.close(); fs.rmSync(d,{recursive:true,force:true}); }};
}
export const SEMENTE='{let s=12345;Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647;};}';
