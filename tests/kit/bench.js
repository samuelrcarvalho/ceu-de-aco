// uso: node bench.js <url> [png]  — abre a página com o laço normal, espera window.__bench e imprime
const HP=+(process.env.KIT_PORT||8765), CP=HP+1;
const fs=require('fs'); const url=process.argv[2];
(async()=>{
  const t=await (await fetch('http://127.0.0.1:'+CP+'/json/new?about:blank',{method:'PUT'})).json();
  const ws=new WebSocket(t.webSocketDebuggerUrl); let id=0; const pend={}; const logs=[];
  const send=(method,params={})=>new Promise(r=>{ const i=++id; pend[i]=r; ws.send(JSON.stringify({id:i,method,params})); });
  ws.onmessage=e=>{ const m=JSON.parse(e.data); if(m.id&&pend[m.id]){ pend[m.id](m.result||m.error); delete pend[m.id]; }
    else if(m.method==='Runtime.exceptionThrown') logs.push('EXC '+(m.params.exceptionDetails.exception&&m.params.exceptionDetails.exception.description||m.params.exceptionDetails.text)); };
  await new Promise(r=>ws.onopen=r);
  await send('Runtime.enable'); await send('Page.enable'); await send('Page.navigate',{url});
  let res=null; const t0=Date.now();
  while(Date.now()-t0<+(process.env.MAXWAIT||240000)){ await new Promise(r=>setTimeout(r,1000));
    const r=await send('Runtime.evaluate',{expression:'JSON.stringify(window.__bench||null)',returnByValue:true}); if(r.result&&r.result.value&&r.result.value!=='null'){ res=r.result.value; break; }
    if(process.argv[3]&&!fs.existsSync(process.argv[3])&&Date.now()-t0>+(process.env.SHOTAT||9000)){ const sh=await send('Page.captureScreenshot',{format:'png'}); fs.writeFileSync(process.argv[3],Buffer.from(sh.data,'base64')); } }
  console.log(res||'SEM RESULTADO'); if(logs.length) console.log('LOGS:\n'+[...new Set(logs)].slice(0,10).join('\n'));
  await fetch('http://127.0.0.1:'+CP+'/json/close/'+t.id); ws.close();
})();
