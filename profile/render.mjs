import {writeFileSync,readFileSync} from 'node:fs'
import {syncProjects} from './projects.mjs'

const query=`query($after:String){user(login:"mek-khondakar"){
 contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date weekday contributionCount contributionLevel}}}}
 repositories(first:50,after:$after,privacy:PUBLIC,ownerAffiliations:OWNER,orderBy:{field:CREATED_AT,direction:ASC}){
 totalCount pageInfo{hasNextPage endCursor} nodes{
 databaseId name createdAt isFork description homepageUrl
 defaultBranchRef{target{... on Commit{committedDate}}}
 forkCount stargazerCount languages(first:100,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}
 }}}}`
const all=[]
let after=null,c,expected
do {
 const response=await fetch('https://api.github.com/graphql',{
  method:'POST',headers:{Authorization:'Bearer '+process.env.TOKEN,'Content-Type':'application/json'},
  body:JSON.stringify({query,variables:{after}})
 })
 const result=await response.json()
 if(!response.ok||result.errors)throw Error(JSON.stringify(result.errors||response.status))
 const user=result.data.user,page=user.repositories
 c=user.contributionsCollection.contributionCalendar
 expected=page.totalCount
 all.push(...page.nodes)
 after=page.pageInfo.hasNextPage?page.pageInfo.endCursor:null
}while(after)
if(all.length!==expected||new Set(all.map(x=>x.databaseId)).size!==expected||all.some(x=>!x.databaseId)||c.weeks.length<52)throw Error('Incomplete data')
// Frequent discovery runs skip image generation and the activity refresh.
if(process.env.PROJECTS_ONLY==='1'){
 const known=JSON.parse(readFileSync('profile/project-order.json','utf8'))
 const ids=new Set([...known.original,...known.excluded,...known.added])
 const visible=new Set(all.map(repo=>String(repo.databaseId)))
 const feed=JSON.parse(readFileSync('profile/portfolio-projects.json','utf8'))
 if(all.some(repo=>!ids.has(String(repo.databaseId))) ||
    feed.some(repo=>!visible.has(String(repo.id))) ||
    known.added.some(id=>visible.has(id)&&!feed.some(repo=>String(repo.id)===id))){
  const source=readFileSync('README.md','utf8')
  const format=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Dhaka',day:'2-digit',month:'short',year:'numeric'})
  const next=await syncProjects(source,all,iso=>format.format(new Date(iso)))
  if(next!==source)writeFileSync('README.md',next)
 }else console.log('Public project list unchanged')
 process.exit(0)
}
const r={nodes:all.filter(x=>!x.isFork)}
const sizes=new Map()
for(const repo of r.nodes)for(const {size,node} of repo.languages.edges)
 sizes.set(node.name,(sizes.get(node.name)||0)+size)
const colors=['#64efda','#82baff','#bf9aff','#ffbb87']
const total=[...sizes.values()].reduce((a,b)=>a+b,0)
const langs=[...sizes].sort((a,b)=>b[1]-a[1]).slice(0,sizes.size>8?7:8)
const rest=total-langs.reduce((n,l)=>n+l[1],0)
if(rest)langs.push(['Other',rest])
const label=(x,y,s,t,f='white')=>`<text x="${x}" y="${y}" font-size="${s}" fill="${f}">${t}</text>`
function save(name,h,body,width=900){
 writeFileSync('profile/'+name+'.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${h}" font-family="Arial,sans-serif"><rect width="${width}" height="${h}" rx="24" fill="#101e36"/>${body}</svg>`)
}
const weeks=c.weeks.map(w=>w.contributionDays.reduce((n,d)=>n+d.contributionCount,0))
const days=c.weeks.flatMap(w=>w.contributionDays)
let best=0,run=0
for(const d of days){
 run=d.contributionCount?run+1:0
 best=Math.max(best,run)
}
const palette={HTML:'#ed5933',JavaScript:'#f1df54',CSS:'#9960c9',TypeScript:'#438cd1',Python:'#498ac1',C:'#97a4be',Shell:'#afe45f',Other:'#9daec4'}
const cards=[
 ['Public repos',all.length,'M4 3h16v18H4z M8 3v18 M11 8h6'],
 ['Stars',r.nodes.reduce((sum,n)=>sum+n.stargazerCount,0),'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z'],
 ['Contributions',c.totalContributions,'M1 12h5l3-9 5 18 3-9h6'],
 ['Best streak',best+(best===1?' day':' days'),'M14 2 4 14h7l-1 8 10-13h-7Z']
]
const weekdays=Array(7).fill(0)
for(const d of days)weekdays[d.weekday]+=d.contributionCount
const peak=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][weekdays.indexOf(Math.max(...weekdays))]
cards.push(
 ['Current streak',run+(run===1?' day':' days'),'M19 5a10 10 0 1 1-8-3 M19 1v5h-5 M8 12l3 3 9-10'],
 ['Forks',r.nodes.reduce((n,a)=>n+a.forkCount,0),'M6 7a2.5 2.5 0 1 0-.1 0M18 7a2.5 2.5 0 1 0-.1 0M6 7v3q0 2 6 2t6-2V7M12 12v5m0 0a2.5 2.5 0 1 0 .1 0'],
 ['Active days',days.filter(d=>d.contributionCount).length,'M3 5h18v16H3zM3 10h18M8 2v5m8-5v5M8 15l3 3 5-5'],
 ['Top weekday',c.totalContributions?peak:'—','M3 21V11h4v10zM10 21V3h4v18zM17 21V8h4v13z'])
