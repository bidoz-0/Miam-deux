// Thème clair/sombre et palettes de couleurs.
const systemTheme=window.matchMedia('(prefers-color-scheme: dark)')
const palettes=[
['Miam à deux · Originale','19563E FCFAF4 CC302B 272925'],
['Fissure de vie','E35336 F5F5DC F4A460 A0522D',3,1,2,0,3],
['Enfant de la pluie','E10600 9B0000 FFD166 F9F2C6 111827',1,3,2,0,4],
['Offshore','0B2545 4B88A2 BFD7EA F5E6CC FFFFFF',0,4,2,1,0,3],
['Nouveau produit','000000 D1D0D0 988686 5C4E4E',3,1,1,2,0],
['Pacifique','B2AC88 898989 F2F0EF 4B6E48',3,2,0,1,3],
['Orbite','F4ECFF D2C6FF A7B5FF 7E8DFF 4852B8',4,0,2,3,4,1],
['Orbite · Nuit','2A124F 3B1C7A 4D2DB7 2F6BFF A7D1FF',2,4,4,3,0,1],
['Tsuki','0F0D10 2B2428 5A2F3F B06A7F F2D7DF',2,4,4,3,0,1]
]
function paletteSettings(){
return '<details class="palettes"><summary><span>Palette</span><small>'+esc(palettes[s.palette||0][0])+'</small></summary>'+palettes.map(([name,colors],i)=>'<label class="choice palette"><span>'+name+'<span class="swatches" aria-hidden="true">'+colors.split(' ').map(c=>'<i style="background:#'+c+'"></i>').join('')+'</span></span><input type="radio" name="palette" value="'+i+'" '+((s.palette||0)===i?'checked':'')+' onchange="s.palette=+this.value;applyTheme();this.closest(\'details\').querySelector(\'summary small\').textContent=palettes[s.palette]?.[0]||\'\';persist()"></label>').join('')+'</details>'
}
function applyTheme(){
const root=document.documentElement
root.classList.toggle('dark',s.theme==='auto'?systemTheme.matches:s.theme==='dark')
const p=palettes[s.palette]
root.classList.toggle('tinted',!!p&&!!s.palette)
if(!p||!s.palette)return
const c=p[1].split(' ')
;['--brand','--paper','--light','--pop','--night','--tone'].forEach((v,k)=>root.style.setProperty(v,'#'+c[p[k+2]??p[2]]))
}
systemTheme.addEventListener?.('change',applyTheme)
