import {readFileSync} from 'node:fs'
import {plan,draw,merge,home} from './projects.mjs'
const markdown=merge(readFileSync('README.md','utf8'),[])
const state={"original":["1514889151","1514052144","1513275600","1512041325","1347112747","1510980239","1510981527","1511030885","1511031025","1511031215","1511030728"],"excluded":["1511031118","1016164304","1045360856","1025431703","1017546605","1014842098","1014858520","1511013185"],"added":[]}
const fixture=(id,name)=>({databaseId:id,name,createdAt:'2026-01-01T00:00:00Z',description:'A test | <img> & **link**',languages:{edges:[{node:{name:'JavaScript'}}]}})
const base=[...state.original,...state.excluded].map((id,i)=>fixture(id,'existing-'+i))
const fresh=fixture(222,'fresh-project')
const check=x=>{if(!x)throw Error('Project test failed')}
check(plan(state,base).length===0)
check(merge(markdown,[])===markdown)
check(plan(state,[...base,fresh]).length===1)
const files={}
const render=(r,n,url)=>draw(r,n,{url},d=>'01 Jan 2026',(p,s)=>files[p]=s)
const row=render(fresh,12,null)
const first=merge(markdown,[row])
check(first.includes('| 12 |')&&first.includes('row-12.svg')&&first.includes('none-1.svg'))
check(!row.text.includes('<img>')&&row.text.includes('&#124;')&&row.text.includes('—'))
check(merge(first,[row])===first)
check(merge(first,[])===markdown)
const rename={...fresh,name:'renamed',defaultBranchRef:{target:{committedDate:fresh.createdAt}}}
const second=fixture(333,'another')
const next=plan(state,[second,...base,rename])
check(next.length===2&&next[0].name==='renamed')
const both=merge(first,next.map((r,i)=>render(r,12+i,'https://example.org/')))
check(both.includes('| 13 |')&&both.includes('live-0.svg')&&!both.includes('fresh-project'))
check(home('javascript:alert(1)')==='')
check(plan(state,base).length===0)
check(plan(state,[...base,rename])[0].name==='renamed')
check(plan(state,Array.from({length:120},(_,i)=>fixture(500+i,'project-'+i))).length===120)
console.log('Featured projects checks passed')
import {portfolioEntry} from './projects.mjs'
const item=portfolioEntry(fresh,{url:'https://example.org/'})
check(item.id==='222'&&item.name===fresh.name&&item.languages[0]==='JavaScript'&&item.live==='https://example.org/')
check(portfolioEntry(fresh,{url:'javascript:alert(1)'}).live==='')
check(portfolioEntry({...fresh,description:null,languages:{edges:[]}},{url:''}).languages.length===0)

const orbit=fixture(1519283416,'mek-orbit')
const order={original:[],excluded:[],added:['1519283416']}
const nextRepo=fixture(999999,'next-project')
check(plan(order,[nextRepo,orbit]).map(x=>x.name).join(',')==='mek-orbit,next-project')
check(plan(order,[orbit,nextRepo]).length===2)
check(render(orbit,12,'https://mek-khondakar.github.io/mek-orbit/').text.includes('MEK Orbit'))