writeFileSync('portrait-data.json', JSON.stringify({
 calendar:c.weeks,days,weeks,stats:[...cards.slice(0,3).map(card=>card.slice(0,2)),
 ['Active days',cards[6][1]],['Current streak',run],['Best streak',best]]
}))
const stamp=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Dhaka',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:true}).format(new Date()).replace(',',' · ').toUpperCase()
for(const mobile of [false,true]){
 const W=mobile?450:900, cols=mobile?1:2, L=mobile?20:28
 const chartY=(mobile?444:242)+Math.ceil(langs.length/cols)*53+35,H=chartY+155
 const txt=(x,y,t,size=16,color='#d6e2f6',weight=400,anchor='start')=>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}">${String(t).replaceAll('&','&amp;').replaceAll('<','&lt;')}</text>`
 let svg=`<defs><linearGradient id="bg" x2=".8" y2="1"><stop stop-color="#142745"/><stop offset="1" stop-color="#090f1f"/></linearGradient><linearGradient id="bar" x2="0" y2="1"><stop stop-color="#61efd8"/><stop offset="1" stop-color="#589aff"/></linearGradient></defs><rect width="${W}" height="${H}" rx="24" fill="url(#bg)"/>`
 cards.forEach(([title,value,path],i)=>{
  const k=mobile?2:4,w=(W-32)/k-10,x=21+i%k*(w+10),y=20+Math.floor(i/k)*96,f=colors[i%4]
  svg+=`<g transform="translate(${x} ${y})"><rect width="${w}" height="84" rx="13" fill="#101c31" stroke="#2c405d"/><circle cx="33" cy="42" r="20" fill="${f}" opacity=".09"/><path transform="translate(21 30)" d="${path}" stroke="${f}" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>${txt(64,32,title)}${txt(64,63,value,i===7?20:28,f,700)}</g>`
 })
 const y0=mobile?434:236
 svg+=txt(L,y0,'Languages by code size',19,'white',700)
 langs.forEach(([name,size],i)=>{
  const w=(W-2*L-(cols-1)*30)/cols,x=L+i%cols*(w+30),y=y0+35+Math.floor(i/cols)*53
  const pct=100*size/total,f=palette[name]||['#95a6ff','#fd9aa9','#c1eb60'][i%3]
  svg+=txt(x,y,name,17)+txt(x+w,y,pct<.1?'<0.1%':pct.toFixed(1)+'%',16,'#cbdbef',400,'end')
  svg+=`<circle cx="${x+w-80}" cy="${y-5}" r="4" fill="${f}"/><rect x="${x}" y="${y+11}" width="${w}" height="7" rx="3.5" fill="#263851"/><rect x="${x}" y="${y+11}" width="${Math.max(2,w*pct/100)}" height="7" rx="3.5" fill="${f}"/>`
 })
 const y=chartY
 svg+=txt(L,y,'Weekly activity',19,'white',700)+txt(W-L,y,days[0].date+' / '+days.at(-1).date,15,'#b6c9df',400,'end')
 for(const t of [18,56,94])svg+=`<path d="M${L} ${y+t}H${W-L}" stroke="#2b405b" stroke-dasharray="3 5"/>`
 const step=(W-2*L)/weeks.length
 weeks.forEach((n,i)=>{
  const h=n?Math.max(5,76*n/Math.max(...weeks)):2
  svg+=`<rect x="${L+step*(i+.2)}" y="${y+94-h}" width="${step*.6}" height="${h}" rx="2" fill="${n?'url(#bar)':'#40516a'}"><title>${n} contributions</title></rect>`
 })
 svg+=`<path d="M${L} ${y+112}H${W-L}" stroke="#27384e"/><circle cx="${L+5}" cy="${y+133}" r="4" fill="#60ead3"/>`+txt(L+20,y+138,'Last updated · '+stamp+' (UTC+6)',mobile?14:15,'#a7dadf')
 save(mobile?'activity-mobile':'activity',H,svg,W)
}
let grid=label(24,40,25,'Contribution calendar'),month=''
const levels=['NONE','FIRST_QUARTILE','SECOND_QUARTILE','THIRD_QUARTILE','FOURTH_QUARTILE']
c.weeks.forEach(({contributionDays:days},i)=>{
 const x=24+i*16
 const m=days[0].date.slice(5,7)
 if(m!==month&&i>0&&i<52)grid+=label(x,78,18,'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[+m-1],'#abc3df')
 month=m
 for(const d of days){
 const y=92+d.weekday*16
 const fill=['#243551','#17616b','#21998b','#43cbae','#8affd1'][levels.indexOf(d.contributionLevel)]
 grid+=`<rect x="${x}" y="${y}" rx="3" width="13" height="13" fill="${fill}"/>`
 }
})

// A closed route keeps the tail moving smoothly through the loop boundary.
// Each target is reached by a short Manhattan path on the calendar grid.
{
const targets=[[2,1],[10,3],[17,0],[25,3],[34,1],[42,3],[50,0],
 [50,5],[43,4],[35,6],[27,4],[19,6],[11,4],[2,6]]
let [x,y]=targets[0]
const points=[[x,y]], meals=[]
for(const [tx,ty] of [...targets.slice(1),targets[0]]){
 const start=points.length-1
 const move=(a,b)=>{
  while(x!==a||y!==b){
   x+=Math.sign(a-x)
   y+=Math.sign(b-y)
   points.push([x,y])
  }
 }
 const mid=Math.round((x+tx)/2)
 move(mid,y)
 move(mid,ty)
 move(tx,ty)
 meals.push({tx,ty,start,end:points.length-1})
}
const steps=points.length-1, duration=steps*0.16
const route=points.map(([a,b],i)=>(i?'L':'M')+(30.5+16*a)+' '+(98.5+16*b)).join('')
let animation='<style>@media(prefers-reduced-motion:reduce){.hunt{display:none}}</style><g class="hunt">'
for(const {tx,ty,start,end} of meals){
 const times=[0],visible=[start===0?1:0]
 if(start){times.push(start/steps);visible.push(1)}
 if(end<steps){times.push(end/steps);visible.push(0)}
 times.push(1);visible.push(0)
 animation+=`<g transform="translate(${30.5+tx*16} ${98.5+ty*16})" opacity="0">
 <animate attributeName="opacity" calcMode="discrete" keyTimes="${times.join(';')}" values="${visible.join(';')}" dur="${duration}s" repeatCount="indefinite"/>
 <circle r="6" fill="none" stroke="#ffd28a"><animate attributeName="r" values="5;10" dur="1s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="1s" repeatCount="indefinite"/></circle>
 <circle r="4.6" fill="#ffbc57" stroke="#482e15"/><circle cx="-1.2" cy="-1.2" r="1.6" fill="#fff6c9"/></g>`
}
for(let i=4;i>=0;i--){
 animation+=`<g opacity="${1-i*.19}"><animateMotion path="${route}" calcMode="paced" begin="${(i-steps)*.16}s" dur="${duration}s" repeatCount="indefinite"/>
 <rect x="-6.4" y="-6.4" width="12.8" height="12.8" rx="3" fill="#78ffba" fill-opacity="${i?.13:.48}" stroke="#95ffcb" stroke-width="${2.1-i*.2}"/></g>`
}
save('calendar',225,grid+animation+'</g>')

}

 
// Only update the dates column in the featured project table.
const readme=readFileSync('README.md','utf8')
const dateBD=iso=>new Intl.DateTimeFormat('en-GB',{
 timeZone:'Asia/Dhaka',day:'2-digit',month:'short',year:'numeric'
}).format(new Date(iso))
const curated=readme.replace(/## Featured projects\n[\s\S]*?(?=\n## )/,section=>{
 const lines=section.split('\n')
 const header=lines.indexOf('| # | Logo | Project | Features | Live |')
 if(header>=0){
  lines[header]='| # | Logo | Project | Features | Start date | Last update | Live |'
  lines[header+1]='| :-: | :-: | :--- | :--- | :--- | :--- | :-: |'
 }else if(!lines.includes('| # | Logo | Project | Features | Start date | Last update | Live |'))return section
 return lines.map(line=>{
  if(!/^\| \d+ \|/.test(line))return line
  const cells=line.split(' | ')
  if(Number(cells[0].slice(2))>11)return line
  if(cells.length!==(header>=0?5:7))return line
  const name=cells[2].match(/github\.com\/mek-khondakar\/([\w.-]+) "Code"/)?.[1]
  const repo=r.nodes.find(n=>n.name.toLowerCase()===name?.toLowerCase())
  if(!repo?.defaultBranchRef?.target?.committedDate)return line
  return [...cells.slice(0,4),dateBD(repo.createdAt),dateBD(repo.defaultBranchRef.target.committedDate),cells.at(-1)].join(' | ')
 }).join('\n')
})
const updated=await syncProjects(curated,all,dateBD)
if(updated!==readme)writeFileSync('README.md',updated)

