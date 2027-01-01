import {readFileSync,writeFileSync} from 'node:fs'

function plan(state,repos){
 const seen=new Set([...state.original,...state.excluded,...state.added])
 const sorted=[...repos].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.name.localeCompare(b.name))
 const byId=new Map(sorted.map(r=>[String(r.databaseId),r]))
 for(const id of byId.keys())if(!seen.has(id))state.added.push(id)
 return state.added.map(id=>byId.get(id)).filter(Boolean)
}

function home(value){
 try{
  const u=new URL(value)
  if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password)return u.href.replaceAll('(','%28').replaceAll(')','%29')
 }catch{}
 return ''
}

async function assets(repo){
 const name=repo.name,base='https://api.github.com/repos/mek-khondakar/'+name
 const options=()=>({signal:AbortSignal.timeout(8000),headers:{Authorization:'Bearer '+process.env.TOKEN}})
 let url=home(repo.homepageUrl),image=''
 if(!repo.defaultBranchRef)return {url,image}
 try{
  if(!url){
   const meta=await fetch(base,options())
   if(meta.ok&&(await meta.json()).has_pages){
    const pages='https://mek-khondakar.github.io/'+(name.toLowerCase()==='mek-khondakar.github.io'?'':name+'/')
    const res=await fetch(pages,{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(7000)})
    if(res.ok)url=pages
   }
  }
  const res=await fetch(base+'/git/trees/HEAD?recursive=1',options())
  if(res.ok){
   const files=(await res.json()).tree.filter(f=>f.type==='blob'&&f.size<150000&&/^(?:(?:public|assets|images|icons|img|static|src)\/){0,3}(?:logo|favicon|icon|apple-touch-icon|128)(?:[-_]\d+(?:x\d+)?)?\.(png|jpe?g)$/i.test(f.path))
   const logo=files.sort((a,b)=>Number(!/logo/i.test(a.path))-Number(!/logo/i.test(b.path)))[0]
   if(logo){
    const blob=await fetch(base+'/git/blobs/'+logo.sha,options())
    if(blob.ok){
     const data=(await blob.json()).content.replace(/\s/g,'')
     if(/^(iVBORw0KGgo|\/9j\/)[a-zA-Z0-9+/]+=*$/.test(data))image='data:image/'+(data.startsWith('i')?'png':'jpeg')+';base64,'+data
    }
   }
  }
 }catch{ console.warn('Using available public metadata for '+name) }
 return {url,image}
}

