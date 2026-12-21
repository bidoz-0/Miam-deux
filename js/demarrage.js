// Démarrage : chargé en dernier, lance l’appli une fois tous les fichiers chargés.
migrate();
render()
Promise.race([Promise.resolve().then(()=>initCloud()),new Promise(r=>setTimeout(r,2500))]).catch(()=>{}).then(hideSplash)
checkUpdate()
loadPriceDb()
slidingNav(bar)

// Le numéro de version suit celui des scripts publiés par GitHub Pages.
if('serviceWorker' in navigator&&location.protocol.startsWith('http')){
  const version=new URL(document.currentScript.src).search
  navigator.serviceWorker.register('sw.js'+version).catch(()=>{})
}