function renderProjectRows(markdown, read, write) {
 const escape=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;')
 const wrap=(s,n)=>s.split(' ').reduce((a,w)=>{
  if(a.at(-1).length+w.length+1>n)a.push(w)
  else a[a.length-1]=(a.at(-1)+' '+w).trim()
  return a
 },[''])
 for(const line of markdown.split('\n').filter(l=>/^\| \d+ \|/.test(l)&&l.includes(' "Code"'))){
  const [num,,project,features,start,end]=line.split(' | ')
  const i=Number(num.slice(2))-1
  if(i>=11)continue
  const color=['#006e69','#924510','#185aa0','#156840','#654499'][i%5]
  const name=project.split('**')[1].replace(' — ',' ')
  const lines=wrap(name,18), desc=wrap(features.split('<br>')[0],34)
  const stack=read(features.match(/src="(profile\/stack-[a-z]+.svg)"/)[1],'utf8')
  const label=(x,y,t,f,size=15,b=400)=>`<text x="${x}" y="${y}" fill="${f}" font-weight="${b}" font-size="${size}">${escape(t)}</text>`
  const icon=stack.replace('<svg ','<svg x="199" y="52" ')
  const date=(x,d)=>label(x,37,d.slice(0,6),'#203951',16,700)+label(x,58,d.slice(7),'#42627a',15)
  write('profile/project-table/row-'+(i+1)+'.svg',`<svg xmlns="http://www.w3.org/2000/svg" font-family="Arial,sans-serif" width="780" height="84" viewBox="0 0 780 84"><rect width="780" height="84" fill="${i%2?'#edf5fd':'#f8fcff'}"/><path d="M0 0v84M180 0v84M550 0v84M665 0v84" stroke="#c9dded"/>
  ${lines.map((t,j)=>label(14,47-(lines.length-1)*10+21*j,t,color,16,700)).join('')}
  ${desc.map((t,j)=>label(199,23+j*20,t,'#324d63',16)).join('')}
  ${icon}${date(578,start)}${date(693,end)}</svg>`)
 }
}
renderProjectRows(updated,readFileSync,writeFileSync)
