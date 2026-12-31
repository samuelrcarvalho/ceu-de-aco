(async()=>{
  const G=__game, P=G.P, K=G.K, dt=1/60, out={};
  const h=()=>{ let e=0,n=0; for(const x of G.ents()) if(x.alive){ e+=x.pos.x+x.pos.y*3+x.pos.z*7+x.hp; n++; } const i=G.info(); return [P.pos.x,P.pos.y,P.pos.z,P.speed,P.hp,e,n,G.missiles().length,i.ammo.join(','),i.mTime].join('|'); };
  const drive=f=>{ K.thrUp=P.thr<1; K.fire=false; K.rightk=K.left=K.down=false;
    if(P.onGround){ K.upk=P.speed>82; }
    else{ K.upk=(P.airT<8&&fwd.y<.18)||(f%600<30&&fwd.y<.3);   /* voo arcade: puxar só até o nariz subir, senão o avião faz um looping rente ao chão */  K.down=!K.upk&&(fwd.y>.45||P.pos.y>2600); { const hi=P.airT>12, lv=up.y>.5; K.rightk=hi&&(f%900>700&&f%900<716); K.left=hi&&(f%900>300&&f%900<316); if(!lv){ K.upk=false; K.left=right.y<0; K.rightk=right.y>0; } }   /* rolagem curta e só em voo; de dorso, desvira antes de puxar */
      if(P.airT>2&&P.airT<2.02) G.action('gear'); if(f%400===399) G.action('fire'); if(f%700===650) G.action('flare'); if(f%500===450) G.action('target'); if(f%800===1) G.action('weapon'); K.fire=(f%300>280); } };
  G.startMission(1);
  const live=[]; let f=0;
  for(;f<2400;f++){ live.push(h()); drive(f); G.step(dt); }
  out.alive2400=P.alive; out.pos=[P.pos.x|0,P.pos.y|0,P.pos.z|0]; out.state=G.state(); out.frames=G.rep.rec().dt.length; out.acts=G.rep.rec().act.length;
  const snap=h(); for(const k in K) K[k]=false;
  G.action('pause'); out.pauseCard=document.getElementById('card').innerHTML.includes('data-rep');
  // 1) replay inteiro a partir da pausa
  G.rep.start(); const R=G.rep.st(); const rp=[]; let guard=0;
  while(!R.paused&&guard++<5000){ rp.push(h()); G.step(dt); }
  let diff=-1; for(let i=0;i<live.length;i++) if(live[i]!==rp[i]){ diff=i; break; }
  out.replayFrames=rp.length; out.firstDiff=diff; out.bad1=R.bad; if(diff>=0){ out.l=live[diff]; out.r=rp[diff]; }
  out.endMatchesSnap=h()===snap;
  // 2) voltar para o meio (recomeça e avança rápido)
  G.rep.seek(1200); guard=0; while(R.seek!==null&&guard++<5000) G.step(dt);
  out.seekSteps=guard; out.seekOk=h()===live[1200]; out.i=R.i;
  // 3) sair no meio: precisa voltar ao ponto da pausa
  G.rep.exit(); guard=0; while(R.on&&guard++<5000) G.step(dt);
  out.exitSteps=guard; out.backToPause=h()===snap; out.bad3=R.bad; out.pausedCard=document.getElementById('card').innerHTML.includes('PAUSA'); out.warn=document.getElementById('card').innerHTML.includes('exatidão');
  // 4) continuar a missão e gravar mais
  G.action('pause'); for(;f<2700;f++){ live.push(h()); drive(f); G.step(dt); }
  out.frames2=G.rep.rec().dt.length;
  // 5) derrubar o avião, esperar a tela de resultado e rodar o replay do fim
  let g2=0; while(G.state()==='play'&&g2++<6000){ live.push(h()); for(const k in K) K[k]=false; K.down=P.pos.y>300; K.thrUp=true; G.step(dt); }
  out.endState=G.state(); out.total=G.rep.rec().dt.length; out.liveLen=live.length; const card0=document.getElementById('card').innerHTML; out.endCardRep=card0.includes('data-rep');
  for(const k in K) K[k]=false;
  G.rep.start(); const rp2=[]; guard=0; while(!R.paused&&guard++<20000){ rp2.push(h()); G.step(dt); }
  diff=-1; for(let i=0;i<live.length;i++) if(live[i]!==rp2[i]){ diff=i; break; }
  out.replay2Frames=rp2.length; out.firstDiff2=diff; out.bad5=R.bad; if(diff>=0){ out.l2=live[diff]; out.r2=rp2[diff]; }
  G.rep.exit(); out.afterExit=[G.state(),R.on,document.getElementById('card').innerHTML===card0,document.getElementById('rep').style.display];
  return out;
})()
