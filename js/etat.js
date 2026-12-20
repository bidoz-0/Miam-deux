// Données et état sauvegardé : catalogue, objet `s` (localStorage) et ses migrations.
const data=[]
let catalogLoading=location.protocol.startsWith('http')
let s=JSON.parse(localStorage.miamEssai||localStorage.miamPop||'null')||{u:0,v:[[],[]],lists:[['Lidl',[]],['E.Leclerc',[]],['Maison',[]]],l:0,plan:{},extra:[],catalogVer:2}
if(s.catalogVer!==2){
s.recipes=(s.recipes||[]).filter(d=>d?.[8]?.own)
s.v=[[],[]];s.plan={};s.eaten={};s.weeks=null;s.cooked={}
s.catalogVer=2
}
data.push(...(s.extra||[]))
if(s.recipes)data.splice(0,data.length,...s.recipes)
data.forEach(d=>d[2]=null);
s.extra=[];
if(!s.unified){
let rows=[],texts=[]
for(let [name,items] of s.lists)for(let [t,b] of items)rows.push([name+' · '+t,b])
for(let [name,body,items] of s.notes||[]){
texts.push([name,body].filter(Boolean).join('\n'))
for(let [t,b] of items)rows.push([name+' · '+t,b])
}
s.lists=[['Courses',rows]];s.l=0;s.memo=texts.join('\n\n');s.unified=true;delete s.notes
}
if(!Array.isArray(s.lists)||!s.lists.length)s.lists=[['Courses',[]]]
if(typeof s.l!=='number'||s.l<0||s.l>=s.lists.length)s.l=0
s.memo??=''
s.cat??='all'
s.cats??={}
s.filters??={}
s.deleted??=[]
s.bin??=[]
s.bookSort??='recent'
if(s.cat&&s.cat!=='all'&&!s.filters.envie)s.filters.envie=[s.cat]
s.cat='all'
s.theme??=s.dark==null?'auto':s.dark?'dark':'light'
s.friendCode??=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v%32]).join('')
s.profileName??=s.u===1?'L':'G'
if(!s.cooked){s.cooked={};for(const id of Object.values(s.eaten||{}))s.cooked[id]=(s.cooked[id]||0)+1}