function draw(repo,n,meta,dateBD,write){
 const dir='profile/project-table/',code='https://github.com/mek-khondakar/'+repo.name
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const safe=s=>esc(s).replace(/[\\|`*_[\]~]/g,c=>'&#'+c.charCodeAt(0)+';')
 const clean=s=>String(s||'').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim()
 const short=(s,k)=>[...s].length>k?[...s].slice(0,k-1).join('')+'…':s
 const split=(s,k)=>{
  const a=[...s]
  if(a.length<=k)return [s]
  let cut=a.slice(0,k+1).lastIndexOf(' ')
  if(cut<k/2)cut=k
  return [a.slice(0,cut).join(''),short(a.slice(cut).join('').trim(),k)]
 }
 const orbit=String(repo.databaseId)==="1519283416"
 const nexus=String(repo.databaseId)==="1519822660"
 const title=nexus?"AI Nexus":orbit?"MEK Orbit":repo.name.replace(/[-_]+/g,' ').trim()||repo.name
 const desc=nexus?"Search, compare and save AI tools by category":orbit?"Animated wallpapers, widgets & Windows desktop controls":clean(repo.description)||(repo.isFork?'Public fork':'Public repository')
 const langs=orbit?["JavaScript","CSS","C#"]:repo.languages.edges.map(e=>clean(e.node.name)).slice(0,3)
 const start=dateBD(repo.createdAt),end=repo.defaultBranchRef?.target?.committedDate?dateBD(repo.defaultBranchRef.target.committedDate):'—'
 const bg=n%2?'#f8fcff':'#edf5fd',color=['#006e69','#924510','#185aa0','#156840','#654499'][(n-1)%5]
 const svg=(w,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="84" viewBox="0 0 ${w} 84" font-family="Arial,sans-serif"><rect width="${w}" height="84" fill="${bg}"/>${body}</svg>`
 const txt=(x,y,s,f='#324d63',size=16,b=400,max=0)=>`<text x="${x}" y="${y}" font-size="${size}" font-weight="${b}" fill="${f}" ${max&&[...s].length*size*.62>max?`textLength="${max}" lengthAdjust="spacingAndGlyphs"`:''}>${esc(s)}</text>`
 const date=(x,s)=>s==='—'?txt(x,48,s):txt(x,37,s.slice(0,6),'#203951',16,700)+txt(x,58,s.slice(7),'#42627a',15)
 const logo=dir+'logo-'+n+'.svg',row=dir+'row-'+n+'.svg'
 const initials=(title.split(' ').length>1?title.split(' ').map(w=>w[0]).join(''):title).slice(0,2).toUpperCase()
 write(logo,svg(120,`<rect x="3" y="30" width="4" height="24" rx="2" fill="${color}"/>`+txt(14,48,String(n),color,16,700,34)+(meta.image?`<image x="55" y="20" width="44" height="44" href="${meta.image}"/>`:`<rect x="54" y="20" width="46" height="44" rx="12" fill="${color}"/><g text-anchor="middle">${txt(77,48,initials,'white',17,700)}</g>`)))
 const lines=split(title,18)
 let badges='',x=199
 for(const lang of langs){
  const s=short(lang,11),w=18+8*s.length
  badges+=`<rect x="${x}" y="52" width="${w}" height="23" rx="7" fill="#dcecfb"/>`+txt(x+8,68,s,'#153e61',13,700,w-14)
  x+=w+6
 }
 if(['HTML','CSS','JavaScript'].every(l=>langs.includes(l))){
  badges=readFileSync('profile/stack-web.svg','utf8').replace('<svg ','<svg x="199" y="52" ')
 }
 write(row,svg(780,'<path d="M0 0v84M180 0v84M550 0v84M665 0v84" stroke="#c9dded"/>'+
 lines.map((s,i)=>txt(14,47-(lines.length-1)*10+21*i,s,color,16,700,155)).join('')+
 split(desc,34).map((s,i)=>txt(199,23+20*i,s,'#324d63',16,400,336)).join('')+badges+date(578,start)+date(693,end)))
 const img=(path,w,label)=>`<img src="${path}" width="${w}%" alt="${esc(label)}">`
 const url=home(meta.url)
 const link=(u,s)=>`<a href="${esc(u)}">${s}</a>`
 const live=url?link(url,img(dir+'live-'+((n-1)%2)+'.svg',10,'Live '+title)):img(dir+'none-'+((n-1)%2)+'.svg',10,'No demo link')
 return {visual:link(code,img(logo,12,'Logo '+n))+link(code,img(row,78,title+' · '+short(desc,100)+' · '+start+' – '+end))+live,
 text:`| ${n} | <img src="${logo}" width="60" alt="Logo"> | [**${safe(title)}**](${code} "Code") | ${safe(short(desc,150))}${langs.length?'<br>'+safe(langs.join(', ')):''} | ${start} | ${end} | ${url?'[Live]('+esc(url)+')':'—'} |`}
}

function merge(markdown,rows){
 const section=markdown.split('## Featured projects\n')[1]?.split('\n## GitHub activity')[0]
 if(!section)throw Error('Featured section missing')
 const first=section.indexOf('profile/project-table/row-11.svg')
 const end=section.indexOf('</a>',section.indexOf('</a>',first)+4)+4
 const close=section.indexOf('</p>',end)
 if(first<0||end<4||close<end||!section.includes('| 11 |'))throw Error('Check the curated project layout')
 const visual=section.slice(0,end)+rows.map(r=>'<br>'+r.visual).join('')+section.slice(close)
 const result=visual.split('\n').filter(l=>!(/^\| \d+ \|/.test(l)&&Number(l.split(' ')[1])>11)).flatMap(l=>l.startsWith('| 11 |')?[l,...rows.map(r=>r.text)]:[l]).join('\n')
 return markdown.replace(section,()=>result)
}

async function syncProjects(markdown,all,dateBD){
 const file='profile/project-order.json'
 const state=JSON.parse(readFileSync(file,'utf8'))
 const list=plan(state,all)
 const rows=[], portfolio=[]
 for(const repo of list){
  if(!/^[a-zA-Z0-9._-]+$/.test(repo.name))throw Error('Unsupported repository name')
  const isOrbit=String(repo.databaseId)==='1519283416'
  const meta=isOrbit ? {
   url:'https://mek-khondakar.github.io/mek-orbit/',
   image:'data:image/png;base64,'+readFileSync('profile/orbit.png').toString('base64')
  } : await assets(repo)
  portfolio.push(portfolioEntry(repo,meta))
  rows.push(draw(repo,12+rows.length,meta,dateBD,writeFileSync))
 }
 const result=merge(markdown,rows)
 writeFileSync('profile/portfolio-projects.json',JSON.stringify(portfolio,null,2)+'\n')
 writeFileSync(file,JSON.stringify(state,null,2)+'\n')
 console.log('Public repositories:',all.length,'Automatic projects:',rows.length)
 return result
}
export {syncProjects,plan,draw,merge,home}

export function portfolioEntry(repo,meta){
 return {
  id:String(repo.databaseId),
  name:repo.name,
  description:(repo.description||'').trim() || (String(repo.databaseId)==='1519822660'?'Search, compare and save AI tools by category':''),
  languages:repo.languages.edges.slice(0,3).map(edge=>edge.node.name),
  live:home(meta.url),
  fork:repo.isFork
 }
}
