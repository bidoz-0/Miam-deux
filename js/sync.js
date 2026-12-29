// Synchronisation Supabase : catalogue, envoi et réception des données du duo, temps réel.
const SB_URL='https://pappukfoyvcpgnccvnxg.supabase.co'
const SB_KEY='sb_publishable_Y3958G22zliBt33o5VjeZg_m8gL-705'
const cloud={sb:null,user:null,profile:null,partner:null,duo:null,channel:null,applying:false,dirty:false,pushing:false,pulling:false,pullPending:false,signedInUid:null,pushTimer:null,pullTimer:null,loaded:false,snap:{profile:'',swipes:new Map(),plans:new Map(),lists:new Map(),items:new Map(),pantry:new Set()}}
function ensureIds(){
for(const entry of s.lists){
if(!entry[3])entry[3]=uid('lst')
for(const row of entry[1])if(!row[3])row[3]=uid('itm')
}
}
function spaceId(){return cloud.duo?cloud.duo.id:cloud.user?.id}
function dishKey(i){return data[i]?key(data[i][0]):''}
function dishIdxByKey(dk){return data.findIndex(d=>key(d[0])===dk)}
function scheduleCloudPush(delay=320){
  if(!cloud.user||!cloud.loaded||cloud.applying)return
  cloud.dirty=true
  clearTimeout(cloud.pushTimer)
  if(navigator.onLine)cloud.pushTimer=setTimeout(()=>pushCloudSnapshot(),delay)
}
function scheduleCloudPull(){
  if(!cloud.user)return
  cloud.pullPending=true
  if(cloud.dirty||cloud.pushing||cloud.pulling||!navigator.onLine)return
  clearTimeout(cloud.pullTimer)
  cloud.pullTimer=setTimeout(()=>pullCloudState(),300)
}
// Conserver la dernière base confirmée, afin de rejouer seulement les écarts
// de ce compte et de cet espace après un redémarrage sans réseau.
function checkpoint(pending=false){
  const base={user:cloud.user.id,space:spaceId(),pending}
  for(const [k,v] of Object.entries(cloud.snap))base[k]=typeof v==='string'?v:[...v]
  s.syncBase=base
}
async function resumeSync(manual=false){
  if(!cloud.user||recovering||catalogLoading)return
  if(!data.some(d=>d[8]?.catalog)&&catalogError){
    if(manual)initCloud()
    return
  }
  if(!navigator.onLine){if(manual)note('Hors connexion. Modifications conservées ici.');return}
  if(cloud.pushing||cloud.pulling){scheduleCloudPull();return}
  if(cloud.loaded&&(cloud.dirty||s.syncBase?.pending)){
    await pushCloudSnapshot()
    if(cloud.dirty)return
  }
  await pullCloudState(manual,!cloud.loaded)
  if(cloud.user&&!cloud.channel)subscribeCloud()
}
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible'&&cloud.user)resumeSync()
})
function withDeadline(request,ms=10000){
  let timer
  const limit=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Délai dépassé')),ms)})
  return Promise.race([request,limit]).finally(()=>clearTimeout(timer))
}
let connecting
// Copie officielle servie avec le site : aucun code chargé depuis un autre domaine.
function loadSdk(){
  return new Promise((resolve,reject)=>{
    const el=document.createElement('script')
    el.src='js/externe/supabase-2.120.1.js'
    el.onload=()=>window.supabase?resolve(window.supabase):reject(new Error('Module illisible'))
    el.onerror=()=>{el.remove();reject(new Error('Module indisponible'))}
    document.head.append(el)
  })
}
async function ensureSupabase(){
  if(cloud.sb)return cloud.sb
  if(!location.protocol.startsWith('http')||!navigator.onLine)return null
  if(!connecting){
    connecting=withDeadline(loadSdk(),6000).then(mod=>{
      const sb=mod.createClient(SB_URL,SB_KEY,{realtime:{params:{eventsPerSecond:8}}})
      cloud.sb=sb
      sb.auth.onAuthStateChange(handleSession)
      return sb
    }).catch(()=>null).finally(()=>{connecting=null})
  }
  return connecting
}
const STYLE_TO_CAT={bouffe_de_gros:'gros',bouffe_flemme:'flemme',healthy:'healthy',plus_recherche:'recherche'}
function emojiForRecipe(r){
const t=norm(r.title)
if(/burger/.test(t))return '🍔'
if(/ramen|nouille|udon/.test(t))return '🍜'
if(/poke|bowl|bol|salade/.test(t))return '🥗'
if(/quesadilla|taco|burrito/.test(t))return '🌮'
if(/dahl|curry|mafe/.test(t))return '🍛'
if(/shakshuka|oeuf|fanqie/.test(t))return '🍳'
if(/ceviche|saumon|cabillaud/.test(t))return '🐟'
if(/poutine|frite/.test(t))return '🍟'
if(/khachapuri|pain|pizza/.test(t))return '🫓'
if(/katsudon|poulet|kra pao/.test(t))return '🍗'
if(/tteokbokki|kimchi|riz/.test(t))return '🍚'
return r.culinary_style==='healthy'?'🥗':r.culinary_style==='bouffe_de_gros'?'🔥':r.culinary_style==='plus_recherche'?'✨':'⚡'
}
// Supabase peut résoudre une requête avec { data: null, error }.
// Une erreur de lecture ne doit jamais être interprétée comme une liste vide.
async function cloudData(query){
  const {data,error}=await withDeadline(query,15000)
  if(error)throw error
  return data
}
async function cloudRows(query){
  const rows=await cloudData(query)
  if(!Array.isArray(rows))throw new Error('Données de synchronisation incomplètes')
  return rows
}
// Même limite que scripts/catalogue.mjs. Les bornes de range sont inclusives.
// Chaque requête doit avoir un ordre stable, y compris entre deux recettes.
async function catalogRows(query){
  const size=1000,all=[]
  for(let offset=0; ;offset+=size){
    const rows=await cloudRows(query.range(offset,offset+size-1))
    all.push(...rows)
    if(rows.length<size)return all
  }
}
let catalogError=false
async function loadCatalogFromSupabase(){
try{
// La copie publiée avec le site suit le dépôt et reste en cache : la base n’est lue qu’en secours.
if(location.protocol.startsWith('http')){
  try{
    const tables=await withDeadline(fetch('recettes.json').then(r=>r.json()),6000)
    if(tables[0]?.length){applyCatalog(tables);catalogError=false;return}
  }catch{}
}
const sb=await ensureSupabase()
if(!sb)throw new Error('Connexion indisponible')
const tables=await withDeadline(Promise.all([
sb.from('recipes').select('*').order('id',{ascending:true}),
sb.from('v_recipe_student_cost').select('*').order('recipe_id'),
sb.from('recipe_ingredients').select('recipe_id,display_qty,display_unit,preparation_note,sort_order,ingredients(name_fr)').order('recipe_id').order('sort_order').order('id'),
sb.from('recipe_steps').select('recipe_id,step_number,instruction_text,timer_minutes').order('recipe_id').order('step_number'),
sb.from('recipe_equipment').select('recipe_id,student_alternative,equipment(name_fr)').order('recipe_id').order('equipment_id'),
sb.from('recipe_images').select('recipe_id,image_url_full,image_url_thumb,attribution_text').order('recipe_id')
].map(catalogRows)))
if(!tables[0].length)throw new Error('Catalogue vide')
applyCatalog(tables)
catalogError=false
}catch{
  catalogError=true
}finally{
  catalogLoading=false
  cloud.applying=true
  try{render()}finally{cloud.applying=false}
}
}
function applyCatalog([rows,costs,ingredientsRows,stepsRows,equipmentRows,images]){
const costBy=new Map(costs.map(c=>[c.recipe_id,c]))
const imgBy=new Map(images.map(im=>[im.recipe_id,im]))
const ingBy=new Map(),stepBy=new Map(),eqBy=new Map()
for(const x of ingredientsRows){if(!ingBy.has(x.recipe_id))ingBy.set(x.recipe_id,[]);ingBy.get(x.recipe_id).push(x)}
for(const x of stepsRows){if(!stepBy.has(x.recipe_id))stepBy.set(x.recipe_id,[]);stepBy.get(x.recipe_id).push(x)}
for(const x of equipmentRows){if(!eqBy.has(x.recipe_id))eqBy.set(x.recipe_id,[]);eqBy.get(x.recipe_id).push(x)}
const nextCatalog=[]
for(const r of rows){
const ings=ingBy.get(r.id)||[],steps=stepBy.get(r.id)||[],eqs=eqBy.get(r.id)||[],cost=costBy.get(r.id),im=imgBy.get(r.id)
const parts=ings.map(x=>{const nm=x.ingredients?.name_fr||'';return [x.preparation_note?nm+' ('+x.preparation_note+')':nm,x.display_qty??'',x.display_unit||'']}).filter(a=>a[0])
const names=ings.map(x=>x.ingredients?.name_fr||'').filter(Boolean)
const stepsText=steps.map(st=>st.step_number+'. '+st.instruction_text).join('\n')
const stepList=steps.map(st=>({n:st.step_number,text:st.instruction_text,timer:st.timer_minutes||0}))
const tools=[...new Set(eqs.map(e=>e.equipment?.name_fr).filter(Boolean))]
const plansB=[...(Array.isArray(r.equipment_plan_b)?r.equipment_plan_b:[]),...eqs.filter(e=>e.student_alternative).map(e=>(e.equipment?.name_fr||'Matériel')+' → '+e.student_alternative)]
const allergens=Array.isArray(r.allergens)?r.allergens:null
const pricePer=r.budget_per_person_eur??cost?.per_serving_mdd_eur??''
const m={
parts,people:r.servings||1,cook:r.cook_time_min||0,tools,plansB,
tip:r.chef_tip_student||'',country:r.country_origin||'',
style:STYLE_TO_CAT[r.culinary_style]||'flemme',tier:r.equipment_tier||'',
diff:r.difficulty_level||2,dietary:Array.isArray(r.dietary_flags)?r.dietary_flags:[],
allergens,allergy:allergens?allergens.join(', '):'',
price:cost?.total_mdd_eur||pricePer||'',pricePer,
credit:im?.attribution_text||'',steps:stepsText,stepList,catalog:true,recipeId:r.id
}
nextCatalog.push([r.title,r.emoji||emojiForRecipe(r),null,(r.prep_time_min||0)+(r.cook_time_min||0),names.join(','),im?.image_url_thumb||im?.image_url_full||'',stepsText,names,m])
}
const ownOnly=uniqueOwn(data.filter(d=>d?.[8]?.own))
const edited=new Set(ownOnly.map(d=>key(d[0])))
replaceDishes([...nextCatalog.filter(d=>!edited.has(key(d[0]))),...ownOnly])
}
let startup
function initCloud(){
  if(!location.protocol.startsWith('http'))return
  if(startup)return startup
  catalogLoading=true
  if(!data.length)render()
  if(!cloud.checkedSession)renderAuthGate()
  if(recoveryLink&&!recovering)authGate.innerHTML='<div role=status>Vérification du lien…</div>'
  startup=loadCatalogFromSupabase().then(async()=>{
    const sb=await ensureSupabase()
    if(!sb){
      if(recoveryLink)showExpiredRecovery()
      return
    }
    try{
      const {data:sessionData,error}=await withDeadline(sb.auth.getSession())
      if(error)throw error
      handleSession('INITIAL_SESSION',sessionData.session)
      if(recoveryLink&&!recovering)showExpiredRecovery()
      if(cloud.user&&!recovering)await resumeSync()
    }catch{if(recoveryLink&&!recovering)showExpiredRecovery();else note('Connexion indisponible. Réessaie dans un instant.')}
  }).finally(()=>{startup=null})
  return startup
}
// Garder les envois hors ligne avec le bon compte sur les appareils partagés.
function switchAccount(id,guest=!id){
  const previous=s.syncBase?.user
  if(previous===id)return false
  const saved=id&&localStorage.getItem('miamAccount:'+id)
  if(!previous&&!saved)return false
  if(previous)localStorage.setItem('miamAccount:'+previous,JSON.stringify(s))
  if(saved)localStorage.miamEssai=saved
  else localStorage.miamEssai=JSON.stringify({guest,u:0,v:[[],[]],lists:[['Courses',[]]],l:0,plan:{},catalogVer:2,recipes:data.filter(d=>d[8]?.catalog)})
  location.reload()
  return true
}
function handleSession(event,session){
  const next=session?.user
  if(event==='PASSWORD_RECOVERY'&&next){
    recovering=true
    showNewPassword()
  }
  if(recoveryLink&&!recovering)return
  cloud.checkedSession=true
  if(next&&next.id!==cloud.signedInUid){
    if(cloud.signedInUid)onCloudSignedOut()
    if(!recovering&&switchAccount(next.id))return
    cloud.user=next;cloud.signedInUid=next.id
    s.guest=false
    renderAuthGate()
    // Ne jamais attendre une requête Supabase dans son rappel d’authentification.
    if(!catalogLoading&&!recovering&&!startup)setTimeout(()=>resumeSync(),0)
  }else if(!next&&cloud.signedInUid){
    cloud.user=null;cloud.signedInUid=null
    onCloudSignedOut();renderAuthGate()
  }else if(!next&&!s.guest&&!authGate.children.length)renderAuthGate()
}
window.addEventListener('online',()=>{
  loadPriceDb()
  if(!cloud.sb||catalogError||!cloud.checkedSession)initCloud()
  else if(cloud.user)resumeSync()
})
function onCloudSignedOut(){
clearTimeout(cloud.pushTimer);clearTimeout(cloud.pullTimer)
cloud.pullPending=false
cloud.retry=0
if(cloud.channel&&cloud.sb){cloud.sb.removeChannel(cloud.channel);cloud.channel=null}
cloud.profile=null;cloud.partner=null;cloud.duo=null;cloud.loaded=false;cloud.dirty=false;cloud.pushing=false
cloud.snap={profile:'',swipes:new Map(),plans:new Map(),lists:new Map(),items:new Map(),pantry:new Set()}
render()
}
function subscribeCloud(){
if(!cloud.sb||!cloud.user)return
if(cloud.channel){cloud.sb.removeChannel(cloud.channel);cloud.channel=null}
const me=cloud.user.id
const ch=cloud.sb.channel('miam-live-'+me)
for(const tbl of ['duos','profiles','swipes','meal_plans','shopping_lists','shopping_items','pantry_items','user_recipes']){
ch.on('postgres_changes',{event:'*',schema:'public',table:tbl},(payload)=>{
const row=payload.eventType==='DELETE'?(payload.old||{}):(payload.new||payload.old||{})
if(tbl==='profiles'&&row.id===me)return
if(tbl==='swipes'&&row.user_id===me)return
if(tbl==='meal_plans'&&payload.eventType!=='DELETE'&&row.updated_by===me)return
scheduleCloudPull()
})
}
cloud.channel=ch
ch.subscribe(status=>{if(status==='SUBSCRIBED'&&cloud.channel===ch)scheduleCloudPull()})
}
function profileSignature(){
return JSON.stringify([s.profileName||'Moi',s.avatar||null,s.favorite||'',s.allergies||'',Array.isArray(s.gear)?s.gear:[],s.theme||'auto',s.palette||0])
}
async function pullCloudState(manual=false,initial=false){
if(!cloud.sb||!cloud.user||recovering)return
initial=initial||!cloud.loaded
if(cloud.pulling||cloud.dirty||cloud.pushing){
  cloud.pullPending=true
  if(manual)note('Enregistrement en cours, réessaie dans un instant')
  return
}
const sb=cloud.sb,me=cloud.user.id
const prevMatches=new Set(matches())
let beforePull=lastSaved
cloud.pulling=true
cloud.pullPending=false
clearTimeout(cloud.pullTimer)
try{
let prof=await cloudData(sb.from('profiles').select('*').eq('id',me).maybeSingle())
if(!prof){
if(cloud.user?.id!==me)return
const code=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v%32]).join('')
prof=await cloudData(sb.from('profiles').upsert({id:me,display_name:s.profileName||'Moi',friend_code:code}).select().single())
}
const duo=await cloudData(sb.from('duos').select('*').or('user_a.eq.'+me+',user_b.eq.'+me).maybeSingle())
let partner=null
if(duo){
const pid=duo.user_a===me?duo.user_b:duo.user_a
partner=await cloudData(sb.from('profiles').select('*').eq('id',pid).maybeSingle())
}

