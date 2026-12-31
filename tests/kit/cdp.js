// uso: node cdp.js <arquivo com expressão JS> [url]
const HP=+(process.env.KIT_PORT||8765), CP=HP+1;
const fs=require('fs'); const expr=fs.readFileSync(process.argv[2],'utf8'); const url=process.argv[3]||'http://127.0.0.1:'+HP+'/test.html';
(async()=>{
  const t=await (await fetch('http://127.0.0.1:'+CP+'/json/new?about:blank',{method:'PUT'})).json();
  const ws=new WebSocket(t.webSocketDebuggerUrl); let id=0; const pend={}; const logs=[];
  const send=(method,params={})=>new Promise(r=>{ const i=++id; pend[i]=r; ws.send(JSON.stringify({id:i,method,params})); });
  ws.onmessage=e=>{ const m=JSON.parse(e.data); if(m.id&&pend[m.id]){ pend[m.id](m.result||m.error); delete pend[m.id]; }
    else if(m.method==='Runtime.exceptionThrown') logs.push('EXC '+(m.params.exceptionDetails.exception&&m.params.exceptionDetails.exception.description||m.params.exceptionDetails.text));
    else if(m.method==='Runtime.consoleAPICalled'&&/error|warning/.test(m.params.type)) logs.push(m.params.type+' '+m.params.args.map(a=>a.value||a.description).join(' ')); };
  await new Promise(r=>ws.onopen=r);
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'window.__noLoop=true;'+(process.env.RENDER?'':'window.__noRender=true;')});
  await send('Page.navigate',{url}); await new Promise(r=>setTimeout(r,+(process.env.WAIT||5000)));
  const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true,timeout:240000});
  console.log(r.exceptionDetails?('ERRO '+JSON.stringify(r.exceptionDetails.exception||r.exceptionDetails).slice(0,1500)):JSON.stringify(r.result.value,null,1));
  if(process.env.SHOT){ const sh=await send('Page.captureScreenshot',{format:'png'}); fs.writeFileSync(process.env.SHOT,Buffer.from(sh.data,'base64')); }
  if(logs.length) console.log('LOGS:\n'+[...new Set(logs)].slice(0,15).join('\n'));
  await fetch('http://127.0.0.1:'+CP+'/json/close/'+t.id); ws.close();
})();
