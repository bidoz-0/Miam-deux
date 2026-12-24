import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {localCatalog} from '../scripts/catalogue-local.mjs'

// Deux navigateurs isolés. Le serveur de test ne sert que les ressources de l’appli.
export async function mobile(browser) {
  const catalog=localCatalog(), errors=[]
  let fallback=false, recovery=false
  const server=createServer((req,res)=>{
    const path=req.url.split('?')[0].replace(/^\/Miam-deux\//,'')||'index.html'
    const mime={js:'text/javascript',css:'text/css',html:'text/html',json:'application/json',png:'image/png'}
    res.setHeader('content-type',(mime[path.split('.').pop()]||'application/octet-stream')+'; charset=utf-8')
    // Les requêtes d’un service worker peuvent échapper aux interceptions de page.
    // Rendre le module indisponible sur le serveur lui-même, sans contacter Supabase.
    if(path.startsWith('js/externe/supabase-')){
      if(!recovery)return res.writeHead(503).end()
      return res.end(`window.supabase={createClient(){
        const session={user:{id:'b'}}
        return {auth:{
          onAuthStateChange:fn=>queueMicrotask(()=>fn('PASSWORD_RECOVERY',session)),
          getSession:async()=>({data:{session}}),
          updateUser:async()=>{window.updated=true;return {}}
        }}
      }}`)
    }
    if(path==='recettes.json'&&fallback)return res.end(JSON.stringify(catalog))
    if(/^(index\.html|manifest\.webmanifest|sw\.js|prix\.json|(css|js|assets\/icons)\/[\w.-]+)$/.test(path)){
      try{return res.end(readFileSync(path==='prix.json'?'catalogue/prix.json':path))}catch{}
    }
    res.writeHead(404).end()
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const url='http://127.0.0.1:'+server.address().port+'/Miam-deux/'
  const pages=[]
  async function phone(){
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'fr-FR'})
    page.setDefaultTimeout(9000)
    pages.push(page)
    page.on('pageerror',e=>errors.push(e.message))
    await page.context().route('https://**',route=>route.abort())
    return page
  }
  try{
    const a=await phone()
    await a.goto(url)
    await a.waitForFunction(()=>!catalogLoading&&!document.getElementById('splash'))
    await a.locator('.gateSkip').click()
    assert.deepEqual(await a.evaluate(()=>[s.guest,catalogError,data.length]),[true,true,0])
    assert.match(await a.locator('#view').innerText(),/Réessayer/)
    fallback=true
    await a.getByText('Réessayer').click()
    await a.waitForFunction(()=>data.length&&priceDb&&!catalogLoading)
    assert.equal(await a.evaluate(()=>data.length),catalog[0].length)
    await a.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
    await a.waitForFunction(()=>navigator.serviceWorker.controller!==null)
    await a.evaluate(()=>{go(3);addItem('Lait')})
    await a.context().setOffline(true)
    await a.reload()
    await a.waitForFunction(()=>!catalogLoading&&!!priceDb)
    assert.deepEqual(await a.evaluate(()=>[list()[0][0],data.length]),['Lait',catalog[0].length])
    await a.context().setOffline(false)
    console.log('OK : réessai, catalogue de secours, réouverture hors ligne et prix en cache')

    const prices=await a.evaluate(()=>{
      const sample=['Vinaigre de riz','Cube de bouillon de volaille','Pâte brisée','Pâte miso','Lait de coco','Huile d’olive','Sardines à l’huile']
      const lines=data.flatMap(d=>d[8].parts)
      const valid=lines.map(([name,q,u])=>estimateShopPrice(formatQtyUnit(q,u)+' · '+name)).filter(Boolean)
      return [sample.map(t=>matchPriceItem(t)?.id||null),estimateShopPrice('1,5 L · Lait').packs,
        estimateShopPrice('1 500 g · Spaghetti').packs,estimateShopPrice('1 rouleau · Pâte brisée').packs,
        estimateShopPrice('2 kg · Lait'),calcIngPrice('Lait',250,'ml').eur,
        valid.every(p=>Number.isFinite(p.eur)&&p.eur>=0),valid.length,lines.length,priceRules.length]
    })
    assert.deepEqual(prices.slice(0,7),[['vinaigre','bouillon','pate_tarte','miso','lait_coco','huile_olive',null],2,3,1,null,1.15/4,true])
    assert.equal(prices[9],Object.keys(JSON.parse(readFileSync('catalogue/prix.json')).items).length)
    assert.ok(prices[7]>prices[8]*.85)
    // Une saucisse ou une merguez pèse 50 g, une Montbéliard 120 g ; le colin surgelé a son propre tarif.
    assert.deepEqual(await a.evaluate(()=>['4 pièces · Merguez','10 pièces · Saucisses de Strasbourg ou Francfort','4 pièces · Saucisses fumées (Montbéliard)','250 g · Filet de colin d’Alaska surgelé','250 g · Filet de cabillaud']
      .map(t=>{const p=estimateShopPrice(t);return [p.item.id,p.packs]})),
      [['saucisse',1],['saucisse',2],['saucisse_fumee',2],['colin_surgele',1],['poisson_blanc',1]])
    console.log('OK : prix magasin calculables pour '+prices[7]+'/'+prices[8]+' lignes, '+prices[9]+' références')
    const b=await phone()
    await b.goto(url)
    await b.waitForFunction(()=>!catalogLoading&&!document.getElementById('splash'))
    await b.locator('.forgot').click()
    if(process.env.MIAM_CAPTURE)await b.screenshot({animations:'disabled',path:process.env.MIAM_CAPTURE+'/recuperation.png'})
    await b.evaluate(()=>{
      cloud.sb={auth:{
        resetPasswordForEmail:async(email,options)=>{window.request=[email,options.redirectTo];return {}}
      }}
    })
    await b.locator('#modal input').fill('test@example.org')
    await b.getByText('Envoyer le lien').click()
    await b.getByText(/Si ce compte existe/).waitFor()
    assert.deepEqual(await b.evaluate(()=>window.request),['test@example.org',url])
    await b.keyboard.press('Escape')
    await b.goto(url+'?expired=1#error_code=otp_expired')
    await b.getByText('Lien indisponible').waitFor()
    recovery=true
    await b.goto(url+'?reset=1#type=recovery')
    await b.getByRole('heading',{name:'Nouveau mot de passe'}).waitFor()
    await b.waitForFunction(()=>!startup)
    recovery=false
    await b.locator('[name=password]').fill('essai-123')
    await b.locator('[name=confirm]').fill('autre-123')
    await b.getByText('Enregistrer',{exact:true}).click()
    assert.equal(await b.evaluate(()=>!!window.updated),false)
    await b.locator('[name=confirm]').fill('essai-123')
    await b.evaluate(()=>{catalogLoading=true})
    await b.getByText('Enregistrer',{exact:true}).click()
    assert.equal(await b.evaluate(()=>window.updated&&!recovering),true)
    console.log('OK : demande de lien, retour Supabase et confirmation du mot de passe simulés')
    await duo(a,b)
    assert.deepEqual(errors,[])
  }finally{
    await Promise.all(pages.map(p=>p.close()))
    server.close()
  }
}

async function duo(a,b){
  const tables={profiles:[{id:'a'},{id:'b'}],duos:[{id:'ab',user_a:'a',user_b:'b'}],
    shopping_lists:[{space_id:'ab',name:'Courses',id:'l'}],shopping_items:[],meal_plans:[],swipes:[],
    pantry_items:[],user_recipes:[]}
  const keys={shopping_items:['id'],meal_plans:['week_start','slot'],swipes:['user_id','dish_key'],pantry_items:['item_key']}
  let fail=false
  for(const [p,id] of [[a,'a'],[b,'b']]){
    await p.exposeFunction('query',async({table,rows,filter,del,single})=>{
      const selected=row=>filter.every(([k,values])=>values.includes(row[k]))
      if(!rows&&!del){
        const found=tables[table].filter(selected)
        return {data:single?found[0]:found}
      }
      if(fail&&id==='a')return {error:{message:'Interruption'}}
      if(del)tables[table]=tables[table].filter(r=>!selected(r))
      for(const row of rows||[]){
        const old=tables[table].find(r=>keys[table].every(k=>r[k]===row[k]))
        if(old)Object.assign(old,row)
        else tables[table].push(row)
      }
      const other=id==='a'?b:a
      if(!await other.evaluate(()=>navigator.onLine))return {}
      await other.evaluate(({table,row})=>window.events?.[table]?.({eventType:'UPDATE',new:row}),{table,row:rows?.[0]||{}})
      return {}
    })
    await connect(p,id)
  }
  await a.evaluate(()=>vote(0,true))
  await b.evaluate(()=>vote(0,true))
  for(const p of [a,b])await p.waitForFunction(()=>matches().includes(0))
  await a.evaluate(()=>{setMeal(1,0);queueItem('Pommes');render()})
  await b.waitForFunction(()=>s.plan[1]===0&&list()[0]?.[0]==='Pommes')
  await b.evaluate(()=>bought(0))
  await a.waitForFunction(()=>list()[0][1])
  fail=true
  await a.evaluate(()=>{queueItem('Riz');render()})
  await a.waitForFunction(()=>cloud.retry>0)
  assert.equal(await a.evaluate(()=>s.syncBase.pending),true)
  await a.context().setOffline(true)
  await a.reload()
  await a.waitForFunction(()=>!catalogLoading)
  await a.evaluate(()=>{queueItem('Kiwi');render()})
  await b.evaluate(()=>{queueItem('Oranges');render()})
  await b.waitForFunction(()=>!cloud.dirty&&!cloud.pushing)
  fail=false
  await a.context().setOffline(false)
  await a.waitForFunction(()=>!startup)
  await connect(a,'a')
  for(const p of [a,b]){
    await p.waitForFunction(()=>list().length===4&&!s.syncBase.pending)
    assert.deepEqual(await p.evaluate(()=>list().map(r=>r[0]).sort()),['Kiwi','Oranges','Pommes','Riz'])
  }
  await Promise.all([a.waitForEvent('domcontentloaded'),a.evaluate(()=>switchAccount('autre'))])
  await a.waitForFunction(()=>!s.syncBase&&list().length===0)
  assert.equal(await a.evaluate(()=>JSON.parse(localStorage.getItem('miamAccount:a')).lists[0][1].length),4)
  console.log('OK : duo, match simultané, menu, panier, échec d’envoi et reprise après redémarrage')
}

async function connect(p,id){
  await p.evaluate(async id=>{
    localStorage.setItem('sb-test-auth-token','simulé')
    window.events={}
    cloud.sb={
      channel:()=>({on:(_,opts,f)=>{events[opts.table]=f},subscribe:()=>{}}),
      from(table){
        const op={table,filter:[]}
        const q={select:()=>q,order:()=>q,or:()=>q,
          eq:(k,v)=>q.in(k,[v]),in:(k,v)=>{op.filter.push([k,v]);return q},
          maybeSingle:()=>{op.single=true;return q},
          upsert:rows=>{op.rows=rows;return q},delete:()=>{op.del=true;return q},
          then:(resolve,reject)=>window.query(op).then(resolve,reject)}
        return q
      }
    }
    catalogLoading=false
    cloud.user={id};cloud.signedInUid=id
    await resumeSync()
  },id)
  await p.waitForFunction(()=>cloud.loaded)
}