const sp=duo?.id??me
if(cloud.user?.id!==me)return
const base=s.syncBase
if(initial&&base?.pending&&base.user===me){
  if(base.space!==sp){
    // Duo quitté : la copie personnelle est faite plus bas.
    if(duo){
      note('Duo modifié. Modifications locales conservées sur cet appareil.')
      return
    }
  }else{
  cloud.duo=duo
  cloud.partner=partner
  cloud.snap={profile:base.profile,pantry:new Set(base.pantry)}
  for(const k of ['swipes','plans','lists','items','recipes'])cloud.snap[k]=new Map(base[k])
  cloud.loaded=true
  const changedProfile=profileSignature()!==base.profile
  await pushCloudSnapshot()
  if(cloud.dirty||cloud.user?.id!==me)return
  if(changedProfile)prof=await cloudData(sb.from('profiles').select('*').eq('id',me).maybeSingle())
  beforePull=lastSaved
  }
}
const [recipes,remoteSwipes,plans,rLists,items,pantryRows]=await Promise.all([
sb.from('user_recipes').select('*').eq('space_id',sp),
sb.from('swipes').select('*').order('updated_at',{ascending:true}),
sb.from('meal_plans').select('*').eq('space_id',sp),
sb.from('shopping_lists').select('*').eq('space_id',sp).order('sort_order',{ascending:true}),
sb.from('shopping_items').select('*').eq('space_id',sp),
sb.from('pantry_items').select('*').eq('space_id',sp).order('updated_at',{ascending:false})
].map(cloudRows))

