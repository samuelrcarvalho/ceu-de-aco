from playwright.sync_api import sync_playwright
src = open('/home/claude/game/index.html').read().replace('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'three.min.js').replace('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js','GLTFLoader.js')
open('/home/claude/game/test.html', 'w').write(src)
errs=[]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': 900, 'height': 520})
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:300]) if m.type in('error','warning') and 'ReadPixels' not in m.text else None)
    pg.add_init_script('window.__noLoop=true;window.__noRender=true')
    pg.goto('file:///home/claude/game/test.html'); pg.wait_for_timeout(4000)
    r=pg.evaluate('''(()=>{ const G=__game,P=G.P,K=G.K,out={}; const run=(t,f)=>{ for(let i=0;i<t*60;i++){ if(f) f(i/60); G.step(1/60); } };
      const S=P.mesh.userData.surf; out.surf=S?Object.keys(S).map(n=>n+':'+S[n].pv.position.toArray().map(v=>v.toFixed(2)).join(',')+' par='+S[n].pv.parent.name):'none';
      G.startMission(0); G.step(1/60);
      // decolagem
      K.thrUp=true; let t=0, lift=null; while(t<40&&P.onGround){ K.upk=P.speed>82; G.step(1/60); t+=1/60; } lift=t; K.upk=true; run(3); K.upk=false; P.gear=false; run(8);
      out.takeoff={lift:+lift.toFixed(1),alt:Math.round(P.pos.y),v:Math.round(P.speed*3.6),pitchY:+new THREE.Vector3(0,0,-1).applyQuaternion(P.q).y.toFixed(2),state:G.state&&G.state()};
      const setup=(alt,v,thr)=>{ P.pos.set(0,alt,6000); P.q.set(0,0,0,1); P.speed=v; P.thr=thr; P.eng=thr; P.nz=1; P.wr=0; P.wy=0; P.gear=false; P.gearT=1; P.onGround=false; P.airT=10; K.thrUp=false; };
      const fw=()=>new THREE.Vector3(0,0,-1).applyQuaternion(P.q), rt=()=>new THREE.Vector3(1,0,0).applyQuaternion(P.q);
      // puxada: taxa de giro e G em várias velocidades
      out.pull=[]; for(const v of [110,180,230,320,450]){ setup(4000,v,1); K.upk=true; run(1.2); const f0=fw(); const v0=P.speed; run(.5); const rate=f0.angleTo(fw())/.5*57.3; out.pull.push({kmh:Math.round(v*3.6),degs:+rate.toFixed(1),g:+P.g.toFixed(1),dv:Math.round((P.speed-v0)*3.6*2)}); K.upk=false; }
      // rolagem
      setup(4000,230,.8); K.rightk=true; run(.25); const r0=rt(); run(.25); out.roll={early:+(r0.angleTo(new THREE.Vector3(1,0,0))*57.3).toFixed(0), rate:+(r0.angleTo(rt())/.25*57.3).toFixed(0)}; K.rightk=false; run(.6); const r1=rt(); run(.3); out.roll.afterRelease=+(r1.angleTo(rt())/.3*57.3).toFixed(1);
      // inclinado 60° sem puxar: curva devagar e o nariz cai
      setup(4000,230,.7); P.q.setFromAxisAngle(new THREE.Vector3(0,0,1),-Math.PI/3); const h0=fw(); run(5); const f=fw(); out.bank={turnDeg:+(Math.atan2(f.x,-f.z)*57.3).toFixed(1), noseY:+f.y.toFixed(3), alt:Math.round(P.pos.y), rightY:+rt().y.toFixed(2)};
      // nivelado manche solto 20 s
      setup(4000,230,.6); run(20); out.level={alt:Math.round(P.pos.y),noseY:+fw().y.toFixed(3),kmh:Math.round(P.speed*3.6)};
      // aceleração 300->? com pós-combustor, 10 s ; e resposta do motor
      setup(3000,120,0); K.thrUp=true; const a=[]; for(let i=0;i<5;i++){ run(4); a.push(Math.round(P.speed*3.6)); } K.thrUp=false; out.accel=a; out.eng=+P.eng.toFixed(2);
      // subida vertical com pós-combustor
      setup(1000,300,1); P.q.setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2); run(15); out.vert={alt:Math.round(P.pos.y),kmh:Math.round(P.speed*3.6),noseY:+fw().y.toFixed(2),stall:+P.stall.toFixed(2)};
      // curva sustentada 9G: velocidade depois de 15 s puxando tudo inclinado 80°
      setup(3000,250,1); P.q.setFromAxisAngle(new THREE.Vector3(0,0,1),-1.4); K.upk=true; run(15); K.upk=false; out.sustained={kmh:Math.round(P.speed*3.6),g:+P.g.toFixed(1),alt:Math.round(P.pos.y)};
      // estol e recuperação
      setup(3000,70,0); P.q.setFromAxisAngle(new THREE.Vector3(1,0,0),.25); let ms=0,minV=999; run(7,()=>{ ms=Math.max(ms,P.stall); minV=Math.min(minV,P.speed); }); const y1=Math.round(P.pos.y), n1=+fw().y.toFixed(2);
      K.thrUp=true; run(5); K.upk=true; run(9,()=>{ K.upk=fw().y<.05; }); K.upk=false; K.thrUp=false; out.stall={maxStall:+ms.toFixed(2),minKmh:Math.round(minV*3.6),alt1:y1,nose1:n1,after:{stall:+P.stall.toFixed(2),kmh:Math.round(P.speed*3.6),alt:Math.round(P.pos.y),noseY:+fw().y.toFixed(2)}};
      out.mid=G.state();
      G.startMission(0); G.step(1/60); const x0=P.pos.x, z0=P.pos.z, rw=P.rwy;
      setup(rw+22,78,.2); P.pos.set(0,rw+22,13300); P.gear=true; P.gearT=0; let tl=0, log=[];
      while(tl<90&&!P.onGround&&G.state()==='play'){ const h=P.pos.y-rw, want=h>14?-4.2:-1.0; K.upk=P.vel.y<want-.3; K.down=P.vel.y>want+.3; K.thrUp=P.speed<80; K.thrDown=P.speed>86; G.step(1/60); tl+=1/60; if(Math.floor(tl)!==Math.floor(tl-1/60)&&Math.floor(tl)%6===0) log.push([Math.round(h),Math.round(P.speed*3.6),+P.vel.y.toFixed(1),Math.round(P.pos.z-z0)]); }
      K.upk=K.down=K.thrUp=false; K.thrDown=true; out.land={t:+tl.toFixed(0),onGround:P.onGround,state:G.state(),kmh:Math.round(P.speed*3.6),dz:Math.round(P.pos.z-z0),log:log.join(' | ')};
      const zt=P.pos.z; let ts=0; while(ts<40&&P.speed>.5&&G.state()==='play'){ G.step(1/60); ts+=1/60; } K.thrDown=false; out.stop={kmh:Math.round(P.speed*3.6),state:G.state(),roll_m:Math.round(zt-P.pos.z),secs:+ts.toFixed(1),zEnd:Math.round(P.pos.z)};
      G.startMission(1); run(3); out.m1={state:G.state()};
      out.over=G.state?G.state():null; return out; })()''')
    for k,v in r.items(): print(k,v)
    print(errs); b.close()
