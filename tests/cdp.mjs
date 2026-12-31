// Servidor local + Chrome sem tela comandado por CDP, só com o que vem no Node. Usado por idioma.mjs e crazygames.mjs.
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {readFile,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,extname,sep} from 'node:path';
export const RAIZ=resolve(import.meta.dirname,'..');
const CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TIPO={'.html':'text/html','.js':'text/javascript','.gltf':'model/gltf+json','.png':'image/png','.jpeg':'image/jpeg'};
const pausa=ms=>new Promise(r=>setTimeout(r,ms));

let chrome=null, porta=0, perfil='';
process.on('exit',()=>{ if(chrome){ chrome.kill(); try{ rmSync(perfil,{recursive:true,force:true,maxRetries:5,retryDelay:100}); }catch{} } });   // teste que quebra no meio não deixa Chrome aberto
async function abrirChrome(){
  if(chrome) return;
  perfil=await mkdtemp(join(tmpdir(),'ceu-chrome-'));
  chrome=spawn(CHROME,['--headless=new','--remote-debugging-port=0','--user-data-dir='+perfil,'--enable-unsafe-swiftshader','--mute-audio','--no-first-run','--autoplay-policy=no-user-gesture-required','about:blank'],{stdio:'ignore'});
  for(let i=0;i<100&&!porta;i++){ await pausa(100); try{ porta=+(await readFile(join(perfil,'DevToolsActivePort'),'utf8')).split('\n')[0]; }catch{} }
  if(!porta) throw Error('o Chrome não abriu');
}
export async function encerrar(){ if(!chrome) return; const fim=new Promise(r=>chrome.once('exit',r)); chrome.kill(); await fim; chrome=null; porta=0; await rm(perfil,{recursive:true,force:true,maxRetries:5}); }

/* open({root, arquivos, page, lang, init, width, height, fetch, touch})
   arquivos: {'/index.html': caminho} troca um arquivo servido. fetch(url): devolve texto JS, 'ERRO' (bloqueia), 'PENDURA' (nunca responde) ou undefined. */
