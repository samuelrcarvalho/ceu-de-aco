from playwright.sync_api import sync_playwright
src = open('/home/claude/game/index.html').read().replace('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'three.min.js').replace('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js','GLTFLoader.js')
open('/home/claude/game/test.html', 'w').write(src)
errs=[]
REN='d.skyDome.position.copy(c.position); d.seaMat.uniforms.camPos.value.copy(c.position); d.renderer.render(d.scene,c);'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': 900, 'height': 520})
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:300]) if m.type in('error','warning') and 'ReadPixels' not in m.text else None)
    pg.add_init_script('window.__noLoop=true')
    pg.goto('file:///home/claude/game/test.html'); pg.wait_for_timeout(2500)
    pg.evaluate('__game.startMission(0); __game.step(1/60)')
    shots={'river':'c.position.set(394,70,1756); c.lookAt(394+800,150,1756);','riverhi':'c.position.set(394-1500,900,1756-1500); c.lookAt(394+1200,0,1756+1200);',
      'lake':'c.position.set(4600,60,-8000); c.lookAt(4600+d.SUN.x*3000,0,-8000+d.SUN.z*3000);','shore':'c.position.set(2600,160,-8600); c.lookAt(1200,0,-9200);',
      'cl_level':'c.position.set(0,3500,8000); c.lookAt(3000,3400,-4000);','cl_below':'c.position.set(0,900,8000); c.lookAt(-2500,3200,1000);','cl_above':'c.position.set(0,7000,8000); c.lookAt(0,3000,-2000);','cirrus':'c.position.set(0,8200,0); c.lookAt(6000,10500,-6000);'}
    for n,code in shots.items():
        pg.evaluate(f'''(()=>{{const d=__dbg,c=d.camera; c.fov=60; c.updateProjectionMatrix(); c.up.set(0,1,0); {code} {REN}}})()''')
        pg.screenshot(path=f'/home/claude/test/wc_{n}.jpg', type='jpeg', quality=86, timeout=30000)
    print(errs); b.close()