if(cloud.user?.id!==me)return
// Un envoi local peut avoir débuté et fini pendant les lectures réseau.
const leftDuo=base&&base.user===me&&base.space!==sp&&!duo&&base.space!==me
const keepCopy=leftDuo&&![recipes,plans,rLists,pantryRows].some(rows=>rows.length)
if(leftDuo&&!keepCopy&&base.pending){note('Duo modifié. Modifications locales conservées sur cet appareil.');return}
if(cloud.dirty||cloud.pushing||((!initial||base)&&lastSaved!==beforePull)||!keepCopy&&s.syncBase?.pending&&s.syncBase.user===me){
  cloud.pullPending=true
  if(manual)note('Données modifiées, relance la synchronisation')
  return
}

cloud.applying=true
cloud.profile=prof
cloud.duo=duo
cloud.partner=partner
if(prof){
s.friendCode=prof.friend_code||s.friendCode
if(initial||manual){
if(prof.display_name)s.profileName=prof.display_name
if(prof.avatar_url!=null)s.avatar=prof.avatar_url
if(prof.favorite_dish!=null)s.favorite=prof.favorite_dish
if(prof.allergies!=null)s.allergies=prof.allergies
if(Array.isArray(prof.gear))s.gear=prof.gear
if(prof.theme)s.theme=prof.theme
if(typeof prof.palette==='number')s.palette=prof.palette
}
}

