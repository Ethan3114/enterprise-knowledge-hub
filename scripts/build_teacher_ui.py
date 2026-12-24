"""把老师的单页原型做成站点入口，并在打包脚本末尾接上登录和 /api。

源文件不在仓库里。默认读项目共享目录里的「知枢-前端原型.html」。
生成 public/teacher-app.js、public/teacher.css，并改写 index.html。
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path("/cursor/stores/bc-1c24f773-0535-43c0-87cd-e5b6b9668333/uploads/知枢-前端原型.html")
BOOT = Path(__file__).with_name("teacher_boot.js")
FEATURES = Path(__file__).with_name("teacher_features.js")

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
        'n.jsxs("div",{className:"row",style:{alignItems:"center",flex:"none"},children:[(window.__hubUser&&window.__hubUser.role==="admin")?n.jsx("button",{className:"btn",onClick:()=>window.__hubQueries&&window.__hubQueries(),children:"提问记录"}):null,n.jsxs("select",{className:"select",style:{width:140},value:window.__hubRangeLabel||"最近 7 天",onChange:o=>window.__hubSetRange&&window.__hubSetRange(o.target.value),children:[n.jsx("option",{value:"最近 7 天",children:"最近 7 天"}),n.jsx("option",{value:"最近 30 天",children:"最近 30 天"})]})]})',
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
    (
        'value:e.id==="app-policy"?`',
        'value:(window.__hubPrompts&&window.__hubPrompts[e.id]!=null)?window.__hubPrompts[e.id]:e.id==="app-policy"?`',
    ),
    (
        '"草稿已自动保存 10:42"',
        '(window.__hubSavedLabel?window.__hubSavedLabel(s.id):"草稿已保存")',
    ),
    (
        'onClick:()=>{a(`已从模板「${x.name}」创建`),i(`/apps/${x.target}`)}',
        'onClick:()=>window.__hubCreateFromTemplate&&window.__hubCreateFromTemplate(x,a,i)',
    ),
    (
        'n.jsx(ae,{label:"应用名称",required:!0,children:n.jsx("input",{className:"input",placeholder:"例如：华东区经营周报"})})',
        'n.jsx(ae,{label:"应用名称",required:!0,children:n.jsx("input",{className:"input","aria-label":"应用名称",placeholder:"例如：华东区经营周报",onChange:x=>{window.__hubNewAppName=x.target.value}})})',
    ),
    (
        'n.jsx(ae,{label:"业务场景",children:n.jsx("select",{className:"select",children:Vr.map(x=>n.jsx("option",{children:x.name},x.key))})})',
        'n.jsx(ae,{label:"业务场景",children:n.jsx("select",{className:"select","aria-label":"业务场景",onChange:x=>{window.__hubNewAppScene=x.target.value},children:Vr.map(x=>n.jsx("option",{value:x.key,children:x.name},x.key))})})',
    ),
    (
        'o==="blank"?n.jsx("button",{className:"btn primary",onClick:()=>i(`/apps/${VC[d]}`),children:"创建"})',
        'o==="blank"?n.jsx("button",{className:"btn primary",onClick:()=>window.__hubCreateBlank&&window.__hubCreateBlank(d,a,i),children:"创建"})',
    ),
    (
        'onClick:()=>{a("已按方案创建 Agent 应用"),i("/apps/app-service")}',
        'onClick:()=>a("AI 帮我搭建还没有接口，没有创建")',
    ),
    (
        'onClick:()=>{p(!1),a(`已发布 ${s.version?`v${Number(s.version.slice(1))+1}`:"v1"}，工作台与各渠道即时生效`)}',
        'onClick:()=>window.__hubPublish&&window.__hubPublish(s,a,()=>p(!1))',
    ),
    (
        'n.jsx("textarea",{className:"textarea",style:{minHeight:70},defaultValue:s.type==="chatflow"?"大纲确认节点增加「补充要求」输入；章节撰写改为并行执行。":"新增订单查询工具；竞品比价自动转人工。"})',
        'n.jsx("textarea",{className:"textarea","aria-label":"版本说明",style:{minHeight:70},placeholder:"写一句这次改了什么",onChange:o=>{window.__hubPublishNote=o.target.value}})',
    ),
    (
        'const C=M=>{if(!M.trim()||y)return;const S=iw(e.id,M)',
        'const C=M=>{if(!M.trim()||y)return;if(window.__hubAsk){window.__hubAsk(e,M,{setMessages:d,setDraft:p,setBusy:g});return}const S=iw(e.id,M)',
    ),
    (
        'onClick:()=>{w({...j,[M.id]:"up"}),a("感谢反馈")}',
        'onClick:()=>{w({...j,[M.id]:"up"}),(window.__hubFeedback?window.__hubFeedback(M,"up",a):a("感谢反馈"))}',
    ),
    (
        'onClick:()=>{w({...j,[M.id]:"down"}),a("已记录，问题会进入知识缺口列表")}',
        'onClick:()=>{w({...j,[M.id]:"down"}),(window.__hubFeedback?window.__hubFeedback(M,"down",a):a("已记下"))}',
    ),
    (
        'function XC(){const{appId:e=""}=xl(),s=Wr(e)??an[0],[i,a]=k.useState(0);',
        'function XC(){const{appId:e=""}=xl(),s=Wr(e)??an[0],[i,a]=k.useState(0);window.__hubChatGen=window.__hubChatGen||{};window.__hubChatGen[s.id]=i;const[hist,setHist]=k.useState([]);k.useEffect(()=>{let on=!0;(window.__hubLoadChats?window.__hubLoadChats(s.id):Promise.resolve([])).then(list=>{on&&setHist(list||[])});return()=>{on=!1}},[s.id,i]);',
    ),
    (
        '(UC[s.id]??["上一次对话"])',
        '(hist.length?hist:(UC[s.id]||["还没有对话"]))',
    ),
    (
        'C=mE[x],b=()=>{E(!0),window.setTimeout(()=>{j(i),E(!1)},600)}',
        'C=(window.__hubHits!=null?window.__hubHits:mE[x]),b=()=>{E(!0);const done=()=>{j(i),E(!1)};const kbId=(location.hash.split("/")[2]||"");window.__hubRetrieve?window.__hubRetrieve(kbId,e,{mode:i,rerank:o,topK:p,score:g},done):done()}',
    ),
    (
        'const z=Sx.find(A=>A.id===M.chunk);',
        'const z=Sx.find(A=>A.id===M.chunk)||{title:M.title||"",content:M.content||""};',
    ),
    (
        'children:"智能储能柜 ES-200 用户手册 V3.2.pdf"})]})',
        'children:M.file||"—"})]})',
    ),
    (
        '[C.length," 条 · 耗时 ",x==="hybrid"?286:142," ms"]',
        '[C.length," 条 · 耗时 ",window.__hubRetrieveMs!=null?window.__hubRetrieveMs:(x==="hybrid"?286:142)," ms"]',
    ),
    (
        'xE(z.content,["E07","储能柜"])',
        'xE(z.content,String(e||"").split(/\\s+/).filter(Boolean).slice(0,4))',
    ),
    (
        '["储能柜报 E07 是什么问题？","退货运费谁承担","ES-200 最多并机几台"]',
        '(window.__hubRetrieveHistory||[])',
    ),
    (
        'x==="semantic"?n.jsx("div",{className:"card pad",style:{background:"var(--orange-50)"',
        '!window.__hubLive&&x==="semantic"?n.jsx("div",{className:"card pad",style:{background:"var(--orange-50)"',
    ),
    (
        'n.jsx("td",{children:n.jsx("button",{className:"btn sm ghost",onClick:()=>window.__hubTestModel?window.__hubTestModel(c,e):e(`${c.name} 连接正常`),children:"测试"})})',
        'n.jsx("td",{children:n.jsxs("div",{className:"row",style:{gap:6},children:[c.type==="对话"?n.jsx("button",{className:"btn sm ghost",onClick:()=>window.__hubDefaultModel&&window.__hubDefaultModel(c,e),children:"设为默认"}):null,n.jsx("button",{className:"btn sm ghost",onClick:()=>window.__hubTestModel?window.__hubTestModel(c,e):e(`${c.name} 连接正常`),children:"测试"})]})})',
    ),
    (
        'function AC({app:e}){var d,f;const s=Je(),[i,a]=k.useState(()=>Object.fromEntries(ra.map(p=>[p.key,p.on]))),[o,c]=k.useState("embed");',
        'function AC({app:e}){var d,f;const s=Je(),[i,a]=k.useState(()=>Object.fromEntries(ra.map(p=>[p.key,p.on]))),[o,c]=k.useState(window.__hubChannelTab||"embed");',
    ),
    (
        'onClick:()=>c(p.key),children:[n.jsx(p.icon,{size:20,color:"var(--primary)"})',
        'onClick:()=>{window.__hubChannelTab=p.key,c(p.key)},children:[n.jsx(p.icon,{size:20,color:"var(--primary)"})',
    ),
    (
        'function kE(){const e=Je(),[s,i]=k.useState("tools")',
        'function kE(){const e=Je(),[s,i]=k.useState(window.__hubToolsTab||"tools")',
    ),
    (
        '[["tools","工具库"],["mcp","MCP 服务"],["flows","工作流插件"],["models","模型"]].map(([c,d])=>n.jsx("button",{className:`tab ${s===c?"active":""}`,onClick:()=>i(c),children:d},c))',
        '[["tools","工具库"],["mcp","MCP 服务"],["flows","工作流插件"],["models","模型"]].map(([c,d])=>n.jsx("button",{className:`tab ${s===c?"active":""}`,onClick:()=>{window.__hubToolsTab=c,i(c)},children:d},c))',
    ),
    (
        'function wE(){const e=Je(),[s,i]=k.useState("members")',
        'function wE(){const e=Je(),[s,i]=k.useState(window.__hubSettingsTab||"members")',
    ),
    (
        '[["members","成员"],["roles","角色与权限"],["agent","Agent 接入"],["audit","审计日志"]].map(([a,o])=>n.jsx("button",{className:`tab ${s===a?"active":""}`,onClick:()=>i(a),children:o},a))',
        '[["members","成员"],["roles","角色与权限"],["agent","Agent 接入"],["audit","审计日志"]].map(([a,o])=>n.jsx("button",{className:`tab ${s===a?"active":""}`,onClick:()=>{window.__hubSettingsTab=a,i(a)},children:o},a))',
    ),
    (
        'n.jsxs("button",{className:"btn primary",children:[n.jsx(ot,{size:15}),"邀请成员"]})',
        'n.jsxs("div",{className:"row",children:[(window.__hubUser&&window.__hubUser.role==="admin")?n.jsx("button",{className:"btn",onClick:()=>window.__hubDepartments&&window.__hubDepartments(),children:"管理部门"}):null,n.jsxs("button",{className:"btn primary",onClick:()=>window.__hubInvite&&window.__hubInvite(e),children:[n.jsx(ot,{size:15}),"邀请成员"]})]})',
    ),
    (
        'n.jsx("div",{className:"page-head",children:n.jsxs("div",{className:"grow",children:[n.jsx("h1",{children:"设置"}),n.jsx("p",{children:"团队、角色与权限、Agent 接入和审计。"})]})})',
        'n.jsx("div",{className:"page-head",children:n.jsxs("div",{className:"row",children:[n.jsxs("div",{className:"grow",children:[n.jsx("h1",{children:"设置"}),n.jsx("p",{children:"团队、角色与权限、Agent 接入和审计。"})]}),s==="audit"?n.jsx("button",{className:"btn",onClick:()=>window.__hubExportAudit&&window.__hubExportAudit(e),children:"导出表格"}):null]})})',
    ),
    (
        'n.jsx("div",{className:"section-title",children:"API 密钥"})',
        'n.jsx("p",{className:"faint",style:{margin:"8px 0 12px"},children:"如果流程停下来等填写，把答案交回去再继续。调用方传来的系统提示不会改应用自己的提示词。"}),n.jsxs("div",{className:"section-title row",children:["API 密钥",n.jsx("button",{className:"btn sm",style:{marginLeft:8},onClick:()=>window.__hubCreateKey&&window.__hubCreateKey(e,s),children:"新建密钥"})]})',
    ),
    (
        'n.jsxs("tbody",{children:[n.jsxs("tr",{children:[n.jsx("td",{children:"官网客服后端"}),n.jsx("td",{className:"mono",children:"zs-app-••••3f2a"}),n.jsx("td",{children:"不限"}),n.jsx("td",{className:"faint",children:"2 分钟前"})]}),n.jsxs("tr",{children:[n.jsx("td",{children:"CRM 集成"}),n.jsx("td",{className:"mono",children:"zs-app-••••9b10"}),n.jsx("td",{children:"10 万 tokens/天"}),n.jsx("td",{className:"faint",children:"昨天"})]})]})',
        'n.jsx("tbody",{children:(window.__hubKeys&&window.__hubKeys[e.id]||[]).length?window.__hubKeys[e.id].map(p=>n.jsxs("tr",{children:[n.jsx("td",{children:p.name}),n.jsx("td",{className:"mono",children:window.__hubKeyCell?window.__hubKeyCell(p):p.masked}),n.jsx("td",{children:p.quota}),n.jsx("td",{className:"faint",children:p.used}),n.jsx("td",{children:n.jsxs("select",{className:"select sm","aria-label":"能不能改数据",value:p.writeTools||"off",onChange:ev=>window.__hubSetKeyWrite&&window.__hubSetKeyWrite(e,p,ev.target.value,s),children:[n.jsx("option",{value:"off",children:"不允许"}),n.jsx("option",{value:"confirm",children:"每次确认"})]})})]},p.id)):n.jsx("tr",{children:n.jsx("td",{colSpan:5,className:"faint",children:"还没有密钥"})})})',
    ),
    (
        'o==="link"?n.jsxs("div",{className:"row",children:[n.jsx("input",{className:"input",readOnly:!0,value:`https://ai.example.com/s/${e.id}?t=8d2f`}),n.jsxs("button",{className:"btn",onClick:()=>s("已复制链接"),children:[n.jsx(Hs,{size:14}),"复制"]}),n.jsxs("button",{className:"btn",children:[n.jsx(aj,{size:14}),"打开"]})]}):n.jsxs("div",{className:"col"',
        'o==="link"?n.jsxs("div",{children:[n.jsxs("div",{className:"row",children:[n.jsx("input",{className:"input",readOnly:!0,value:(window.__hubShare&&window.__hubShare[e.id])||"",placeholder:"还没有分享链接"}),n.jsxs("button",{className:"btn",onClick:()=>window.__hubCopyShare&&window.__hubCopyShare(e,s),children:[n.jsx(Hs,{size:14}),(window.__hubShare&&window.__hubShare[e.id])?"复制":"生成链接"]}),n.jsxs("button",{className:"btn",onClick:()=>window.__hubOpenShare&&window.__hubOpenShare(e,s),children:[n.jsx(aj,{size:14}),"打开"]})]}),n.jsx("p",{className:"faint",style:{margin:"8px 0 0"},children:window.__hubShareMeta?window.__hubShareMeta(e):"有效期 7 天，次数不限"}),n.jsxs("div",{className:"col",style:{marginTop:10,alignItems:"stretch"},children:[n.jsx("span",{children:"能不能改数据"}),n.jsxs("select",{className:"select","aria-label":"能不能改数据",value:(window.__hubWriteTools&&window.__hubWriteTools[e.id])||"off",onChange:ev=>window.__hubSetWrite&&window.__hubSetWrite(e,ev.target.value,s),children:[n.jsx("option",{value:"off",children:"不允许访客改数据"}),n.jsx("option",{value:"confirm",children:"每次都要访客自己点确认"})]})]})]}):n.jsxs("div",{className:"col"',
    ),
    (
        'n.jsx("strong",{children:"最新差评与转人工"})',
        'n.jsxs("div",{className:"row",children:[n.jsx("strong",{className:"grow",children:"最新差评与转人工"}),(window.__hubUser&&window.__hubUser.handoffStaff)?n.jsx("button",{className:"btn sm",onClick:()=>window.__hubHandoff&&window.__hubHandoff(),children:"去处理"}):null]})',
    ),
    (
        'n.jsx("div",{className:"nav-avatar",title:(window.__hubUser?',
        'n.jsx(window.HubBell,{}),n.jsx("button",{type:"button",className:"nav-avatar",title:(window.__hubUser?',
    ),
    (
        'o!=="start"&&o!=="sys"?n.jsxs("div",{className:"row",style:{padding:12,borderTop:"1px solid var(--border)"},children:[n.jsxs("button",{className:"btn sm",children:[n.jsx(Hs,{size:13}),"复制"]}),n.jsxs("button",{className:"btn sm danger",onClick:i,children:[n.jsx(xa,{size:13}),"删除节点"]})]}):null',
        'o!=="start"&&o!=="sys"?n.jsxs(n.Fragment,{children:[window.__hubNodeHint?window.__hubNodeHint(e):null,n.jsxs("div",{className:"row",style:{padding:12,borderTop:"1px solid var(--border)"},children:[n.jsxs("button",{className:"btn sm",children:[n.jsx(Hs,{size:13}),"复制"]}),n.jsxs("button",{className:"btn sm",onClick:()=>window.__hubTryStep&&window.__hubTryStep(e),children:"试这一步"}),n.jsxs("button",{className:"btn sm danger",onClick:i,children:[n.jsx(xa,{size:13}),"删除节点"]})]})]}):null',
    ),
    (
        'n.jsx("strong",{className:"grow",children:"调试运行"})',
        'n.jsx("strong",{children:"调试运行"}),n.jsx("button",{className:"btn sm",onClick:()=>window.__hubRuns&&window.__hubRuns(e),children:"运行记录"}),n.jsx("span",{className:"grow"})',
    ),
    (
        'style:{width:260,maxHeight:"calc(100% - 24px)",overflow:"auto",boxShadow:"var(--shadow-lg)",padding:12}',
        'style:{width:260,maxHeight:"calc(100vh - 160px)",overflow:"auto",boxShadow:"var(--shadow-lg)",padding:12}',
    ),
    (
        's==="models"?n.jsxs("button",{className:"btn primary",children:[n.jsx(ot,{size:15}),"接入模型"]}):n.jsxs("button",{className:"btn primary",onClick:()=>o(!0),children:[n.jsx(ot,{size:15}),"新建工具"]})',
        'n.jsxs("div",{className:"row",children:[n.jsx("button",{className:"btn",onClick:()=>window.__hubSecrets&&window.__hubSecrets(),children:"密钥库"}),s==="models"?n.jsxs("button",{className:"btn primary",children:[n.jsx(ot,{size:15}),"接入模型"]}):n.jsxs("button",{className:"btn primary",onClick:()=>o(!0),children:[n.jsx(ot,{size:15}),"新建工具"]})]})',
    ),
    (
        'n.jsxs("select",{className:"select",children:[n.jsx("option",{children:"Bearer Token（从密钥库读取）"}),n.jsx("option",{children:"无"}),n.jsx("option",{children:"API Key Header"})]})',
        'n.jsxs(n.Fragment,{children:[n.jsxs("select",{className:"select",children:[n.jsx("option",{children:"Bearer Token（从密钥库读取）"}),n.jsx("option",{children:"无"}),n.jsx("option",{children:"API Key Header"})]}),n.jsx("button",{type:"button",className:"btn sm",style:{marginTop:8},onClick:()=>window.__hubSecrets&&window.__hubSecrets(),children:"管理密钥"})]})',
    ),
    (
        'n.jsx("th",{children:"名称"}),n.jsx("th",{children:"密钥"}),n.jsx("th",{children:"额度"}),n.jsx("th",{children:"最近使用"})',
        'n.jsx("th",{children:"名称"}),n.jsx("th",{children:"密钥"}),n.jsx("th",{children:"额度"}),n.jsx("th",{children:"最近使用"}),n.jsx("th",{children:"能不能改数据"})',
    ),
    (
        'n.jsx("td",{children:a.dept}),n.jsx("td",{children:n.jsx(le,{tone:a.role==="平台管理员"?"blue":"",children:a.role})})',
        'n.jsx("td",{children:window.__hubDeptCell?window.__hubDeptCell(a):a.dept}),n.jsx("td",{children:n.jsx(le,{tone:a.role==="平台管理员"?"blue":"",children:a.role})})',
    ),
    (
        'function PC({app:e}){const s=Je(),i=k.useMemo(()=>SC(e.id),[e.id]),[a,o,c]=H3(i.nodes),[d,f,p]=O3(i.edges),',
        'function PC({app:e}){window.__hubFlowApp=e;k.useEffect(()=>{let alive=1;window.__hubSetCanvasNodes=o;window.__hubSetCanvasEdges=f;window.__hubClearSelection=()=>x(null);window.__hubLoadCanvas&&window.__hubLoadCanvas(e.id).then(view=>{if(alive&&view&&view.nodes&&view.nodes.length){o(view.nodes);f(view.edges)}});return()=>{alive=0}},[e.id]);const s=Je(),i=k.useMemo(()=>SC(e.id),[e.id]),[a,o,c]=H3(i.nodes),[d,f,p]=O3(i.edges),',
    ),
    (
        '{kind:"start",name:"流程开始",icon:nj,color:"#3370ff",cat:"基础",desc:"用户输入的问题和文件",dev:"todo"}',
        '{kind:"start",name:"流程开始",icon:nj,color:"#3370ff",cat:"基础",desc:"用户输入的问题和文件",dev:"todo"},{kind:"note",name:"便签",icon:nj,color:"#f79009",cat:"基础",desc:"写在画布上的说明",dev:"todo"}',
    ),
    (
        'o==="start"?n.jsx(ae,{label:"输出",children:n.jsxs("div",{className:"col",children:[n.jsx(le,{children:"用户问题 · string"}),n.jsx(le,{children:"上传文件 · file[]"}),n.jsx(le,{children:"对话历史 · messages"})]})}):null',
        'o==="note"?n.jsx(window.HubNotePanel,{node:e}):o==="start"?n.jsx(window.HubStartPanel,{node:e}):null',
    ),
    (
        'o==="llm"||o==="classify"||o==="extract"||o==="rewrite"||o==="agent"?',
        'o==="classify"||o==="extract"||o==="rewrite"||o==="agent"?',
    ),
    (
        'o==="llm"?["回复","tokens"]',
        'o==="llm"?["text","reasoning_content","usage"]',
    ),
    (
        'W=k.useCallback((_,L)=>{var Q;const J=hl[_]',
        'W=k.useCallback((_,L)=>{if(window.__hubTakeAdd&&window.__hubTakeAdd(_,L))return;var Q;const J=hl[_]',
    ),
    (
        '[y,g]=k.useState(!0),[m,x]=k.useState(null)',
        '[y,g]=k.useState(!1),[hubHand,setHubHand]=k.useState(!0),[m,x]=k.useState(null)',
    ),
    (
        'onPaneClick:()=>x(null),defaultViewport:',
        'onPaneClick:()=>x(null),panOnDrag:hubHand,selectionOnDrag:!hubHand,defaultViewport:',
    ),
    (
        'n.jsx(Zs,{position:"top-left",children:y?n.jsx(_C,{onAdd:_=>W(_),onClose:()=>g(!1)}):n.jsxs("button",{className:"btn",style:{boxShadow:"var(--shadow)"},onClick:()=>g(!0),children:[n.jsx(ot,{size:15}),"添加节点"]})}',
        'n.jsx(Zs,{position:"top-left",children:n.jsx(window.HubCanvasRail,{hand:hubHand,setHand:setHubHand,onAdd:W,nodes:a})}',
    ),
    (
        'o=e.data.kind,[c,d]=k.useState(8e3),[f,p]=k.useState(.4);return n.jsxs("div",{style:{display:"flex",flexDirection:"column",height:"100%"},children:[n.jsxs("div",{className:"row"',
        'o=e.data.kind,[c,d]=k.useState(8e3),[f,p]=k.useState(.4);return n.jsxs("div",{className:o==="llm"?"dfy-shell":"",style:{display:"flex",flexDirection:"column",height:"100%"},children:[o==="llm"?null:n.jsxs("div",{className:"row"',
    ),
    (
        'n.jsx("p",{className:"faint",style:{marginBottom:14},children:a.desc})',
        'o==="llm"?null:n.jsx("p",{className:"faint",style:{marginBottom:14},children:a.desc})',
    ),
    (
        'n.jsx("div",{className:"divider"}),n.jsx("div",{className:"faint",style:{marginBottom:6},children:"输出变量"}),n.jsx("div",{className:"row wrap",style:{gap:4},children:(o==="kb"?["引用内容","引用数量"]:o==="llm"?["text","reasoning_content","usage"]:o==="extract"?["合同类型","甲方","金额"]:["结果"]).map(y=>n.jsx(le,{children:y},y))}),n.jsxs("div",{className:"row",style:{marginTop:10},children:[n.jsx("span",{className:"grow",children:"失败时"}),n.jsxs("select",{className:"select sm",style:{width:150},children:[n.jsx("option",{children:"终止流程并提示"}),n.jsx("option",{children:"重试 2 次"}),n.jsx("option",{children:"走异常分支"})]})]})',
        'o==="llm"?null:n.jsxs(n.Fragment,{children:[n.jsx("div",{className:"divider"}),n.jsx("div",{className:"faint",style:{marginBottom:6},children:"输出变量"}),n.jsx("div",{className:"row wrap",style:{gap:4},children:(o==="kb"?["引用内容","引用数量"]:o==="llm"?["text","reasoning_content","usage"]:o==="extract"?["合同类型","甲方","金额"]:["结果"]).map(y=>n.jsx(le,{children:y},y))}),n.jsxs("div",{className:"row",style:{marginTop:10},children:[n.jsx("span",{className:"grow",children:"失败时"}),n.jsxs("select",{className:"select sm",style:{width:150},children:[n.jsx("option",{children:"终止流程并提示"}),n.jsx("option",{children:"重试 2 次"}),n.jsx("option",{children:"走异常分支"})]})]})]})',
    ),
    (
        'o!=="start"&&o!=="sys"?n.jsxs(n.Fragment,{children:[window.__hubNodeHint',
        'o!=="start"&&o!=="sys"&&o!=="llm"?n.jsxs(n.Fragment,{children:[window.__hubNodeHint',
    ),
    (
        'window.__hubClearSelection=()=>x(null);',
        'window.__hubClearSelection=()=>x(null);window.__hubPatchCanvas=(id,patch)=>Z([id],patch);',
    ),
    (
        'o=e.data.kind,[c,d]=k.useState(8e3)',
        'o=window.__hubOwnPanel&&window.__hubOwnPanel(e)?"hubown":e.data.kind,[c,d]=k.useState(8e3)',
    ),
    ('className:o==="llm"?"dfy-shell":""', 'className:o==="llm"||o==="hubown"?"dfy-shell":""'),
    ('o==="llm"?null:n.jsxs("div",{className:"row"', 'o==="llm"||o==="hubown"?null:n.jsxs("div",{className:"row"'),
    ('o==="llm"?null:n.jsx("p"', 'o==="llm"||o==="hubown"?null:n.jsx("p"'),
    (
        'o==="llm"?null:n.jsxs(n.Fragment,{children:[n.jsx("div",{className:"divider"})',
        'o==="llm"||o==="hubown"?null:n.jsxs(n.Fragment,{children:[n.jsx("div",{className:"divider"})',
    ),
    ('o!=="start"&&o!=="sys"&&o!=="llm"?', 'o!=="start"&&o!=="sys"&&o!=="llm"&&o!=="hubown"?'),
    (
        'o==="note"?n.jsx(window.HubNotePanel,{node:e}):',
        'o==="hubown"?n.jsx(window.HubNodePanel,{node:e}):o==="note"?n.jsx(window.HubNotePanel,{node:e}):',
    ),
    (
        '{kind:"answer",name:"指定回复",icon:Ej,color:"#12b76a",cat:"基础",desc:"向用户输出固定或拼接的内容",dev:"todo"}',
        '{kind:"answer",name:"指定回复",icon:Ej,color:"#12b76a",cat:"基础",desc:"向用户输出固定或拼接的内容",dev:"todo"},{kind:"end",name:"结束",icon:Ej,color:"#12b76a",cat:"基础",desc:"流程在这里结束",dev:"ready"}',
    ),
    (
        '{kind:"var",name:"变量更新",icon:Uj,color:"#f79009",cat:"逻辑",desc:"修改全局或节点变量",dev:"todo"}',
        '{kind:"var",name:"变量更新",icon:Uj,color:"#f79009",cat:"逻辑",desc:"修改全局或节点变量",dev:"todo"},{kind:"aggregator",name:"变量聚合",icon:Uj,color:"#f79009",cat:"逻辑",desc:"把多条分支的输出汇总成一个变量",dev:"ready"},{kind:"list_op",name:"列表操作",icon:ex,color:"#f79009",cat:"逻辑",desc:"对 JSON 数组筛选、排序和截取",dev:"ready"}',
    ),
    (
        '{kind:"loop",name:"循环",icon:Aj,color:"#f79009",cat:"逻辑",desc:"对数组逐项执行子流程",dev:"todo"}',
        '{kind:"iteration",name:"迭代",icon:Aj,color:"#0e9384",cat:"逻辑",desc:"对数组逐项执行并按顺序收集结果数组",dev:"ready"},{kind:"loop",name:"循环",icon:Aj,color:"#f79009",cat:"逻辑",desc:"对数组逐项执行子流程",dev:"todo"}',
    ),
    (
        '{kind:"choice",name:"用户选择",icon:Nj,color:"#dd2590",cat:"交互",desc:"暂停流程，让用户确认或选择",dev:"todo"}',
        '{kind:"choice",name:"用户选择",icon:Nj,color:"#dd2590",cat:"交互",desc:"暂停流程，让用户确认或选择",dev:"todo"},{kind:"handoff",name:"转人工",icon:vl,color:"#dd2590",cat:"交互",desc:"结束流程并转接人工客服",dev:"ready"}',
    ),
    (
        's.kind==="ifelse"?p===0?"IF":"ELSE":`#${p+1}`',
        's.kind==="ifelse"?(p===s.branches.length-1?"ELSE":p===0?"IF":"ELIF"):`#${p+1}`',
    ),
    (
        'P=k.useCallback(_=>f(L=>Vg({..._,id:`${_.source}-${_.sourceHandle??"o"}-${_.target}`},L)),[f])',
        'P=k.useCallback(_=>{if(window.__hubConnectCanvas&&window.__hubConnectCanvas(_))return;f(L=>Vg({..._,id:`${_.source}-${_.sourceHandle??"o"}-${_.target}`},L))},[f])',
    ),
    (
        'onEdgesChange:p,onConnect:P,',
        'onEdgesChange:p,onEdgesDelete:_=>window.__hubDeleteCanvasEdges&&window.__hubDeleteCanvasEdges(_),onConnect:P,',
    ),
    (
        's("当前流程未配置系统节点")',
        'window.__hubOpenGlobals?window.__hubOpenGlobals():s("当前流程未配置系统节点")',
    ),
    (
        'n.jsxs("button",{className:"btn primary",onClick:()=>g(!0),children:[n.jsx(ot,{size:16}),"新建应用"]})',
        'n.jsxs("div",{className:"row",style:{gap:8},children:[n.jsx("button",{className:"btn",onClick:()=>window.__hubImportApp&&window.__hubImportApp(e),children:"导入应用"}),n.jsxs("button",{className:"btn primary",onClick:()=>g(!0),children:[n.jsx(ot,{size:16}),"新建应用"]})]})',
    ),
    (
        'n.jsxs("button",{className:"btn",onClick:()=>i(`/chat/${s.id}`),children:[n.jsx(Zd,{size:14}),"试用线上版"]})',
        '(s.type==="chatflow"||s.type==="workflow")?n.jsx("button",{className:"btn",onClick:()=>window.__hubExportApp&&window.__hubExportApp(s,a),children:"导出"}):null,n.jsxs("button",{className:"btn",onClick:()=>i(`/chat/${s.id}`),children:[n.jsx(Zd,{size:14}),"试用线上版"]})',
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
.hub-mask{position:fixed;inset:0;background:rgba(15,23,42,.35);display:grid;place-items:center;z-index:80;padding:24px}
.hub-mask .login-card .btn.primary{width:auto;margin-top:0}
.hub-form-actions{display:flex;gap:8px;justify-content:flex-end;margin-top:16px}
.hub-panel{width:min(920px,calc(100vw - 32px));max-height:calc(100vh - 48px);overflow:auto;padding:20px 22px}
.hub-panel h2{font-size:18px;margin:0}
.hub-scroll{max-height:360px;overflow:auto}
.hub-split{display:grid;grid-template-columns:280px 1fr;gap:16px;min-height:240px}
.hub-pick{width:100%;text-align:left;background:#fff;border:0;border-bottom:1px solid var(--border);cursor:pointer}
.hub-out{white-space:pre-wrap;background:var(--bg-soft);border-radius:8px;padding:10px;margin-top:8px;font-size:13px}
.hub-bell-wrap{position:relative;display:flex;justify-content:center}
.hub-bell{position:relative;width:34px;height:34px;margin-top:6px;border-radius:50%;border:1px solid #c9d8ff;background:#eef4ff;color:#3370ff;display:grid;place-items:center;padding:0;cursor:pointer}
.hub-bell:hover{background:#e4edff}
.nav>.hub-bell-wrap+button.nav-avatar{margin-top:6px}
.hub-bell-count{position:absolute;top:-4px;right:-4px;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:#f04438;color:#fff;font-size:10px;line-height:16px;text-align:center}
.hub-bell-pop{position:fixed;left:76px;bottom:16px;width:320px;max-height:360px;overflow:auto;background:#fff;border:1px solid var(--border);border-radius:12px;box-shadow:var(--shadow);z-index:70;padding:10px}
.hub-note{display:block;width:100%;text-align:left;border:0;background:transparent;padding:8px 4px;border-bottom:1px solid var(--border);cursor:pointer}
.hub-note.unread{background:#f5f8ff}
.guest-page{min-height:100%;display:flex;flex-direction:column;background:var(--bg-soft)}
.guest-bar{display:flex;gap:12px;align-items:center;padding:16px 20px;background:#fff;border-bottom:1px solid var(--border)}
.guest-log{flex:1;overflow:auto;padding:20px;display:flex;flex-direction:column;gap:12px}
.guest-ask{display:flex;gap:8px;padding:12px 20px 20px;background:#fff;border-top:1px solid var(--border)}
.guest-ask .input{flex:1}
.guest-card{margin:0 20px 12px;padding:14px}
.guest-field{display:block;margin:8px 0}
.guest-error{color:var(--red);margin:8px 20px}
.hub-invite-error{color:var(--red);min-height:18px;font-size:13px}
"""


