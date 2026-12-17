# Verificación de RNF-009 (1366x768 y 360x800) con Chrome headless y API simulada.
# Uso: cd apps/web && npm run build && npx vite preview --port 4173 &  ; python3 scripts/verificar_responsive.py
# Requiere: pip install playwright y Google Chrome. Las capturas se guardan en /home/claude/resp (carpeta creada por el script).
import json, os
os.makedirs('/tmp/samed-responsive', exist_ok=True)
from playwright.sync_api import sync_playwright
USER={"id":"u1","username":"enf1","fullName":"Enfermera Prueba","role":"ENFERMERIA","isActive":True,"createdAt":"2026-01-01T00:00:00Z"}
PAT=[{"id":"11111111-1111-4111-8111-111111111111","documentNumber":"0102030405","qrCode":"SAMED-PAT-0001","fullName":"Paciente de Prueba Con Nombre Largo Apellido","birthDate":"1980-01-01","ward":"UCI","bed":"4"}]
MED=[{"id":"22222222-2222-4222-8222-222222222222","code":"PCT","name":"Paracetamol 500 mg tabletas","activeIngredient":"paracetamol","maxDailyDoseMg":4000,"unit":"mg"}]
RX=[{"id":"33333333-3333-4333-8333-333333333333","patientId":PAT[0]["id"],"medicationId":MED[0]["id"],"prescribedById":"u9","status":"PRESCRITA","doseMg":500,"route":"VO","frequencyHours":8,"durationDays":5,"createdAt":"2026-12-16T08:00:00Z"}]
DOSES=[{"id":"44444444-4444-4444-8444-444444444441","prescriptionId":RX[0]["id"],"patientId":PAT[0]["id"],"status":"DISPENSADA","doseMg":500,"scheduledAt":"2026-12-16T12:00:00Z"},
       {"id":"44444444-4444-4444-8444-444444444442","prescriptionId":RX[0]["id"],"patientId":PAT[0]["id"],"status":"PROGRAMADA","doseMg":500,"scheduledAt":"2026-12-16T20:00:00Z"}]
def handler(route):
    p=route.request.url.split('localhost:3000')[1].split('?')[0]
    body=[]
    if p=='/patients': body=PAT
    elif p=='/medications': body=MED
    elif p=='/prescriptions': body=RX
    elif p=='/doses/pending': body=DOSES
    elif p=='/audit': body={"items":[],"page":1,"limit":20,"total":0}
    elif p=='/reports/dashboard': body={"from":"x","to":"y","administeredCount":0,"omittedCount":0,"delayedCount":0}
    route.fulfill(status=200,content_type='application/json',headers={"access-control-allow-origin":"*"},body=json.dumps(body))
JS="""()=>{const W=innerWidth;const bad=[];
const clipped=e=>{let a=e.parentElement;while(a&&a!==document.body){const o=getComputedStyle(a).overflowX;if(o==='auto'||o==='scroll')return true;a=a.parentElement}return false};
document.querySelectorAll('button,a,input,select,textarea,label,h1,h2,th,td,p').forEach(e=>{const r=e.getBoundingClientRect();if(r.width===0&&r.height===0)return;if(r.right>W+0.5||r.left<-0.5)bad.push({t:e.tagName,txt:(e.textContent||e.value||'').trim().slice(0,30),l:Math.round(r.left),r:Math.round(r.right),scrollContainer:clipped(e)})});
return {W,docScrollW:document.documentElement.scrollWidth,bodyScrollW:document.body.scrollWidth,bad}}"""
out=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True)
    for name,(w,h) in {'1366x768':(1366,768),'360x800':(360,800)}.items():
        for view,path,auth,action in [('login','/login',False,None),('dosis','/dosis',True,None),('dosis-emergencia','/dosis',True,'emerg'),('pacientes','/pacientes',True,None),('auditoria','/auditoria',True,None)]:
            ctx=b.new_context(viewport={'width':w,'height':h})
            pg=ctx.new_page()
            pg.route('**/localhost:3000/**',handler)
            if auth:
                pg.add_init_script("sessionStorage.setItem('samed.session',JSON.stringify({user:%s,token:'t',expiresAt:Date.now()+3600000}))"%json.dumps(USER))
            pg.goto('http://localhost:4173'+path); pg.wait_for_timeout(1200)
            if action=='emerg':
                pg.get_by_role('button',name='Administrar (emergencia)').click()
                pg.get_by_label('Emergencia (RF-034)',exact=False).check()
                pg.wait_for_timeout(300)
            m=pg.evaluate(JS); m.update(vp=name,view=view,url=pg.url.replace('http://localhost:4173',''))
            out.append(m)
            pg.screenshot(path=f'/tmp/samed-responsive/{view}_{name}.png',full_page=False)
            ctx.close()
    b.close()
for m in out:
    print(m['vp'],m['view'],m['url'],'docScrollW',m['docScrollW'],'bodyScrollW',m['bodyScrollW'],'W',m['W'],'fuera:',[(x['t'],x['txt'],x['l'],x['r'],x['scrollContainer']) for x in m['bad']])