// Le duo n’existe plus : ses données deviennent inaccessibles sur le serveur.
// Copier celles de ce téléphone dans l’espace personnel, sous de nouveaux identifiants.
if(keepCopy){
s.v[1]=[]
for(const entry of s.lists){
const old=entry[3]
entry[3]=uid('lst')
for(const m of s.shopMenus)if(m[0]===old)m[0]=entry[3]
for(const row of entry[1])row[3]=uid('itm')
}
cloud.snap={profile:cloud.snap.profile,swipes:cloud.snap.swipes,plans:new Map(),lists:new Map(),items:new Map(),pantry:new Set(),recipes:new Map()}
checkpoint(true)
cloud.loaded=true
render()
cloud.applying=false
await pushCloudSnapshot(true)
if(manual&&!cloud.dirty)note('Synchronisé','check')
return
}

const hasRemoteData=remoteSwipes.length||rLists.length||plans.length||pantryRows.length||recipes.length
// Une recette supprimée sur l’autre appareil ne doit pas revenir à l’envoi suivant.
const previous=new Map(base?.recipes)
const incoming=new Set(recipes.map(r=>r.payload?.[0]).filter(Boolean).map(key))
const kept=data.filter(d=>!d[8]?.own||!previous.has(key(d[0]))||incoming.has(key(d[0])))
if(kept.length!==data.length)replaceDishes(kept)
const trial=initial&&!base&&hasRemoteData?trialData():null
const snapRecipes=new Map()
s.shopMenus=[]
for(const r of recipes){
if(r.id===sp+'_'+MENUS_ROW){
s.shopMenus=cleanMenus(r.payload?.[1])
snapRecipes.set(MENUS_ROW,JSON.stringify(r.payload))
continue
}
const p=cleanDish(r.payload);if(!p)continue
if((s.deleted||[]).includes(key(p[0])))continue
if(p[8]?.own)snapRecipes.set(key(p[0]),JSON.stringify(r.payload))
const idx=dishIdxByKey(key(p[0]))
if(idx>=0)data[idx]=p;else data.push(p)
}

