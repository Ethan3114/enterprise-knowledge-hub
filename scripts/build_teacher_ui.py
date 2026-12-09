"""把老师的单页原型做成站点入口，并在打包脚本末尾接上登录和 /api。

源文件不在仓库里。默认读项目共享目录里的「知枢-前端原型.html」。
生成 public/teacher-app.js、public/teacher.css，并改写 index.html。
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path("/cursor/stores/bc-1c24f773-0535-43c0-87cd-e5b6b9668333/uploads/知枢-前端原型.html")
BOOT = Path(__file__).with_name("teacher_boot.js")

REPLACEMENTS = [
    (
        'children:[SE(),"，周敏"]',
        'children:[SE(),"，",(window.__hubUser&&window.__hubUser.name)||"周敏"]',
    ),
    (
        'title:"周敏 · 管理员",children:"周"',
        'title:(window.__hubUser?window.__hubUser.name+" · "+window.__hubUser.roleLabel+"，点击退出":"周敏 · 管理员"),onClick:()=>window.__hubLogout&&window.__hubLogout(),style:{border:0,padding:0,cursor:"pointer"},children:(window.__hubUser&&window.__hubUser.name||"周").slice(0,1)',
    ),
    (
        'children:["原型",n.jsx("br",{}),"示例数据"]',
        'children:[window.__hubLive?"已连接":"原型",n.jsx("br",{}),window.__hubLive?((window.__hubUser&&window.__hubUser.roleLabel)||""):"示例数据"]',
    ),
    (
        'k.useState(["app-policy","app-report"])',
        'k.useState(()=>window.__hubFavIds?window.__hubFavIds.slice():["app-policy","app-report"])',
    ),
    (
        'onClick:j=>{j.stopPropagation(),y(m.id),s(d.includes(m.id)?"已取消收藏":"已加入收藏")}',
        'onClick:j=>{j.stopPropagation(),window.__hubToggleFav?window.__hubToggleFav(m,d,f,s):(y(m.id),s(d.includes(m.id)?"已取消收藏":"已加入收藏"))}',
    ),
    ('children:"4.2 万"', 'children:(window.__hubMonth&&window.__hubMonth.runs)||"4.2 万"'),
    ('children:"1,286"', 'children:(window.__hubMonth&&window.__hubMonth.users)||"1,286"'),
    ('children:"2,914 条"', 'children:(window.__hubMonth&&window.__hubMonth.chunks)||"2,914 条"'),
    ('children:"3,180 h"', 'children:(window.__hubMonth&&window.__hubMonth.saved)||"3,180 h"'),
    (
        'Math.max(...N0.map(o=>o.v))',
        'Math.max(1,...N0.map(o=>o.v))',
    ),
    (
        'n.jsxs("select",{className:"select",style:{width:140},children:[n.jsx("option",{children:"最近 7 天"}),n.jsx("option",{children:"最近 30 天"})]})',
        'n.jsxs("select",{className:"select",style:{width:140},value:window.__hubRangeLabel||"最近 7 天",onChange:o=>window.__hubSetRange&&window.__hubSetRange(o.target.value),children:[n.jsx("option",{value:"最近 7 天",children:"最近 7 天"}),n.jsx("option",{value:"最近 30 天",children:"最近 30 天"})]})',
    ),
    (
        '["较上周 ",o.delta]',
        '[(window.__hubCompare||"较上周 "),o.delta]',
    ),
    (
        'children:[o.stats.satisfaction,"%"]',
        'children:o.stats.satisfaction==null?"—":[o.stats.satisfaction,"%"]',
    ),
    (
        'children:[x.stats.satisfaction,"%"]',
        'children:x.stats.satisfaction==null?"—":[x.stats.satisfaction,"%"]',
    ),
    (
        'x.owner.split(" · ")[1]',
        '(x.owner.split(" · ")[1]||x.owner)',
    ),
    (
        'function Wr(e){return an.find(s=>s.id===e)}',
        'function Wr(e){const s=an.find(i=>i.id===e);if(s)return s;const a=window.__hubAppNames&&window.__hubAppNames[e];return {id:e||"",name:a||"应用",desc:"",type:"simple",scene:"office",status:"draft",icon:"Sparkles",color:"#94a3b8",version:"",owner:"",knowledge:[],model:"",stats:{runs7d:0,users7d:0,satisfaction:null}}}',
    ),
    (
        'function Ws(e){return Oa.find(s=>s.id===e)}',
        'function Ws(e){return Oa.find(s=>s.id===e)||{id:e||"",name:"知识库",desc:"",type:"general",color:"#3370ff",collections:0,chunks:0,embedding:"—",updatedAt:"",health:"empty",usedBy:[]}}',
    ),
    (
        'function N1({health:e}){return e==="ok"?n.jsxs(le,{tone:"green",children:[n.jsx(fn,{size:12}),"可用"]}):e==="building"?n.jsxs(le,{tone:"blue",children:[n.jsx(jr,{size:12,className:"spin"}),"索引中"]}):n.jsxs(le,{tone:"orange",children:[n.jsx(Bs,{size:12}),"1 个文件失败"]})}',
        'function N1({health:e}){return e==="ok"||e==="healthy"?n.jsxs(le,{tone:"green",children:[n.jsx(fn,{size:12}),"可用"]}):e==="building"?n.jsxs(le,{tone:"blue",children:[n.jsx(jr,{size:12,className:"spin"}),"索引中"]}):e==="empty"||e==="pending"?n.jsx(le,{tone:"orange",children:"待构建"}):n.jsxs(le,{tone:"orange",children:[n.jsx(Bs,{size:12}),"有文件失败"]})}',
    ),
    (
        'Object.keys(Ki)',
        '["general","qa","table","web","feishu"]',
    ),
    (
        'm=Jj[e],j=(m?ga.slice(0,m.length).map((w,E)=>({...w,name:m[E],source:m[E].includes(".example.com")?"web":w.source,tags:[]})):ga).filter',
        'm=Jj[e],j=((window.__hubDocs&&window.__hubDocs[e])||(m?ga.slice(0,m.length).map((w,E)=>({...w,name:m[E],source:m[E].includes(".example.com")?"web":w.source,tags:[]})):ga)).filter',
    ),
    (
        'a=ga.find(m=>m.id===s)??ga[0]',
        'a=(window.__hubDocById&&window.__hubDocById[s])||ga.find(m=>m.id===s)||ga[0]',
    ),
    (
        'g=Sx.filter(m=>!o||m.content.includes(o)||m.title.includes(o))',
        'g=(window.__hubDocById&&window.__hubDocById[s]?[]:Sx).filter(m=>!o||m.content.includes(o)||m.title.includes(o))',
    ),
    (
        'wd.filter(o=>o.feedback==="bad"||o.status!=="ok")',
        '(window.__hubIssues||wd).filter(o=>o.feedback==="bad"||o.status!=="ok")',
    ),
    (
        'const m=ya.find(x=>x.id===g);',
        'const m=ya.find(x=>x.id===g)||{color:"#3370ff",icon:"Sparkles",name:String(g),kind:""};',
    ),
    (
        '["被 ",c.id==="t-order"?2:1," 个应用使用"]',
        '["被 ",c.used!=null?c.used:1," 个应用使用"]',
    ),
    (
        'c.status==="beta"?n.jsx(le,{tone:"orange",children:"Beta"}):n.jsxs(le,{tone:"green",children:[n.jsx(fn,{size:11}),"可用"]})',
        'c.status==="off"?n.jsx(le,{tone:"orange",children:"已停用"}):c.status==="beta"?n.jsx(le,{tone:"orange",children:"Beta"}):n.jsxs(le,{tone:"green",children:[n.jsx(fn,{size:11}),"可用"]})',
    ),
    (
        'onClick:()=>{c(!1),s(`已创建「${p}」，下一步导入数据`),e("/knowledge/kb-product/import")}',
        'onClick:()=>window.__hubCreateKb&&window.__hubCreateKb(d,p,()=>c(!1),s,e)',
    ),
    (
        'onClick:()=>e(`${c.name} 连接正常 · 312ms`)',
        'onClick:()=>window.__hubTestModel?window.__hubTestModel(c,e):e(`${c.name} 连接正常`)',
    ),
]

RENDER = 'dv.createRoot(document.getElementById("root")).render(n.jsx(k.StrictMode,{children:n.jsx(I2,{children:n.jsx(Qj,{children:n.jsx(Gj,{children:n.jsx(CE,{})})})})}));'

EXTRA_CSS = """
.login-wrap{min-height:100%;display:grid;place-items:center;background:linear-gradient(180deg,#eef3ff 0,#f4f6f8 280px);padding:24px}
.login-card{width:min(420px,calc(100vw - 32px));padding:28px;box-shadow:var(--shadow)}
.login-card .input{width:100%;flex:1 1 auto;padding-left:10px}
.login-card .btn.primary{width:100%;margin-top:16px}
button.nav-avatar{font:inherit}
button.nav-avatar:hover{color:#93370d}
"""


def once(text: str, old: str, new: str) -> str:
    count = text.count(old)
    if count != 1:
        raise SystemExit(f"替换目标出现 {count} 次，期望 1 次：{old[:80]}")
    return text.replace(old, new, 1)


def main() -> None:
    html = SOURCE.read_text(encoding="utf-8")
    script_open = html.find('<script type="module"')
    script_start = html.find(">", script_open) + 1
    script_end = html.find("</script>", script_start)
    style_open = html.find("<style", script_end)
    style_start = html.find(">", style_open) + 1
    style_end = html.find("</style>", style_start)
    body = html[script_start:script_end]
    css = html[style_start:style_end] + EXTRA_CSS
    for old, new in REPLACEMENTS:
        body = once(body, old, new)
    audit_at = body.find('[["10:42","周敏"')
    audit_end = body.find("].map(a=>", audit_at)
    if audit_at < 0 or audit_end < 0:
        raise SystemExit("找不到审计示例表")
    audit = body[audit_at:audit_end + 1]
    body = body[:audit_at] + "(window.__hubAuditRows||" + audit + ")" + body[audit_end + 1:]
    cards_at = body.find('[{icon:n.jsx(Xj,{size:15}),label:"调用次数"')
    cards_end = body.find('].map(o=>n.jsxs("div",{className:"card stat"', cards_at)
    if cards_at < 0 or cards_end < 0:
        raise SystemExit("找不到看板数字")
    cards = body[cards_at:cards_end + 1]
    body = body[:cards_at] + "((window.__hubCardsFn&&window.__hubCardsFn())||" + cards + ")" + body[cards_end + 1:]
    body = once(body, RENDER, BOOT.read_text(encoding="utf-8").strip() + "\n")
    public = ROOT / "public"
    public.mkdir(exist_ok=True)
    (public / "teacher-app.js").write_text(
        '"use strict";\n/* 由 scripts/build_teacher_ui.py 从老师的单页原型生成，并接上 /api。 */\n' + body,
        encoding="utf-8",
    )
    (public / "teacher.css").write_text(css, encoding="utf-8")
    (ROOT / "index.html").write_text(
        """<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>知枢 · AI 应用中台</title>
    <link rel="stylesheet" href="/teacher.css" />
  </head>
  <body>
    <div id="root"></div>
    <script src="/teacher-app.js"></script>
  </body>
</html>
""",
        encoding="utf-8",
    )
    print("wrote", public / "teacher-app.js", "and", public / "teacher.css")


if __name__ == "__main__":
    main()
