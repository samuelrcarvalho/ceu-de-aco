// Servidor do Céu de Aço: entrega os arquivos do jogo e, em /ws, apresenta os dois jogadores de um duelo.
// Cada sala é um Durable Object que só repassa a negociação do WebRTC; os dados do voo vão direto de um navegador ao outro.
import {DurableObject} from 'cloudflare:workers';

const ALFA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';          // 32 símbolos, sem I, O, 0 e 1
const CODIGO=/^[A-HJ-NP-Z2-9]{6}$/, MAX_BYTES=16384, MAX_MSGS=200, REPASSA=new Set(['oferta','resposta','ice','bloqueou']);
const STUN=[{urls:['stun:stun.cloudflare.com:3478']}];
const sorteia=()=>[...crypto.getRandomValues(new Uint8Array(6))].map(b=>ALFA[b%32]).join('');

// Recusa que o navegador consegue ler: aceita o WebSocket, explica e fecha
function recusa(c){
  const [cli,srv]=Object.values(new WebSocketPair()); srv.accept(); srv.send(JSON.stringify({t:'erro',c})); srv.close(1000,c);
  return new Response(null,{status:101,webSocket:cli});
}
const hostDe=o=>{ try{ return new URL(o).host; }catch(e){ return null; } };

export default {
  async fetch(req,env){
    const url=new URL(req.url);
    if(url.pathname!=='/ws') return env.ASSETS.fetch(req);
    if((req.headers.get('Upgrade')||'').toLowerCase()!=='websocket') return new Response('WebSocket esperado',{status:426});
    const host=hostDe(req.headers.get('Origin')); if(!host||host!==req.headers.get('Host')) return new Response('Origem recusada',{status:403});
    if(env.LIMITE_ATIVO!=='0'&&!(await env.LIMITE.limit({key:req.headers.get('CF-Connecting-IP')||'local'})).success) return new Response('Muitas tentativas',{status:429});
    const pede=(codigo,papel)=>env.SALA.getByName(codigo).fetch('https://sala/?papel='+papel+'&codigo='+codigo,{headers:{Upgrade:'websocket'}});
    if(url.searchParams.has('criar')){
      for(let i=0;i<5;i++){ const r=await pede(sorteia(),'anfitriao'); if(r.status!==409) return r; }
      return new Response('Sem salas livres',{status:503});
    }
    const codigo=(url.searchParams.get('sala')||'').toUpperCase();
    return CODIGO.test(codigo)?pede(codigo,'convidado'):recusa('inexistente');
  }
};

async function iceServers(env){
  if(env.ICE_VAZIO==='1') return [];                    // só nos testes
  if(!env.TURN_KEY_ID||!env.TURN_KEY_API_TOKEN) return STUN;
  try{
    const r=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+env.TURN_KEY_ID+'/credentials/generate-ice-servers',
      {method:'POST',headers:{Authorization:'Bearer '+env.TURN_KEY_API_TOKEN,'Content-Type':'application/json'},body:'{"ttl":7200}',signal:AbortSignal.timeout(3000)});
    if(!r.ok) throw new Error('TURN respondeu '+r.status);
    const l=(await r.json()).iceServers; return Array.isArray(l)&&l.length?l:STUN;
  }catch(e){ console.warn('sem TURN: '+e.message); return STUN; }
}

// O objeto pode hibernar entre mensagens: o papel e a contagem de cada um ficam presos ao próprio WebSocket.
export class Sala extends DurableObject {
  abertos(papel){ return this.ctx.getWebSockets(papel).filter(w=>w.readyState===1); }
  async fetch(req){
    const q=new URL(req.url).searchParams, papel=q.get('papel'), [an]=this.abertos('anfitriao');
    if(papel==='anfitriao'){ if(an) return new Response(null,{status:409}); }
    else if(!an) return recusa('inexistente'); else if(this.abertos('convidado').length) return recusa('cheia');
    const [cli,srv]=Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(srv,[papel]); srv.serializeAttachment({papel,n:0});
    if(papel==='anfitriao'){ await this.ctx.storage.setAlarm(Date.now()+Number(this.env.SALA_TTL_MS)); srv.send(JSON.stringify({t:'sala',codigo:q.get('codigo')})); }
    else{ await this.ctx.storage.deleteAlarm(); this.ctx.waitUntil(this.junta(an,srv)); }
    return new Response(null,{status:101,webSocket:cli});
  }
  async junta(an,co){
    const ice=await iceServers(this.env);
    for(const [w,papel] of [[an,'anfitriao'],[co,'convidado']]) try{ w.send(JSON.stringify({t:'par',papel,ice})); }catch(e){}   // quem saiu no meio é tratado em webSocketClose
  }
  webSocketMessage(ws,txt){
    const a=ws.deserializeAttachment(); let m=null;
    if(typeof txt==='string'&&txt.length<=MAX_BYTES&&new TextEncoder().encode(txt).length<=MAX_BYTES) try{ m=JSON.parse(txt); }catch(e){}
    if(++a.n>MAX_MSGS||!m||!REPASSA.has(m.t)){ ws.close(1008,'mensagem recusada'); return this.encerra(ws); }
    ws.serializeAttachment(a);
    for(const w of this.abertos(a.papel==='anfitriao'?'convidado':'anfitriao')) w.send(txt);
  }
  async encerra(ws){                                    // a sala acaba quando qualquer um dos dois sai
    await this.ctx.storage.deleteAlarm();
    for(const w of this.ctx.getWebSockets()) if(w!==ws&&w.readyState===1){ w.send('{"t":"saiu"}'); w.close(1000,'saiu'); }
  }
  async webSocketClose(ws){ try{ ws.close(); }catch(e){} await this.encerra(ws); }
  async webSocketError(ws){ await this.encerra(ws); }
  async alarm(){ for(const w of this.abertos('anfitriao')){ w.send('{"t":"erro","c":"expirada"}'); w.close(1000,'expirada'); } }
}
