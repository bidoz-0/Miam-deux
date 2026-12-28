// Données et état sauvegardé : catalogue, objet `s` (localStorage) et ses migrations.
const data=[]
let catalogLoading=location.protocol.startsWith('http')
let lastSaved=localStorage.miamEssai
let saved=null
try{saved=JSON.parse(lastSaved||localStorage.miamPop||'null')}catch{
  // Sauvegarde illisible : la mettre de côté et repartir, plutôt qu’un écran blanc.
  try{localStorage.miamEssaiAbime=lastSaved||localStorage.miamPop}catch{}
}
let s=saved||{u:0,v:[[],[]],lists:[['Lidl',[]],['E.Leclerc',[]],['Maison',[]]],l:0,plan:{},extra:[],catalogVer:2}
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
s.pantryQty??={}
s.shopMenus??=[]
if(s.cat&&s.cat!=='all'&&!s.filters.envie)s.filters.envie=[s.cat]
s.cat='all'
s.theme??=s.dark==null?'auto':s.dark?'dark':'light'
s.friendCode??=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v%32]).join('')
s.profileName??=s.u===1?'L':'G'
if(!s.cooked){s.cooked={};for(const id of Object.values(s.eaten||{}))s.cooked[id]=(s.cooked[id]||0)+1}

// Les sauvegardes historiques stockent des indices. Recalculer leurs références
// en une fois lors d’une mise à jour du catalogue ou d’une suppression.
function replaceDishes(next){
  const positions=new Map(next.map((dish,i)=>[dish,i]))
  const byId=new Map(),byName=new Map(),ownByName=new Map()
  next.forEach((dish,i)=>{
    const info=dish[8]
    if(info?.own){ownByName.set(key(dish[0]),i);return}
    if(info?.recipeId!=null)byId.set(info.recipeId,i)
    byName.set(key(dish[0]),i)
  })
  const indexes=data.map(dish=>{
    // Les recettes personnelles gardent leur objet, même en cas d’homonymie.
    if(positions.has(dish))return positions.get(dish)
    const info=dish[8]
    // Un plat du catalogue modifié par l’utilisateur est remplacé par sa version.
    const own=ownByName.get(key(dish[0]))
    if(info?.own)return own
    return (info?.recipeId!=null?byId.get(info.recipeId):byName.get(key(dish[0])))??own
  })

  s.v=s.v.map(votes=>{
    const seen=new Set()
    return votes.filter(([i])=>indexes[i]!=null&&!seen.has(indexes[i])&&seen.add(indexes[i]))
      .map(([i,...vote])=>[indexes[i],...vote])
  })
  // La semaine affichée partage ses objets avec s.weeks.
  const slots=new Set([s.plan,s.eaten])
  for(const week of Object.values(s.weeks)){
    slots.add(week.plan)
    slots.add(week.eaten)
  }
  for(const meals of slots){
    for(const [slot,i] of Object.entries(meals||{})){
      if(indexes[i]==null)delete meals[slot]
      else meals[slot]=indexes[i]
    }
  }
  const cooked={}
  for(const [i,count] of Object.entries(s.cooked)){
    if(indexes[i]!=null)cooked[indexes[i]]=(cooked[indexes[i]]||0)+count
  }
  s.cooked=cooked
  data.splice(0,data.length,...next)
}
// Votes, menus et synchro retrouvent un plat par son nom : il doit être unique.
// Les copies identiques sont fusionnées, les recettes différentes sont renommées.
function uniqueOwn(dishes){
  const byName=new Map(),out=[]
  for(const dish of dishes){
    const same=byName.get(key(dish[0]))
    if(same&&JSON.stringify(same)===JSON.stringify(dish))continue
    if(same){
      const name=dish[0]
      let n=2
      while(byName.has(key(name+' ('+n+')')))n++
      dish[0]=name+' ('+n+')'
    }
    byName.set(key(dish[0]),dish);out.push(dish)
  }
  return out
}
