from playwright.sync_api import sync_playwright
src = open('/home/claude/game/index.html').read().replace('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'three.min.js').replace('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js','GLTFLoader.js')
open('/home/claude/game/test.html', 'w').write(src)
errs=[]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': 900, 'height': 520})
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.add_init_script('window.__noLoop=true;window.__noRender=true')
    pg.goto('file:///home/claude/game/test.html'); pg.wait_for_timeout(3500)
    for thr,hold in [(1,True),(0.92,True),(1,False)]:
        r=pg.evaluate('''([thr,hold])=>{ const G=__game,P=G.P,K=G.K; G.startMission(0); G.step(1/60); const z0=P.pos.z, rw=P.rwy; let t=0, lift=null, log=[], maxJ=0, maxA=0, py=P.pos.y, pvy=0, pv=0, ppitch=0, maxPj=0;
          K.thrUp=true; while(t<45&&G.state()==='play'){ if(P.thr>=thr) K.thrUp=false; K.upk=P.speed>81&&(hold||P.onGround||t-lift<.4); G.step(1/60); t+=1/60;
            const vy=(P.pos.y-py)*60, acc=(P.speed-pv)*60, pitch=Math.asin(new THREE.Vector3(0,0,-1).applyQuaternion(P.q).y);
            if(!P.onGround&&lift===null){ lift=t; log.push('LIFT t='+t.toFixed(1)+' dist='+Math.round(z0-P.pos.z)+' v='+Math.round(P.speed*3.6)); }
            if(lift!==null||P.speed>80){ maxJ=Math.max(maxJ,Math.abs(vy-pvy)); maxA=Math.max(maxA,Math.abs(acc-pa)); maxPj=Math.max(maxPj,Math.abs(pitch-ppitch)*57.3*60); }
            if(lift!==null&&t-lift<5&&Math.round((t-lift)*60)%30===0) log.push((t-lift).toFixed(1)+'s h='+(P.pos.y-rw).toFixed(1)+' vy='+vy.toFixed(1)+' acc='+acc.toFixed(1)+' pitch='+(pitch*57.3).toFixed(1)+' kmh='+Math.round(P.speed*3.6));
            var pa=acc; py=P.pos.y; pvy=vy; pv=P.speed; ppitch=pitch; if(lift!==null&&t-lift>6) break; }
          K.upk=false; K.thrUp=false; return {state:G.state(),maxVyJumpPerFrame:+maxJ.toFixed(2),maxAccJump:+maxA.toFixed(2),maxPitchRate:+maxPj.toFixed(1),log}; }''',[thr,hold])
        print(thr,hold,{k:v for k,v in r.items() if k!='log'}); print('\n'.join(r['log']))
    print(errs); b.close()
