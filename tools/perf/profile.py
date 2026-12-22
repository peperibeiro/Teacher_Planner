import json, sys, statistics as st
from playwright.sync_api import sync_playwright
BASE=sys.argv[1]; OUT=sys.argv[2]; REPS=int(sys.argv[3]) if len(sys.argv)>3 else 7
import os
ONLY=os.environ.get('ONLY','')
ALL={'375x812':(375,812),'768x1024':(768,1024),'1440x900':(1440,900)}
sizes={k:v for k,v in ALL.items() if k in os.environ.get('SIZES',','.join(ALL)).split(',')}
THR=[int(x) for x in os.environ.get('THR','1,4').split(',')]
M=['ScriptDuration','LayoutDuration','RecalcStyleDuration','TaskDuration']
COUNT="""(()=>{window.__tz=0;const D=Date;globalThis.Date=new Proxy(D,{construct(t,a,n){window.__tz++;return Reflect.construct(t,a,n)}})})()"""
TIMED="""async (sel)=>{const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null);if(!el)return -1;
const t0=performance.now();el.click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return performance.now()-t0}"""
# Navegação: só termina quando a URL esperada E um elemento exclusivo da nova rota existem (observado por
# MutationObserver, sem esperar quadros), e então aguarda dois quadros para incluir a pintura.
NAV="""async ([sel, path, ready]) => {
  const el = [...document.querySelectorAll(sel)].find(e => e.offsetParent !== null)
  if (!el) return -1
  const isReady = () => location.pathname === path && !!document.querySelector(ready)
  if (isReady()) return -3  // o elemento já existia: a confirmação seria inválida
  const t0 = performance.now()
  const done = new Promise(res => {
    const mo = new MutationObserver(() => { if (isReady()) { mo.disconnect(); res('ok') } })
    mo.observe(document.body, { childList: true, subtree: true })
    setTimeout(() => { mo.disconnect(); res('timeout') }, 5000)
  })
  el.click()
  if ((await done) === 'timeout') return -2
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
  return performance.now() - t0
}"""
def med(x): return round(st.median(x),1)
res={}
with sync_playwright() as p:
    b=p.chromium.launch()
    for sn,(w,h) in sizes.items():
      for thr in THR:
        ctx=b.new_context(viewport={'width':w,'height':h},locale='pt-BR',timezone_id='America/Sao_Paulo')
        pg=ctx.new_page()
        if not os.environ.get('NOCOUNT'): pg.add_init_script(COUNT)  # NOCOUNT=1: sem instrumentação (tempos); sem a variável: conta Date criados
        cdp=ctx.new_cdp_session(pg); cdp.send('Performance.enable'); cdp.send('Emulation.setCPUThrottlingRate',{'rate':thr})
        def metrics():
            return {m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics'] if m['name'] in M}
        def delta(a,b_): return {k[:-8].lower():round((b_[k]-a[k])*1000,1) for k in M}
        def agg(rows):
            out={'ms_ate_proximo_quadro':med([r['t'] for r in rows]),'tzdate_criados':(int(st.median([r['tz'] for r in rows])) if rows[0]['tz'] is not None else None)}
            for k in ('script','layout','recalcstyle','task'): out[k+'_ms']=med([r[k] for r in rows])
            return out
        def act(sel_fn):
            rows=[]
            for i in range(REPS):
                tz0=pg.evaluate('window.__tz') if not os.environ.get('NOCOUNT') else 0; m0=metrics(); t=sel_fn(i); m1=metrics()
                d=delta(m0,m1); d['t']=t; d['tz']=(pg.evaluate('window.__tz')-tz0) if not os.environ.get('NOCOUNT') else None; rows.append(d)
            return agg(rows)
        def mount(path):
            rows=[]
            for i in range(REPS):
                pg.goto('about:blank'); m0=metrics(); pg.goto(BASE+path); pg.wait_for_selector('.month .cell')
                t=pg.evaluate("performance.now()"); m1=metrics(); d=delta(m0,m1); d['t']=t; d['tz']=pg.evaluate('window.__tz') if not os.environ.get('NOCOUNT') else None; rows.append(d)
            return agg(rows)
        key=f'{sn} cpu{thr}x'; r={}
        for page,path in (('Home','/'),('Calendário','/calendario')):
            if ONLY in ('','mount'): r[f'1 montagem {page}']=mount(path)
            pg.goto(BASE+path); pg.wait_for_selector('.month .cell'); pg.wait_for_timeout(300)
            days=['2026-12-10','2026-12-11','2026-12-14','2026-12-15']
            def select(i):
                t=pg.evaluate(TIMED,f'.month .cell[data-day="{days[i%4]}"]')
                got=pg.evaluate("document.querySelector('.month .cell.sel')?.dataset.day")
                assert t>=0 and got==days[i%4], f'seleção não aplicada: esperado {days[i%4]}, obtido {got}'
                return t
            def month(i):
                before=pg.evaluate("document.querySelector('.month .title').textContent")
                t=pg.evaluate(TIMED,'.month button[aria-label="Próximo mês"]' if i%2==0 else '.month button[aria-label="Mês anterior"]')
                after=pg.evaluate("document.querySelector('.month .title').textContent")
                assert t>=0 and before!=after, 'o mês não mudou'
                return t
            if ONLY in ('','select'): r[f'2 selecionar dia {page}']=act(select)
            if ONLY in ('','select'): r[f'3 mês seguinte/anterior {page}']=act(month)
        pg.goto(BASE+'/'); pg.wait_for_selector('.month .cell'); pg.wait_for_timeout(300)
        # Elementos exclusivos de cada rota: `.modes` (alternador Mensal/Semanal/Diária) só existe no Calendário;
        # `#tasks-title` (painel de tarefas) só existe no Início. `.month .cell` existe nos dois e NÃO serve.
        def nav(i):
            to_cal = i%2==0
            path='/calendario' if to_cal else '/'
            t=pg.evaluate(NAV,[f'a[href="{path}"]',path,'.modes' if to_cal else '#tasks-title'])
            assert t>=0, f'navegação inválida (código {t})'
            assert pg.url.rstrip('/').endswith(path.rstrip('/')), f'URL inesperada: {pg.url}'
            return t
        if ONLY in ('','nav'): r['7/8 navegar Início⇄Calendário (alternado)']=act(nav)
        res[key]=r; ctx.close()
    b.close()
json.dump(res,open(OUT,'w'),ensure_ascii=False,indent=1)
for k,v in res.items():
    print('==',k)
    for a,x in v.items(): print(f'  {a:46s}', x)
