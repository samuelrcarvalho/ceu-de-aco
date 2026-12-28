from playwright.sync_api import sync_playwright
src = open('/home/claude/game/index.html').read().replace('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'three.min.js').replace('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js','GLTFLoader.js')
open('/home/claude/game/test.html', 'w').write(src)
errs=[]
REN='d.skyDome.position.copy(c.position); d.seaMat.uniforms.camPos.value.copy(c.position); d.renderer.render(d.scene,c);'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': 760, 'height': 460})
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:400]) if m.type in('error','warning') and 'ReadPixels' not in m.text else None)
    pg.add_init_script('window.__noLoop=true')
    pg.goto('file:///home/claude/game/test.html'); pg.wait_for_timeout(3000)
    # acha um ponto com floresta e um paredão
    print('load',errs)
    info=pg.evaluate('''(()=>{ const G=__game,P=G.P,d=__dbg; G.startMission(0); document.querySelectorAll('canvas').forEach((c,i)=>{ if(i>0) c.style.display='none'; });
      let best=null, wall=null; for(let z=-9000;z<12000;z+=150) for(let x=-9000;x<9000;x+=150){ const h=d.H(x,z); if(h<8) continue; const sx=(d.H(x+60,z)-d.H(x-60,z))/120, sz=(d.H(x,z+60)-d.H(x,z-60))/120, sl=Math.hypot(sx,sz);
        if(sl>1.1&&h>150&&h<700&&(!wall||sl>wall[3])) wall=[x,h,z,sl,sx,sz]; }
      window.__go=(x,y,z,tx,ty,tz,fov)=>{ P.pos.set(x,y,z); P.onGround=false; P.airT=1; G.step(1/600); P.mesh.visible=false; const c=d.camera; c.fov=fov||55; c.updateProjectionMatrix(); c.up.set(0,1,0); c.position.set(x,y,z); c.lookAt(tx,ty,tz); d.skyDome.position.copy(c.position); d.seaMat.uniforms.camPos.value.copy(c.position); d.renderer.render(d.scene,c); };
      return {wall}; })()''')
    print(info)
    w=info['wall']; nx,nz=-w[4]/w[3],-w[5]/w[3]
    shots={'wall_near':(w[0]+nx*350,w[1]+60,w[2]+nz*350,w[0],w[1],w[2],55),'wall_far':(w[0]+nx*1500,w[1]+350,w[2]+nz*1500,w[0],w[1],w[2],55),
           'canyon':(394-1500,900,1756-1500,394+1200,0,1756+1200,60),'peaks':(0,1500,6000,-3000,900,-2000,55)}
    for n,a in shots.items():
        pg.evaluate(f'__go({",".join(str(v) for v in a)})'); pg.screenshot(path=f'/home/claude/test/tm_{n}.jpg', type='jpeg', quality=88, timeout=90000)
    f=pg.evaluate("""(()=>{ const d=__dbg; let best=null; for(let z=2000;z<11000;z+=120) for(let x=-6000;x<6000;x+=120){ const h=d.H(x,z); if(h<10) continue; const sl=slopeAt(x,z), v=forestAt(x,z,h,sl)+forestAt(x+150,z,d.H(x+150,z),slopeAt(x+150,z))+forestAt(x,z+150,d.H(x,z+150),slopeAt(x,z+150)); if(!best||v>best[3]) best=[x,h,z,v]; } return best; })()""")
    print('forest',f)
    for n,a in {'trees_near':(f[0]-45,f[1]+22,f[2]-45,f[0]+60,f[1]+8,f[2]+60,55),'trees_mid':(f[0]-260,f[1]+120,f[2]-260,f[0]+150,f[1],f[2]+150,55),'trees_far':(f[0]-900,f[1]+600,f[2]-900,f[0]+300,f[1],f[2]+300,55)}.items():
        pg.evaluate(f'__go({",".join(str(v) for v in a)})'); pg.screenshot(path=f'/home/claude/test/tm_{n}.jpg', type='jpeg', quality=88, timeout=90000)
    print(errs); b.close()
