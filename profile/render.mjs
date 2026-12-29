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
let grid=label(24,40,25,'Contribution calendar'),path='',month=''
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
 for(const d of i%2?[...days].reverse():days)path+=(path?'L':'M')+(x+6)+' '+(98+d.weekday*16)
})
save('calendar',225,grid+`<style>@media(prefers-reduced-motion:reduce){g{display:none}}</style><g>`+Array.from({length:9},(_,i)=>`<circle r="${6-i*.4}" fill="${i?'#ba99ff':'white'}" opacity="${1-i*.09}"><animateMotion path="${path}" dur="36s" begin="${i*.097}s" repeatCount="indefinite"/></circle>`).join('')+'</g>')
