import {test,before,after} from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http';
import {subirServidor,cliente,dorme} from './util.mjs';
let S; before(async()=>{ S=await subirServidor(); }); after(()=>S&&S.parar());
const cria=async s=>{ const a=cliente((s||S).url); return {a,codigo:(await a.proxima('sala')).codigo}; };
const entra=(c,s)=>cliente((s||S).url,{q:'sala='+encodeURIComponent(c)});
const par=async()=>{ const {a,codigo}=await cria(), b=entra(codigo); return {a,b,codigo,pa:await a.proxima('par'),pb:await b.proxima('par')}; };
// pedido de upgrade cru: o WebSocket não mostra o status HTTP de uma recusa
const status=(s,h={})=>new Promise((ok,no)=>{ const r=http.request(s.url+'/ws?criar=1',{headers:{Connection:'Upgrade',Upgrade:'websocket','Sec-WebSocket-Version':'13','Sec-WebSocket-Key':'dGhlIHNhbXBsZSBub25jZQ==',Origin:s.url,...h}});
  r.on('upgrade',(x,k)=>{ k.destroy(); ok(101); }); r.on('response',x=>{ x.resume(); ok(x.statusCode); }); r.on('error',no); r.end(); });

test('criar devolve código',async()=>{ const {a,codigo}=await cria(); assert.match(codigo,/^[A-HJ-NP-Z2-9]{6}$/); a.fecha(); });
test('entrar junta os dois',async()=>{ const {a,b,pa,pb}=await par(); assert.equal(pa.papel,'anfitriao'); assert.equal(pb.papel,'convidado');
  for(const p of [pa,pb]) assert.ok(p.ice[0].urls.includes('stun:stun.cloudflare.com:3478')); a.fecha(); b.fecha(); });
test('código minúsculo entra',async()=>{ const {a,codigo}=await cria(), b=entra(codigo.toLowerCase()); await b.proxima('par'); a.fecha(); b.fecha(); });
test('código inexistente ou inválido',async()=>{ for(const c of ['ZZZZZZ','<b>','']){ const b=entra(c); assert.equal((await b.proxima('erro')).c,'inexistente'); await b.fechado(); } });
test('terceiro recebe sala cheia',async()=>{ const {a,b,codigo}=await par(), c=entra(codigo); assert.equal((await c.proxima('erro')).c,'cheia'); await c.fechado();
  a.envia({t:'oferta',sdp:'x'}); await b.proxima('oferta'); a.fecha(); b.fecha(); });
test('repassa o aviso de rede bloqueada',async()=>{ const {a,b}=await par(); a.envia({t:'bloqueou'}); assert.deepEqual(await b.proxima('bloqueou'),{t:'bloqueou'}); a.fecha(); b.fecha(); });
test('repassa oferta, resposta e ice só ao outro lado',async()=>{ const {a,b}=await par();
  const o={t:'oferta',sdp:'v=0 ação'}, r={t:'resposta',sdp:'v=1'}, i={t:'ice',c:{candidate:'c',sdpMid:'0'}};
  a.envia(o); assert.deepEqual(await b.proxima('oferta'),o); b.envia(r); assert.deepEqual(await a.proxima('resposta'),r);
  a.envia(i); assert.deepEqual(await b.proxima('ice'),i); await dorme(100); assert.deepEqual(a.fila,[]); a.fecha(); b.fecha(); });
for(const [n,m] of [['tipo desconhecido',{t:'x'}],['JSON inválido','{'],['nulo','null'],['mensagem de 16.385 bytes',JSON.stringify({t:'oferta',sdp:''}).replace('""','"'+'a'.repeat(16385-23)+'"')]])
  test(n+' fecha com 1008',async()=>{ const {a,b}=await par(); if(n.startsWith('mensagem')) assert.equal(m.length,16385); a.envia(m); assert.equal(await a.fechado(),1008); b.fecha(); });
test('201ª mensagem fecha com 1008',async()=>{ const {a,b}=await par(); for(let i=0;i<200;i++) a.envia({t:'ice',c:i}); await dorme(500); assert.equal(a.w.readyState,1); assert.equal(b.fila.length,200); a.envia({t:'ice',c:200}); assert.equal(await a.fechado(),1008); b.fecha(); });
test('saída do anfitrião',async()=>{ const {a,b,codigo}=await par(); a.fecha(); await b.proxima('saiu'); b.fecha(); await dorme(200); assert.equal((await entra(codigo).proxima('erro')).c,'inexistente'); });
test('anfitrião sozinho sai e a sala some',async()=>{ const {a,codigo}=await cria(); a.fecha(); await dorme(300); assert.equal((await entra(codigo).proxima('erro')).c,'inexistente'); });
test('origem estranha, sem origem e sem upgrade',async()=>{ assert.equal(await status(S,{Origin:'https://exemplo.com'}),403); assert.equal(await status(S,{Origin:'null'}),403); assert.equal(await status(S),101); assert.equal((await fetch(S.url+'/ws')).status,426); });
test('arquivos do jogo',async()=>{ const r=await fetch(S.url+'/'); assert.match(await r.text(),/CÉU DE AÇO/); assert.equal((await fetch(S.url+'/nao-existe')).status,404); });
test('expira',async()=>{ const s=await subirServidor({vars:{SALA_TTL_MS:'1500'}}); try{ const {a,codigo}=await cria(s); assert.equal((await a.proxima('erro')).c,'expirada'); await dorme(200); assert.ok(a.w.readyState>=2); assert.equal((await entra(codigo,s).proxima('erro')).c,'inexistente');
  const c=await cria(s), b=entra(c.codigo,s); await b.proxima('par'); await dorme(2200); assert.equal(b.w.readyState,1); }finally{ s.parar(); } });
test('limite por IP',async()=>{ const s=await subirServidor({vars:{LIMITE_ATIVO:'1'}}); try{ let u; for(let i=0;i<40;i++) u=await status(s); assert.equal(u,429); }finally{ s.parar(); } });
