import {writeFileSync} from 'node:fs'
const response=await fetch('https://api.github.com/graphql',{
 method:'POST',headers:{Authorization:'Bearer '+process.env.TOKEN,'Content-Type':'application/json'},
 body:JSON.stringify({query:`{user(login:"mek-khondakar"){
 contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date weekday contributionCount contributionLevel}}}}
 repositories(first:100,privacy:PUBLIC,ownerAffiliations:OWNER,isFork:false){totalCount nodes{stargazerCount languages(first:100){edges{size node{name}}}}}
 }}`})
})
const result=await response.json()
if(!response.ok||result.errors)throw Error(JSON.stringify(result.errors||response.status))
const {repositories:r,contributionsCollection:{contributionCalendar:c}}=result.data.user
if(r.totalCount!==r.nodes.length||c.weeks.length<52)throw Error('Incomplete data')
const sizes=new Map()
for(const repo of r.nodes)for(const {size,node} of repo.languages.edges)
 sizes.set(node.name,(sizes.get(node.name)||0)+size)
const colors=['#64efda','#82baff','#bf9aff','#ffbb87']
const total=[...sizes.values()].reduce((a,b)=>a+b,0)
const langs=[...sizes].sort((a,b)=>b[1]-a[1]).slice(0,3)
const rest=total-langs.reduce((n,l)=>n+l[1],0)
if(rest)langs.push(['Other',rest])
const label=(x,y,s,t,f='white')=>`<text x="${x}" y="${y}" font-size="${s}" fill="${f}">${t}</text>`
function save(name,h,body){
 writeFileSync('profile/'+name+'.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 ${h}" font-family="Arial,sans-serif"><rect width="900" height="${h}" rx="24" fill="#101e36"/>${body}</svg>`)
}
const weeks=c.weeks.map(w=>w.contributionDays.reduce((n,d)=>n+d.contributionCount,0))
let stats='',x=32
;[[r.totalCount,'Public originals'],[r.nodes.reduce((s,n)=>s+n.stargazerCount,0),'Stars received'],[c.totalContributions,'Contributions · year']].forEach(([n,t],i)=>{
 stats+=label(32+i*282,62,46,n,colors[i])+label(32+i*282,99,25,t)
})
stats+=label(32,161,26,'Weekly contributions')+label(535,161,22,'Updated '+new Date().toISOString().slice(0,10)+' UTC','#adc5e4')
weeks.forEach((n,i)=>{
 const h=n?Math.max(3,90*n/Math.max(...weeks)):1
 stats+=`<rect x="${32+i*15.5}" y="${270-h}" width="11" height="${h}" rx="3" fill="#67dccf"/>`
})
stats+=label(32,325,26,'Languages by code size · public, non-fork repositories')
langs.forEach(([name,size],i)=>{
 const w=size/total*836
 stats+=`<rect x="${x}" y="352" width="${w}" height="16" fill="${colors[i]}"/>`+label(32+i*211,410,23,name.replaceAll('&','&amp;').replaceAll('<','&lt;'),colors[i])+label(32+i*211,444,25,(100*size/total).toFixed(1)+'%')
 x+=w
})
save('activity',475,stats)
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