def swap(text: str, start: str, end: str, replacement: str) -> str:
    at = text.find(start)
    stop = text.find(end, at + len(start) if at >= 0 else 0)
    if at < 0 or stop < 0:
        raise SystemExit(f"找不到要换掉的函数：{start} … {end}")
    return text[:at] + replacement + text[stop:]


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
    body = swap(body, "function IC({app:e}){", "const $C=", "function IC(e){return hubLogsView(e)}")
    body = swap(body, "function DC({app:e}){", "function FC({app:e}){", "function DC(e){return hubEvalView(e)}\n")
    body = swap(body, "function FC({app:e}){", "const HC=", "function FC(e){return hubVersionView(e)}\n")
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
    boot = BOOT.read_text(encoding="utf-8").strip()
    features = FEATURES.read_text(encoding="utf-8").strip()
    marker = "hubBoot();"
    if boot.count(marker) != 1:
        raise SystemExit("teacher_boot.js 里 hubBoot() 不是恰好一处")
    boot = boot.replace(marker, features + "\n" + marker, 1)
    body = once(body, RENDER, boot + "\n")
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
    <link rel="stylesheet" href="/dify-llm.css" />
    <link rel="stylesheet" href="/hub-ui.css" />
    <link rel="stylesheet" href="/site-apps.css" />
  </head>
  <body>
    <div id="root"></div>
    <script src="/teacher-app.js"></script>
    <script src="/hub-ui-core.js"></script>
    <script src="/hub-ui-start.js"></script>
    <script src="/hub-ui-nodes.js"></script>
    <script src="/site-apps.js"></script>
  </body>
</html>
""",
        encoding="utf-8",
    )
    print("wrote", public / "teacher-app.js", "and", public / "teacher.css")


if __name__ == "__main__":
    main()
