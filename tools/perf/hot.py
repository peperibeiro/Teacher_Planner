import sys, collections, json
from playwright.sync_api import sync_playwright
BASE=sys.argv[1]
TIMED="""async (sel)=>{const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null);const t0=performance.now();el.click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return performance.now()-t0}"""
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1440,'height':900},locale='pt-BR'); pg=ctx.new_page()
    cdp=ctx.new_cdp_session(pg); pg.goto(BASE+'/'); pg.wait_for_selector('.month .cell'); pg.wait_for_timeout(400)
    cdp.send('Profiler.enable'); cdp.send('Profiler.setSamplingInterval',{'interval':500}); cdp.send('Profiler.start')
    t=pg.evaluate(TIMED,'.month .cell[data-day="2026-12-10"]')
    prof=cdp.send('Profiler.stop')['profile']
    nodes={n['id']:n for n in prof['nodes']}; self_us=collections.Counter()
    dt=prof['timeDeltas']
    for sid,d in zip(prof['samples'],dt): self_us[sid]+=d
    byfn=collections.Counter(); total=sum(self_us.values())
    for nid,us in self_us.items():
        cf=nodes[nid]['callFrame']; name=cf['functionName'] or '(anônima)'; url=cf['url'].split('/')[-1] or '(nativo)'
        byfn[f"{name} [{url}:{cf['lineNumber']+1}]"]+=us
    parent={}
    for n in prof['nodes']:
        for c in n.get('children',[]): parent[c]=n['id']
    incl=collections.Counter()
    for nid,us in self_us.items():
        seen=set(); cur=nid
        while cur is not None:
            nm=nodes[cur]['callFrame']['functionName']
            if nm and nm not in seen: incl[nm]+=us; seen.add(nm)
            cur=parent.get(cur)
    print('INCLUSIVO (função e tudo o que ela chama):')
    for nm in ['lessonsOnDay','isSameDay','dayLessons','label','placement','clock','minutesSinceMidnight','monthGrid','weekDays','render','_sfc_render','flushJobs','toSP','startOfDay','endOfWeek']:
        if incl[nm]: print('   %-22s %6.0f ms (%.0f%%)'%(nm,incl[nm]/1000,100*incl[nm]/total))
    print('clique em um dia (Home, 1440px): %.0f ms | total amostrado %.0f ms'%(t,total/1000))
    for k,v in byfn.most_common(14): print('  %5.1f%%  %6.0f ms  %s'%(100*v/total,v/1000,k))
    b.close()