const mySwipes=remoteSwipes.filter(r=>r.user_id===me)
const partnerSwipes=cloud.partner?remoteSwipes.filter(r=>r.user_id===cloud.partner.id):[]

if(initial&&!hasRemoteData&&!base){
ensureIds()
checkpoint(true)
persist()
cloud.loaded=true
cloud.applying=false
await pushCloudSnapshot(true)
if(cloud.dirty)return
render()
if(manual)note('Synchronisé','check')
return
}

s.u=0
const snapSw=new Map(cloud.snap.swipes)
if(initial||manual){
s.v[0]=[]
snapSw.clear()
for(const r of mySwipes){
const idx=dishIdxByKey(r.dish_key);if(idx<0)continue
s.v[0].push(r.super_like?[idx,!!r.liked,true]:[idx,!!r.liked])
snapSw.set(r.dish_key,(r.liked?'1':'0')+(r.super_like?'1':'0'))
}
}
s.v[1]=[]
for(const r of partnerSwipes){
const idx=dishIdxByKey(r.dish_key);if(idx<0)continue
s.v[1].push(r.super_like?[idx,!!r.liked,true]:[idx,!!r.liked])
}

const nextWeeks={},snapPlans=new Map()
for(const r of plans){
const idx=dishIdxByKey(r.dish_key);if(idx<0)continue
const w=nextWeeks[r.week_start]??={plan:{},eaten:{}}
w.plan[r.slot]=idx
if(r.eaten)w.eaten[r.slot]=idx
snapPlans.set(r.week_start+'|'+r.slot,r.dish_key+'|'+(r.eaten?1:0))
}
s.weeks=Object.keys(nextWeeks).length?nextWeeks:{[stampDate(anchor)]:{plan:{},eaten:{}}}
loadWeek()

