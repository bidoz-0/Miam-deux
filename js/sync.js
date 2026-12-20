// Synchronisation Supabase : catalogue, envoi et réception des données du duo, temps réel.
const SB_URL='https://pappukfoyvcpgnccvnxg.supabase.co'
const SB_KEY='sb_publishable_Y3958G22zliBt33o5VjeZg_m8gL-705'
const cloud={sb:null,user:null,profile:null,partner:null,duo:null,channel:null,applying:false,dirty:false,pushing:false,ignorePullUntil:0,signedInUid:null,pushTimer:null,pullTimer:null,loaded:false,snap:{profile:'',swipes:new Map(),plans:new Map(),lists:new Map(),items:new Map(),pantry:new Set()}}
function ensureIds(){
for(const entry of s.lists){
if(!entry[3])entry[3]=uid('lst')
for(const row of entry[1])if(!row[3])row[3]=uid('itm')
}
}
function spaceId(){return cloud.duo?cloud.duo.id:cloud.user?.id}
function dishKey(i){return data[i]?key(data[i][0]):''}
function dishIdxByKey(dk){return data.findIndex(d=>key(d[0])===dk)}
function scheduleCloudPush(){
if(!cloud.user||!cloud.loaded||cloud.applying)return
cloud.dirty=true
clearTimeout(cloud.pushTimer)
cloud.pushTimer=setTimeout(()=>pushCloudSnapshot(),320)
}
function scheduleCloudPull(defer=false){
if(!cloud.user)return
const wait=Math.max(0,cloud.ignorePullUntil-Date.now())
if(!defer&&(cloud.dirty||cloud.pushing||wait>0))return
clearTimeout(cloud.pullTimer)
cloud.pullTimer=setTimeout(()=>pullCloudState(false,false),Math.max(260,wait+120))
}
async function ensureSupabase(){
if(cloud.sb)return cloud.sb
if(!location.protocol.startsWith('http'))return null
try{
const mod=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm')
cloud.sb=mod.createClient(SB_URL,SB_KEY,{realtime:{params:{eventsPerSecond:8}}})
return cloud.sb
}catch{return null}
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
  const {data,error}=await query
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
async function loadCatalogFromSupabase(){
const sb=await ensureSupabase()
if(!sb){catalogLoading=false;render();return}
try{
const [rows,costs,ingredientsRows,stepsRows,equipmentRows,images]=await Promise.all([
sb.from('recipes').select('*').order('id',{ascending:true}),
sb.from('v_recipe_student_cost').select('*').order('recipe_id'),
sb.from('recipe_ingredients').select('recipe_id,group_name,display_qty,display_unit,preparation_note,sort_order,ingredients(name_fr)').order('recipe_id').order('sort_order').order('id'),
sb.from('recipe_steps').select('recipe_id,section_title,step_number,instruction_text,timer_minutes').order('recipe_id').order('step_number'),
sb.from('recipe_equipment').select('recipe_id,student_alternative,equipment(name_fr)').order('recipe_id').order('equipment_id'),
sb.from('recipe_images').select('recipe_id,image_url_full,image_url_thumb,attribution_text').order('recipe_id')
].map(catalogRows))
if(!rows.length){catalogLoading=false;render();return}
const costBy=new Map(costs.map(c=>[c.recipe_id,c]))
const imgBy=new Map(images.map(im=>[im.recipe_id,im]))
const ingBy=new Map(),stepBy=new Map(),eqBy=new Map()
for(const x of ingredientsRows){if(!ingBy.has(x.recipe_id))ingBy.set(x.recipe_id,[]);ingBy.get(x.recipe_id).push(x)}
for(const x of stepsRows){if(!stepBy.has(x.recipe_id))stepBy.set(x.recipe_id,[]);stepBy.get(x.recipe_id).push(x)}
for(const x of equipmentRows){if(!eqBy.has(x.recipe_id))eqBy.set(x.recipe_id,[]);eqBy.get(x.recipe_id).push(x)}
cloud.applying=true
const nextCatalog=[]
for(const r of rows){
const ings=(ingBy.get(r.id)||[]).filter(x=>x.ingredients?.name_fr),steps=stepBy.get(r.id)||[],eqs=eqBy.get(r.id)||[],cost=costBy.get(r.id),im=imgBy.get(r.id)
const groups=ings.map(x=>x.group_name||'Principal')
const sides=[...new Set(groups.filter(g=>g.startsWith('Avec ')))]
const parts=ings.map(x=>[x.ingredients.name_fr+(x.preparation_note?' ('+x.preparation_note+')':''),x.display_qty??'',x.display_unit||''])
const names=ings.map(x=>x.ingredients.name_fr)
const stepsText=steps.map(st=>st.step_number+'. '+st.instruction_text).join('\n')
const stepList=steps.map(st=>({n:st.step_number,text:st.instruction_text,timer:st.timer_minutes||0,section:st.section_title||''}))
const tools=[...new Set(eqs.map(e=>e.equipment?.name_fr).filter(Boolean))]
const plansB=[...(Array.isArray(r.equipment_plan_b)?r.equipment_plan_b:[]),...eqs.filter(e=>e.student_alternative).map(e=>(e.equipment?.name_fr||'Matériel')+' → '+e.student_alternative)]
const allergens=Array.isArray(r.allergens)?r.allergens:null
const pricePer=r.budget_per_person_eur??cost?.per_serving_mdd_eur??''
const m={
parts,groups,sides,shopNames:names,subtitle:r.subtitle||'',people:r.servings||1,cook:r.cook_time_min||0,tools,plansB,
tip:r.chef_tip_student||'',country:r.country_origin||'',
style:STYLE_TO_CAT[r.culinary_style]||'flemme',tier:r.equipment_tier||'',
diff:r.difficulty_level||2,dietary:Array.isArray(r.dietary_flags)?r.dietary_flags:[],
allergens,allergy:allergens?allergens.join(', '):'',
price:cost?.total_mdd_eur||pricePer||'',pricePer,
credit:im?.attribution_text||'',steps:stepsText,stepList,catalog:true,recipeId:r.id
}
nextCatalog.push([r.title,r.emoji||emojiForRecipe(r),null,(r.prep_time_min||0)+(r.cook_time_min||0),names.join(','),im?.image_url_thumb||im?.image_url_full||'',stepsText,names,m])
}
const ownOnly=data.filter(d=>d?.[8]?.own)
replaceDishes([...nextCatalog,...ownOnly])
catalogLoading=false
render()
cloud.applying=false
}catch{catalogLoading=false;cloud.applying=false;render()}
}
async function initCloud(){
renderAuthGate()
const sb=await ensureSupabase()
if(!sb){cloud.checkedSession=true;return}
await loadCatalogFromSupabase()
sb.auth.onAuthStateChange((_ev,session)=>{
const nextUser=session?.user||null
if(nextUser&&nextUser.id!==cloud.signedInUid){
cloud.user=nextUser;cloud.signedInUid=nextUser.id
s.guest=false;renderAuthGate();onCloudSignedIn()
}else if(!nextUser&&cloud.signedInUid){
cloud.user=null;cloud.signedInUid=null
onCloudSignedOut();renderAuthGate()
}
})
const {data:res}=await sb.auth.getSession()
cloud.checkedSession=true
if(res?.session?.user){
if(res.session.user.id!==cloud.signedInUid){
cloud.user=res.session.user;cloud.signedInUid=res.session.user.id
s.guest=false;renderAuthGate();await onCloudSignedIn()
}
}else{renderAuthGate()}
}
async function onCloudSignedIn(){
cloud.loaded=false;cloud.dirty=false;cloud.pushing=false
await pullCloudState(false,true)
subscribeCloud()
}
function onCloudSignedOut(){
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
scheduleCloudPull(tbl!=='profiles'&&tbl!=='swipes')
})
}
ch.subscribe()
cloud.channel=ch
}
function profileSignature(){
return JSON.stringify([s.profileName||'Moi',s.avatar||null,s.favorite||'',s.allergies||'',Array.isArray(s.gear)?s.gear:[],s.theme||'auto',s.palette||0])
}
async function pullCloudState(manual=false,initial=false){
if(!cloud.sb||!cloud.user)return
initial=initial||!cloud.loaded
if(!initial&&(cloud.dirty||cloud.pushing)){
  if(manual)note('Enregistrement en cours, réessaie dans un instant')
  return
}
const sb=cloud.sb,me=cloud.user.id
const prevMatches=new Set(matches())
const beforePull=lastSaved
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
const [recipes,remoteSwipes,plans,rLists,items,pantryRows]=await Promise.all([
sb.from('user_recipes').select('*').eq('space_id',sp),
sb.from('swipes').select('*'),
sb.from('meal_plans').select('*').eq('space_id',sp),
sb.from('shopping_lists').select('*').eq('space_id',sp).order('sort_order',{ascending:true}),
sb.from('shopping_items').select('*').eq('space_id',sp),
sb.from('pantry_items').select('*').eq('space_id',sp).order('updated_at',{ascending:false})
].map(cloudRows))

if(cloud.user?.id!==me)return
// Un envoi local peut avoir débuté et fini pendant les lectures réseau.
if(cloud.dirty||cloud.pushing||(!initial&&lastSaved!==beforePull)){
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

for(const r of recipes){
const p=r.payload;if(!Array.isArray(p)||!p[0])continue
if((s.deleted||[]).includes(key(p[0])))continue
const idx=dishIdxByKey(key(p[0]))
if(idx>=0)data[idx]=p;else data.push(p)
}

const mySwipes=remoteSwipes.filter(r=>r.user_id===me)
const partnerSwipes=cloud.partner?remoteSwipes.filter(r=>r.user_id===cloud.partner.id):[]
const hasRemoteData=mySwipes.length||rLists.length||plans.length||pantryRows.length

if(initial&&!hasRemoteData){
ensureIds()
persist()
cloud.loaded=true
cloud.applying=false
await pushCloudSnapshot(true)
render()
if(manual)note('Synchronisé ✓')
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
cloud.snap={profile:profileSignature(),swipes:snapSw,plans:snapPlans,lists:snapLists,items:snapItems,pantry:snapPan}
cloud.loaded=true
const editingField=document.activeElement?.matches?.('input,textarea,select')
if(initial||manual||(page!==5&&!editingField)){render()}
else{
persist()
renderProfiles()
}
cloud.applying=false
if(!initial&&cloud.partner){
for(const idx of matches())if(!prevMatches.has(idx)){celebrate(idx);break}
}
if(manual)note('Synchronisé ✓')
}catch(e){
cloud.applying=false
if((manual||initial)&&cloud.user?.id===me)note('Synchro impossible pour le moment')
}
}
async function pushCloudSnapshot(force=false){
if(!cloud.sb||!cloud.user||cloud.applying)return
if(cloud.pushing){cloud.dirty=true;return}
cloud.pushing=true
cloud.dirty=false
ensureIds()
const sb=cloud.sb,me=cloud.user.id,sp=spaceId()
let wrote=false
try{
const profSig=profileSignature()
if(force||profSig!==cloud.snap.profile){
const {error}=await sb.from('profiles').update({
display_name:s.profileName||'Moi',
avatar_url:s.avatar||null,
favorite_dish:s.favorite||'',
allergies:s.allergies||'',
gear:Array.isArray(s.gear)?s.gear:[],
theme:s.theme||'auto',
palette:s.palette||0,
updated_at:new Date().toISOString()
}).eq('id',me)
if(!error){cloud.snap.profile=profSig;wrote=true}
}

const curSw=new Map(),swUp=[]
for(const a of s.v[0]||[]){
const dk=dishKey(a[0]);if(!dk)continue
const sig=(a[1]?'1':'0')+(a[2]?'1':'0')
curSw.set(dk,sig)
if(force||cloud.snap.swipes.get(dk)!==sig){
swUp.push({user_id:me,dish_key:dk,liked:!!a[1],super_like:!!a[2],updated_at:new Date().toISOString()})
}
}
const swDel=[...cloud.snap.swipes.keys()].filter(dk=>!curSw.has(dk))
let swOk=true
if(swUp.length){const {error}=await sb.from('swipes').upsert(swUp);if(error)swOk=false;else wrote=true}
if(swDel.length){const {error}=await sb.from('swipes').delete().eq('user_id',me).in('dish_key',swDel);if(error)swOk=false;else wrote=true}
if(swOk)cloud.snap.swipes=curSw

const curPlans=new Map(),plUp=[],plDel=[]
for(const [wk,obj] of Object.entries(s.weeks||{})){
for(const [sl,idx] of Object.entries(obj?.plan||{})){
const dk=dishKey(idx);if(!dk)continue
const eaten=obj.eaten?.[sl]===idx
const pk=wk+'|'+sl,sig=dk+'|'+(eaten?1:0)
curPlans.set(pk,sig)
if(force||cloud.snap.plans.get(pk)!==sig){
plUp.push({space_id:sp,week_start:wk,slot:+sl,dish_key:dk,eaten,updated_by:me,updated_at:new Date().toISOString()})
}
}
}
for(const pk of cloud.snap.plans.keys())if(!curPlans.has(pk))plDel.push(pk.split('|'))
let plOk=true
if(plUp.length){const {error}=await sb.from('meal_plans').upsert(plUp);if(error)plOk=false;else wrote=true}
for(const [wk,sl] of plDel){const {error}=await sb.from('meal_plans').delete().eq('space_id',sp).eq('week_start',wk).eq('slot',+sl);if(error)plOk=false;else wrote=true}
if(plOk)cloud.snap.plans=curPlans

const curLists=new Map(),curItems=new Map(),lUp=[],iUp=[]
s.lists.forEach((entry,idx)=>{
const id=entry[3],memo=idx===0?(s.memo||''):(entry[2]||'')
const sig=entry[0]+'|'+memo+'|'+idx
curLists.set(id,sig)
if(force||cloud.snap.lists.get(id)!==sig){
lUp.push({id,space_id:sp,name:entry[0],memo,sort_order:idx,updated_at:new Date().toISOString()})
}
for(const row of entry[1]){
const iid=row[3],isig=id+'|'+row[0]+'|'+(row[1]?1:0)+'|'+(row[2]?1:0)
curItems.set(iid,isig)
if(force||cloud.snap.items.get(iid)!==isig){
iUp.push({id:iid,list_id:id,space_id:sp,name:row[0],checked:!!row[1],starred:!!row[2],updated_at:new Date().toISOString()})
}
}
})
const lDel=[...cloud.snap.lists.keys()].filter(id=>!curLists.has(id))
const iDel=[...cloud.snap.items.keys()].filter(id=>!curItems.has(id))
let listOk=true
if(lUp.length){const {error}=await sb.from('shopping_lists').upsert(lUp);if(error)listOk=false;else wrote=true}
if(iUp.length){const {error}=await sb.from('shopping_items').upsert(iUp);if(error)listOk=false;else wrote=true}
if(iDel.length){const {error}=await sb.from('shopping_items').delete().eq('space_id',sp).in('id',iDel);if(error)listOk=false;else wrote=true}
if(lDel.length){const {error}=await sb.from('shopping_lists').delete().eq('space_id',sp).in('id',lDel);if(error)listOk=false;else wrote=true}
if(listOk){cloud.snap.lists=curLists;cloud.snap.items=curItems}

const curPan=new Set(),panUp=[]
for(const name of s.pantry||[]){
const ik=key(name);if(!ik||curPan.has(ik))continue
curPan.add(ik)
if(force||!cloud.snap.pantry.has(ik))panUp.push({space_id:sp,item_key:ik,name,updated_at:new Date().toISOString()})
}
if(panUp.length){const {error}=await sb.from('pantry_items').upsert(panUp);if(!error){cloud.snap.pantry=curPan;wrote=true}}
else cloud.snap.pantry=curPan

const ownRecs=data.map((d,i)=>[d,i]).filter(([d])=>!!d[8]?.own)
if(ownRecs.length){
const {error}=await sb.from('user_recipes').upsert(ownRecs.map(([d])=>({
id:sp+'_'+key(d[0]),
owner_id:me,
space_id:sp,
title:d[0],
payload:d,
updated_at:new Date().toISOString()
})))
if(!error)wrote=true
}
}catch{}
finally{
cloud.pushing=false
if(wrote)cloud.ignorePullUntil=Date.now()+1200
if(cloud.dirty)scheduleCloudPush()
}
}
