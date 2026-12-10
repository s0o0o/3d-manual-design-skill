# 직접 해보기 자동 검증: 손 가이드 위치를 클릭/드래그/홀드하여 모든 기능을 끝까지 진행
import asyncio, sys
from playwright.async_api import async_playwright
fns = sys.argv[1].split(',')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg=await b.new_page(viewport={'width':1280,'height':800})
        pg.on('pageerror', lambda e: print('PAGEERR',e))
        await pg.goto('http://localhost:8765/index.html')
        await pg.wait_for_selector('#guide.show', timeout=90000)
        await pg.click('#guideStart'); await pg.wait_for_timeout(800)
        for fid in fns:
            await pg.evaluate(f"__manual.openFunction('{fid}','try')")
            await pg.wait_for_timeout(3000)
            n = await pg.evaluate("__manual.run.fn.steps.length")
            for i in range(n):
                await pg.wait_for_function(f"__manual.run && __manual.run.idx==={i} && __manual.run.phase==='await' && !__manual.viewer.camTween", timeout=60000)
                await pg.wait_for_timeout(700)
                info = await pg.evaluate("""(()=>{const r=__manual.run; const s=r.fn.steps[r.idx]; const p=__manual.viewer.screenPos(s.target); return {idx:r.idx, phase:r.phase, action:s.action, p, title:s.title}})()""")
                p0=info['p']
                if not p0: print(fid, 'no pos', info); break
                x,y=p0['x'],p0['y']
                await pg.screenshot(path=f"/tmp/try_{fid}_{i}.png")
                await pg.mouse.move(x,y)
                if info['action']=='click':
                    await pg.mouse.down(); await pg.mouse.up()
                elif info['action']=='hold':
                    await pg.mouse.down(); await pg.wait_for_timeout(1900); await pg.mouse.up()
                else:
                    await pg.mouse.down()
                    if 'handle' in str(await pg.evaluate("__manual.run.fn.steps[__manual.run.idx].target")):
                        for k in range(20): await pg.mouse.move(x, y+k*12); await pg.wait_for_timeout(30)
                    else:
                        for k in range(60): await pg.mouse.move(x+(140 if k%2 else -140), y); await pg.wait_for_timeout(25)
                    await pg.mouse.up()
                await pg.wait_for_timeout(200)
                cap = await pg.evaluate("document.querySelector('#captionText').textContent")
                st = await pg.evaluate("__manual.run && [__manual.run.idx, __manual.run.phase]")
                print(fid, i, info['title'], info['action'], '->', st, '|', cap[:40])
                
            try: await pg.wait_for_selector('#done.show', timeout=40000)
            except Exception: pass
            done = await pg.evaluate("document.querySelector('#done').classList.contains('show')")
            await pg.screenshot(path=f"/tmp/try_{fid}_done.png")
            print(fid, 'DONE CARD:', done)
        await b.close()
asyncio.run(main())