export async function open({root=RAIZ,arquivos={},page='/index.html',lang='pt-BR',init='',width=900,height=520,fetch:resp=()=>undefined,touch=0,esperar=true}={}){
  await abrirChrome();
  const srv=createServer(async(q,r)=>{ const u=decodeURIComponent(new URL(q.url,'http://x').pathname), f=arquivos[u]||resolve(root,'.'+u);
    if(!arquivos[u]&&!f.startsWith(resolve(root)+sep)){ r.writeHead(403).end(); return; }
    try{ const d=await readFile(f); r.writeHead(200,{'content-type':TIPO[extname(f)]||'application/octet-stream'}); r.end(d); }catch{ r.writeHead(404).end(); } });
  await new Promise(r=>srv.listen(0,'127.0.0.1',r)); const base='http://127.0.0.1:'+srv.address().port;
  const ver=await (await fetch(`http://127.0.0.1:${porta}/json/version`)).json();
  const ws=new WebSocket(ver.webSocketDebuggerUrl); await new Promise((r,x)=>{ ws.onopen=r; ws.onerror=x; });
  let id=0, sid; const espera=new Map(), errors=[], urls=[];
  const cmd=(method,params={},s=sid)=>new Promise((ok,no)=>{ const n=++id; espera.set(n,{ok,no}); ws.send(JSON.stringify({id:n,method,params,sessionId:s||undefined})); });
  ws.onmessage=async e=>{ const m=JSON.parse(e.data);
    if(m.id){ const p=espera.get(m.id); espera.delete(m.id); m.error?p.no(Error(m.error.message)):p.ok(m.result); return; }
    if(m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
    if(m.method==='Fetch.requestPaused'){ const u=m.params.request.url, q=m.params.requestId;
      try{
        if(u.startsWith(base)||/^(data|blob):/.test(u)) return void await cmd('Fetch.continueRequest',{requestId:q});
        urls.push(u); let t=resp(u);
        if(t==='PENDURA') return;
        if(t===undefined&&/three\.min\.js|GLTFLoader\.js/.test(u)) t=await readFile(join(RAIZ,'tests/vendor',u.split('/').pop()),'utf8');
        if(t==='REDE') await cmd('Fetch.continueRequest',{requestId:q});
        else if(t===undefined||t==='ERRO') await cmd('Fetch.failRequest',{requestId:q,errorReason:'BlockedByClient'});
        else await cmd('Fetch.fulfillRequest',{requestId:q,responseCode:200,responseHeaders:[{name:'content-type',value:'text/javascript'}],body:Buffer.from(t).toString('base64')});
      }catch{} } };
  const {browserContextId}=await cmd('Target.createBrowserContext',{},null);
  const {targetId}=await cmd('Target.createTarget',{url:'about:blank',browserContextId},null);
  sid=(await cmd('Target.attachToTarget',{targetId,flatten:true},null)).sessionId;
  await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('Fetch.enable',{patterns:[{urlPattern:'*'}]});
  await cmd('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  if(touch) await cmd('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:touch});
  await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`Object.defineProperty(navigator,'language',{get:()=>${JSON.stringify(lang)}});`+init});
  const ev=async js=>{ const r=await cmd('Runtime.evaluate',{expression:js,awaitPromise:true,returnByValue:true}); if(r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text); return r.result.value; };
  const ate=async(js,ms=20000)=>{ const t0=Date.now(); while(Date.now()-t0<ms){ try{ if(await ev(js)) return Date.now()-t0; }catch{} await pausa(30); } throw Error('tempo esgotado: '+js); };
  const t0=Date.now(); await cmd('Page.navigate',{url:base+page});
  if(esperar) await ate('!!window.__game');
  return {ev,ate,errors,urls,ms:Date.now()-t0,base,
    async key(code,{ctrl,shift}={}){ await ev(`for(const t of ['keydown','keyup']) dispatchEvent(new KeyboardEvent(t,{code:${JSON.stringify(code)},ctrlKey:${!!ctrl},shiftKey:${!!shift},bubbles:true,cancelable:true}))`); },
    // mouse e teclado de verdade: passam pelo foco do navegador, ao contrário de key(), que entrega o evento direto à página
    async clique(x,y){ for(const type of ['mousePressed','mouseReleased']) await cmd('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1}); await pausa(100); },
    async arrasta(x,y,x2,y2,button='left'){ const b={left:1,right:2,middle:4}[button]; await cmd('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button,clickCount:1}); for(let i=1;i<=5;i++) await cmd('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+(x2-x)*i/5,y:y+(y2-y)*i/5,button,buttons:b}); await cmd('Input.dispatchMouseEvent',{type:'mouseReleased',x:x2,y:y2,button,clickCount:1}); await pausa(100); },
    async tecla(code,key,n){ for(const type of ['rawKeyDown','keyUp']) await cmd('Input.dispatchKeyEvent',{type,code,key,windowsVirtualKeyCode:n}); await pausa(100); },
    async shot(p){ await writeFile(p,Buffer.from((await cmd('Page.captureScreenshot',{format:'png'})).data,'base64')); },
    async close(){ await cmd('Target.disposeBrowserContext',{browserContextId},null); ws.close(); srv.closeAllConnections(); srv.close(); }};
}
let ruins=0, bons=0;
const diz=(ok,n,x)=>{ ok?bons++:ruins++; console.log((ok?'ok    ':'FALHA ')+n+(ok?'':'\n      '+x)); };
export const eq=(n,a,b)=>{ const x=JSON.stringify(a), y=JSON.stringify(b); diz(x===y,n,'veio '+x?.slice(0,900)+'\n      devia '+y?.slice(0,900)); };
export const ok=(n,v,x='')=>diz(!!v,n,x);
export async function fim(){ await encerrar(); console.log(`${bons} ok, ${ruins} falhas`); process.exit(ruins?1:0); }