const itemsByList=new Map(),snapItems=new Map(),snapLists=new Map()
for(const it of items){
if(!itemsByList.has(it.list_id))itemsByList.set(it.list_id,[])
itemsByList.get(it.list_id).push([it.name,!!it.checked,!!it.starred,it.id])
snapItems.set(it.id,it.list_id+'|'+it.name+'|'+(it.checked?1:0)+'|'+(it.starred?1:0))
}
if(!rLists.length&&base&&base.space!==sp){
  s.lists=[['Courses',[]]];s.l=0;s.memo=''
}
if(rLists.length){
const prevActiveId=s.lists[s.l]?.[3]
s.lists=rLists.map((l,idx)=>{
snapLists.set(l.id,l.name+'|'+(l.memo||'')+'|'+idx)
return [l.name,itemsByList.get(l.id)||[],l.memo||'',l.id]
})
s.memo=s.lists[0][2]||''
const keepIdx=prevActiveId?s.lists.findIndex(l=>l[3]===prevActiveId):-1
s.l=keepIdx>=0?keepIdx:Math.min(s.l,s.lists.length-1)
}

const snapPan=new Set()
s.pantry=pantryRows.map(p=>{snapPan.add(p.item_key);return p.name})
// Les quantités restent locales, mais ne doivent pas survivre au retrait d’un aliment partagé.
if(base?.user===me&&base.space===sp)for(const id of base.pantry||[])if(!snapPan.has(id))delete s.pantryQty[id]
cloud.snap={profile:profileSignature(),swipes:snapSw,plans:snapPlans,lists:snapLists,items:snapItems,pantry:snapPan,recipes:snapRecipes}
const merged=trial&&mergeTrial(trial)
checkpoint(merged)
cloud.loaded=true
const editingField=document.activeElement?.matches?.('input,textarea,select')
if(initial||manual||(page!==5&&!editingField)){render()}
else{
persist()
renderProfiles()
}
cloud.applying=false
if(merged)scheduleCloudPush()
if(!initial&&cloud.partner){
for(const idx of matches())if(!prevMatches.has(idx)){celebrate(idx);break}
}
if(manual)note('Synchronisé','check')
}catch(e){
cloud.applying=false
if((manual||initial)&&cloud.user?.id===me)note('Synchro impossible pour le moment')
}finally{
  cloud.pulling=false
  if(cloud.pullPending)scheduleCloudPull()
}
}
// Essai sans compte : proposer d’ajouter au compte ce qui n’y est pas encore.
function trialData(){
  const plans=[]
  for(const [week,w] of Object.entries(s.weeks||{}))for(const [slot,i] of Object.entries(w.plan||{}))
    plans.push([week,slot,dishKey(i),w.eaten?.[slot]===i])
  return {votes:(s.v[s.u]||[]).map(([i,...vote])=>[dishKey(i),vote]),plans,pantry:[...s.pantry||[]],
    lists:s.lists.map(([name,rows,memo],i)=>[name,rows.map(r=>r.slice(0,3)),(i===0?s.memo:memo)||'']),
    menus:s.shopMenus.map(([id,...m])=>[s.lists.find(l=>l[3]===id)?.[0],...m]).filter(m=>m[0])}
}
function mergeTrial(trial){
  const jobs=[],voted=new Set(s.v[0].map(a=>a[0])),stock=new Set(s.pantry.map(key))
  for(const [dk,vote] of trial.votes){
    const i=dishIdxByKey(dk)
    if(i>=0&&!voted.has(i))jobs.push(()=>s.v[0].push([i,...vote]))
  }
  for(const [week,slot,dk,eaten] of trial.plans){
    const i=dishIdxByKey(dk)
    if(i>=0&&s.weeks[week]?.plan[slot]==null)jobs.push(()=>{
      const w=s.weeks[week]??={plan:{},eaten:{}}
      w.plan[slot]=i
      if(eaten)w.eaten[slot]=i
    })
  }
  for(const name of trial.pantry)if(!stock.has(key(name)))jobs.push(()=>s.pantry.push(name))
  for(const [name,rows,memo] of trial.lists){
    const target=()=>s.lists.find(l=>key(l[0])===key(name))
    const known=new Set((target()?.[1]||[]).map(r=>key(r[0]))),add=rows.filter(r=>!known.has(key(r[0])))
    const at=s.lists.indexOf(target()),there=at===0?s.memo:s.lists[at]?.[2],text=memo&&!there?memo:''
    if(add.length||text)jobs.push(()=>{
      if(!target())s.lists.push([name,[],''])
      const list=target()
      list[1].push(...add)
      if(text){list[2]=text;if(list===s.lists[0])s.memo=text}
    })
  }
  if(!jobs.length||!confirm('Ajouter à ton compte les votes, menus et listes déjà présents sur ce téléphone ?\nSi tu refuses, seules les données du compte seront gardées.'))return false
  jobs.forEach(job=>job())
  ensureIds()
  for(const [name,...m] of trial.menus){
    const list=s.lists.find(l=>key(l[0])===key(name))
    if(list&&!s.shopMenus.some(x=>x[0]===list[3]&&x[1]===m[0]&&x[2]===m[1]))s.shopMenus.push([list[3],...m])
  }
  loadWeek()
  return true
}
// Construire toutes les lignes avant le premier await. Une saisie pendant
// l’envoi sera comparée à cet instantané lors du passage suivant.
function cloudChanges(me,sp,force){
  const before=cloud.snap, next={profile:profileSignature()},writes=[]
  const updated_at=new Date().toISOString()
  if(force||next.profile!==before.profile){
    const [display_name,avatar_url,favorite_dish,allergies,gear,theme,palette]=JSON.parse(next.profile)
    writes.push(sb=>sb.from('profiles').update({display_name,avatar_url,favorite_dish,allergies,gear,theme,palette,updated_at}).eq('id',me))
  }
  function diff(k,table,rows,remove){
    const current=next[k]=new Map(),up=[]
    for(const [id,sig,row] of rows){
      // Une même clé deux fois dans un envoi le ferait refuser en entier par la base.
      if(current.has(id))continue
      current.set(id,sig)
      if(force||before[k]?.get(id)!==sig)up.push({...row,updated_at})
    }
    if(up.length)writes.push(sb=>sb.from(table).upsert(up))
    const gone=[...(before[k]?.keys()||[])].filter(id=>!current.has(id))
    for(let i=0;i<gone.length;i+=40)remove(gone.slice(i,i+40))
  }
  const swipes=[]
  for(const [idx,liked,sup] of s.v[0]){
    const dk=dishKey(idx)
    if(dk)swipes.push([dk,(liked?'1':'0')+(sup?'1':'0'),{user_id:me,dish_key:dk,liked:!!liked,super_like:!!sup}])
  }
  diff('swipes','swipes',swipes,ids=>writes.push(sb=>sb.from('swipes').delete().eq('user_id',me).in('dish_key',ids)))
  const plans=[]
  for(const [week_start,w] of Object.entries(s.weeks)){
    for(const [slot,idx] of Object.entries(w.plan||{})){
      const dk=dishKey(idx),eaten=w.eaten?.[slot]===idx
      if(dk)plans.push([week_start+'|'+slot,dk+'|'+Number(eaten),
        {space_id:sp,week_start,slot:+slot,dish_key:dk,eaten,updated_by:me}])
    }
  }
  diff('plans','meal_plans',plans,ids=>{
    for(const id of ids){
      const [week,slot]=id.split('|')
      writes.push(sb=>sb.from('meal_plans').delete().eq('space_id',sp).eq('week_start',week).eq('slot',+slot))
    }
  })
  const lists=[],items=[],removeLists=[]
  s.lists.forEach(([name,rows,text,id],i)=>{
    const memo=(i===0?s.memo:text)||''
    lists.push([id,name+'|'+memo+'|'+i,{id,space_id:sp,name,memo,sort_order:i}])
    for(const [item,checked,starred,iid] of rows){
      items.push([iid,id+'|'+item+'|'+Number(!!checked)+'|'+Number(!!starred),
        {id:iid,list_id:id,space_id:sp,name:item,checked:!!checked,starred:!!starred}])
    }
  })
  const remove=(table,ids)=>sb=>sb.from(table).delete().eq('space_id',sp).in('id',ids)
  diff('lists','shopping_lists',lists,ids=>removeLists.push(remove('shopping_lists',ids)))
  diff('items','shopping_items',items,ids=>writes.push(remove('shopping_items',ids)))
  writes.push(...removeLists)
  const pantry=[],seen=next.pantry=new Set()
  for(const name of s.pantry||[]){
    const id=key(name)
    if(!id||seen.has(id))continue
    seen.add(id)
    if(force||!before.pantry.has(id))pantry.push({space_id:sp,item_key:id,name,updated_at})
  }
  if(pantry.length)writes.push(sb=>sb.from('pantry_items').upsert(pantry))
  // Supprimer seulement les aliments de cet espace connus lors du dernier envoi.
  const removedPantry=[...before.pantry].filter(id=>!seen.has(id))
  for(let i=0;i<removedPantry.length;i+=40){
    const ids=removedPantry.slice(i,i+40)
    writes.push(sb=>sb.from('pantry_items').delete().eq('space_id',sp).in('item_key',ids))
  }
  const own=data.filter(d=>d[8]?.own).map(d=>{
    const id=key(d[0])
    return [id,JSON.stringify(d),{id:sp+'_'+id,owner_id:me,space_id:sp,title:d[0],payload:d}]
  })
  // Les menus des courses voyagent dans une ligne à part. Son nom vide la fait ignorer comme recette.
  if(s.shopMenus.length){
    const payload=['',s.shopMenus]
    own.push([MENUS_ROW,JSON.stringify(payload),{id:sp+'_'+MENUS_ROW,owner_id:me,space_id:sp,title:'Menus des courses',payload}])
  }
  diff('recipes','user_recipes',own,ids=>writes.push(remove('user_recipes',ids.map(id=>sp+'_'+id))))
  return {next,writes}
}
// Les menus des courses tiennent dans une seule ligne : y ajouter les changements d’ici
// sans effacer ceux envoyés entre-temps par l’autre téléphone.
async function mergeShopMenus(me,sp){
  const sent=cloud.snap.recipes?.get(MENUS_ROW)
  const mine=()=>s.shopMenus.length?JSON.stringify(['',s.shopMenus]):undefined
  if(mine()===sent)return
  const row=await cloudData(cloud.sb.from('user_recipes').select('*').eq('id',sp+'_'+MENUS_ROW).maybeSingle())
  if(cloud.user?.id!==me||spaceId()!==sp)return
  const remote=row?JSON.stringify(row.payload):undefined
  if(remote===sent||remote===mine())return
  const id=m=>JSON.stringify(m.slice(0,3)),read=text=>new Map(cleanMenus(text&&JSON.parse(text)[1]).map(m=>[id(m),m]))
  const base=read(sent),here=new Map(s.shopMenus.map(m=>[id(m),m])),merged=read(remote)
  for(const k of new Set([...base.keys(),...here.keys()])){
    const b=base.get(k),h=here.get(k),r=merged.get(k),[list,week,dish]=h||b
    const count=n=>(r?.[n]||0)+(h?.[n]||0)-(b?.[n]||0),own=[...new Set([...(r?.[5]||[]),...(h?.[5]||[])])]
    if(count(3)>0&&count(4)>0)merged.set(k,[list,week,dish,count(3),count(4),...(own.length?[own]:[])])
    else merged.delete(k)
  }
  s.shopMenus=[...merged.values()]
  // Nouvelle base confirmée : un envoi raté puis rejoué ne doit pas recompter ces menus.
  cloud.snap.recipes??=new Map()
  if(remote)cloud.snap.recipes.set(MENUS_ROW,remote);else cloud.snap.recipes.delete(MENUS_ROW)
  checkpoint(true)
  cloud.applying=true
  try{persist()}finally{cloud.applying=false}
}
async function pushCloudSnapshot(force=false){
  if(!cloud.sb||!cloud.user||cloud.applying||cloud.pushing||!cloud.loaded)return
  const me=cloud.user.id,sp=spaceId()
  clearTimeout(cloud.pushTimer)
  cloud.pushing=true
  cloud.dirty=false
  try{
    await mergeShopMenus(me,sp)
    if(cloud.user?.id!==me||spaceId()!==sp)return
    ensureIds()
    const {next,writes}=cloudChanges(me,sp,force)
    for(const write of writes){
      if(cloud.user?.id!==me||spaceId()!==sp)return
      await cloudData(write(cloud.sb))
    }
    if(cloud.user?.id!==me||spaceId()!==sp)return
    if(cloud.retry)cloud.pullPending=true
    cloud.snap=next
    cloud.retry=0
    checkpoint(cloud.dirty)
    cloud.applying=true
    try{persist()}finally{cloud.applying=false}
    if(cloud.dirty)scheduleCloudPush()
  }catch{
    if(cloud.user?.id!==me)return
    if(!cloud.retry)note('Envoi en attente. Modifications conservées ici.')
    cloud.pullPending=true
    cloud.retry=Math.min(60000,(cloud.retry||1500)*2)
    scheduleCloudPush(cloud.retry)
  }finally{
    cloud.pushing=false
    if(cloud.pullPending)scheduleCloudPull()
  }
}
