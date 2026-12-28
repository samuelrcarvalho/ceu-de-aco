from playwright.sync_api import sync_playwright
src = open('/home/claude/game/index.html').read().replace('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'three.min.js').replace('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js','GLTFLoader.js')
open('/home/claude/game/test.html', 'w').write(src)
errs=[]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': 760, 'height': 460})
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:300]) if m.type in('error','warning') and 'ReadPixels' not in m.text else None)
    pg.add_init_script('window.__noLoop=true')
    pg.goto('file:///home/claude/game/test.html'); pg.wait_for_timeout(4000)
    pg.evaluate('''(()=>{ const G=__game,P=G.P; G.startMission(0); G.step(1/60); document.querySelectorAll('canvas').forEach((c,i)=>{ if(i>0) c.style.display='none'; });
      window.__shot=(inp,view)=>{ P.pos.set(0,3000,6000); P.q.set(0,0,0,1); P.speed=inp.v||150; P.thr=inp.thr??.5; P.eng=P.thr; P.nz=1; P.wr=0; P.wy=0; P.gear=!!inp.gear; P.gearT=inp.gear?0:1; P.onGround=false; P.airT=10;
        const K=G.K; for(const k of ['upk','down','rightk','left','yawR','yawL']) K[k]=false; for(const k of inp.keys||[]) K[k]=true; for(let i=0;i<30;i++) G.step(1/60);
        const S=P.mesh.userData.surf; if(inp.force) for(const n in inp.force){ const h=S[n]; h.a=inp.force[n]; h.pv.quaternion.copy(h.base).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),h.a)); }
        for(const k of inp.keys||[]) K[k]=false;
        const d=__dbg,c=d.camera; P.mesh.updateMatrixWorld(true); c.fov=38; c.updateProjectionMatrix(); c.up.set(0,1,0);
        const o=new THREE.Vector3(...view).applyQuaternion(P.q).add(P.pos), t=new THREE.Vector3(0,.4,8).applyQuaternion(P.q).add(P.pos); c.position.copy(o); c.lookAt(t);
        d.skyDome.position.copy(c.position); d.seaMat.uniforms.camPos.value.copy(c.position); d.renderer.render(d.scene,c);
        const o2={}; for(const n in S) o2[n]=+S[n].a.toFixed(2); return o2; }; })()''')
    cases=[('ab_tras',{'thr':1,'v':300},[5,3,17]),('ab_lado',{'thr':1,'v':300},[14,1.2,8]),('ab_cima',{'thr':1,'v':300},[2,9,14]),('ab_perto',{'thr':1,'v':300},[2.2,1.4,13.5]),('ab_95',{'thr':.94,'v':300},[5,3,17]),('seco',{'thr':.8,'v':300},[5,3,17])]
    for n,inp,view in cases:
        import json
        print(n,pg.evaluate(f'__shot({json.dumps(inp)},{json.dumps(view)})'))
        pg.screenshot(path=f'/home/claude/test/sv_{n}.jpg', type='jpeg', quality=86, timeout=90000)
    print(errs); b.close()
