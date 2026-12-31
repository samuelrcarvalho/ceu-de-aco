// CrazyGames: inicia o SDK, publica window.__cg e só então carrega o jogo. Este arquivo só vai no pacote montado por build-cg.mjs.
// Sem SDK (bloqueado, lento ou com erro) o jogo abre do mesmo jeito, sem os avisos à plataforma.
(async()=>{
  'use strict';
  const PRAZO=3000;
  const carrega=src=>new Promise((ok,erro)=>{ const s=document.createElement('script'); s.src=src; s.onload=ok; s.onerror=()=>erro(new Error('não carregou: '+src)); document.head.append(s); });
  let sdk=null, jogando=false;
  const avisa=()=>{ if(sdk) try{ if(jogando) sdk.game.gameplayStart(); else sdk.game.gameplayStop(); }catch(e){} };
  const cg={locale:null,touch:null,play(on){ jogando=on; avisa(); }};
  // Se terminar depois do prazo, o jogo já abriu: idioma e toque ficam como estão, mas os avisos passam a valer dali em diante.
  const inicia=(async()=>{
    await carrega('https://sdk.crazygames.com/crazygames-sdk-v3.js');
    const s=window.CrazyGames.SDK; await s.init();
    if(s.environment==='disabled') return;
    const info=s.user.systemInfo||{}, tipo=info.device&&info.device.type;
    if(!window.__cg){ cg.locale=info.locale||null; cg.touch=tipo?tipo!=='desktop':null; }
    sdk=s; if(jogando) avisa();
  })().catch(e=>console.warn('SDK da CrazyGames indisponível',e));
  await Promise.race([inicia,new Promise(r=>setTimeout(r,PRAZO))]);
  window.__cg=cg;
  await carrega('game.js');
})();
