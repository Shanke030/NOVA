const KEY="nova-starter-v1";
let data={stories:[],characters:[]}, activeStory=null;
const $=id=>document.getElementById(id);
function load(){try{data=JSON.parse(localStorage.getItem(KEY))||data}catch(e){};data.stories||=[];data.characters||=[]}
function save(){localStorage.setItem(KEY,JSON.stringify(data));render()}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function render(){
 $("storyCount").textContent=data.stories.length;
 $("storyList").innerHTML=data.stories.map(s=>`<article class="item"><h3>${esc(s.title)}</h3><p>${esc(s.genre)} · ${new Date(s.updated).toLocaleDateString("fr-FR")}</p><p>${esc(s.premise||"Aucun résumé.")}</p><div class="item-actions"><button class="small" onclick="openStory('${s.id}')">Ouvrir</button><button class="small" onclick="deleteStory('${s.id}')">Supprimer</button></div></article>`).join("");
 $("emptyStories").classList.toggle("hidden",data.stories.length>0);
 $("characterList").innerHTML=data.characters.map(c=>`<article class="item"><h3>${esc(c.name)}</h3><p>${esc(c.age||"Âge non précisé")}</p><p>${esc(c.personality||"Personnalité à définir")}</p><div class="item-actions"><button class="small" onclick="deleteCharacter('${c.id}')">Supprimer</button></div></article>`).join("");
 $("emptyCharacters").classList.toggle("hidden",data.characters.length>0);
 $("memoryStories").textContent=data.stories.length;$("memoryCharacters").textContent=data.characters.length;
}
function switchTab(name){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));["stories","characters","memory"].forEach(n=>$(n).classList.toggle("hidden",n!==name))}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.tab)));
$("newStory").onclick=()=>$("storyDialog").showModal();
$("storyForm").onsubmit=e=>{e.preventDefault();data.stories.unshift({id:crypto.randomUUID(),title:$("storyTitle").value.trim(),genre:$("storyGenre").value,premise:$("storyPremise").value.trim(),messages:[],created:Date.now(),updated:Date.now()});$("storyForm").reset();$("storyDialog").close();save();};
$("addCharacter").onclick=()=>$("characterDialog").showModal();
$("characterForm").onsubmit=e=>{e.preventDefault();data.characters.unshift({id:crypto.randomUUID(),name:$("characterName").value.trim(),age:$("characterAge").value,appearance:$("characterAppearance").value,personality:$("characterPersonality").value,backstory:$("characterBackstory").value});$("characterForm").reset();$("characterDialog").close();save()};
window.deleteStory=id=>{if(confirm("Supprimer cette histoire ?")){data.stories=data.stories.filter(x=>x.id!==id);save()}};
window.deleteCharacter=id=>{if(confirm("Supprimer ce personnage ?")){data.characters=data.characters.filter(x=>x.id!==id);save()}};
window.openStory=id=>{activeStory=data.stories.find(x=>x.id===id);if(!activeStory)return;$("chatTitle").textContent=activeStory.title;$("chatLog").innerHTML="";if(activeStory.messages.length===0)addBubble("system","Ton aventure commence ici. Le moteur IA local sera connecté dans une prochaine version.");activeStory.messages.forEach(m=>addBubble(m.role,m.text));$("chatDialog").showModal()};
function addBubble(role,text){const div=document.createElement("div");div.className="bubble "+(role==="user"?"user":"system");div.textContent=text;$("chatLog").appendChild(div);$("chatLog").scrollTop=$("chatLog").scrollHeight}
$("closeChat").onclick=()=>$("chatDialog").close();
$("messageForm").onsubmit=e=>{e.preventDefault();const text=$("messageInput").value.trim();if(!text||!activeStory)return;activeStory.messages.push({role:"user",text,at:Date.now()});activeStory.updated=Date.now();addBubble("user",text);$("messageInput").value="";save()};
$("exportData").onclick=()=>{const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="nova-sauvegarde.json";a.click();URL.revokeObjectURL(a.href)};
$("importData").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!Array.isArray(d.stories)||!Array.isArray(d.characters))throw Error();data=d;save();alert("Sauvegarde importée.")}catch(err){alert("Fichier de sauvegarde invalide.")}e.target.value=""};
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
load();render();
