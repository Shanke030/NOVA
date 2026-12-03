const KEY = "nova-starter-v1";
let data = { stories: [], characters: [], memories: [] };
let activeStory = null;
const $ = id => document.getElementById(id);
const makeId = () => (crypto.randomUUID ? crypto.randomUUID() : `nova-${Date.now()}-${Math.random().toString(16).slice(2)}`);

function normalizeData(value) {
  const clean = value && typeof value === "object" ? value : {};
  clean.stories = Array.isArray(clean.stories) ? clean.stories : [];
  clean.characters = Array.isArray(clean.characters) ? clean.characters : [];
  clean.memories = Array.isArray(clean.memories) ? clean.memories : [];
  clean.stories.forEach(story => {
    if (!Array.isArray(story.messages)) story.messages = [];
    if (!story.id) story.id = makeId();
  });
  clean.characters.forEach(character => { if (!character.id) character.id = makeId(); });
  clean.memories.forEach(memory => { if (!memory.id) memory.id = makeId(); });
  return clean;
}

function load() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) data = normalizeData(JSON.parse(saved));
    else data = normalizeData(data);
  } catch (error) {
    console.error("Lecture de la sauvegarde NOVA impossible", error);
    data = normalizeData(data);
    alert("NOVA n'a pas pu lire sa sauvegarde locale. N'efface pas les données du navigateur ; essaie d'abord d'exporter une sauvegarde si tes histoires sont encore visibles.");
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    render();
  } catch (error) {
    console.error("Sauvegarde NOVA impossible", error);
    alert("La sauvegarde a échoué. L'espace de stockage du navigateur est peut-être plein. Exporte tes données dès que possible.");
  }
}

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}

function storyName(id) {
  if (!id) return "Mémoire générale";
  return data.stories.find(story => story.id === id)?.title || "Histoire supprimée";
}

function render() {
  $("storyCount").textContent = data.stories.length;
  $("storyList").innerHTML = data.stories.map(story => `
    <article class="item">
      <h3>${esc(story.title)}</h3>
      <p>${esc(story.genre)} · ${new Date(story.updated || story.created || Date.now()).toLocaleDateString("fr-FR")}</p>
      <p>${esc(story.premise || "Aucun résumé.")}</p>
      <p>${(story.messages || []).length} message(s) · ${data.memories.filter(memory => memory.storyId === story.id).length} souvenir(s)</p>
      <div class="item-actions">
        <button class="small" onclick="openStory('${esc(story.id)}')">Ouvrir</button>
        <button class="small" onclick="deleteStory('${esc(story.id)}')">Supprimer</button>
      </div>
    </article>`).join("");
  $("emptyStories").classList.toggle("hidden", data.stories.length > 0);

  $("characterList").innerHTML = data.characters.map(character => `
    <article class="item">
      <h3>${esc(character.name)}</h3>
      <p>${esc(character.age || "Âge non précisé")}</p>
      <p>${esc(character.personality || "Personnalité à définir")}</p>
      <div class="item-actions"><button class="small" onclick="deleteCharacter('${esc(character.id)}')">Supprimer</button></div>
    </article>`).join("");
  $("emptyCharacters").classList.toggle("hidden", data.characters.length > 0);

  $("memoryStories").textContent = data.stories.length;
  $("memoryCharacters").textContent = data.characters.length;
  $("memoryNotes").textContent = data.memories.length;
  $("memoryList").innerHTML = data.memories.slice().sort((a, b) => (b.important === true) - (a.important === true) || (b.created || 0) - (a.created || 0)).map(memory => `
    <article class="item memory-item">
      <div class="memory-item-head"><span class="memory-category">${esc(memory.category || "Autre")}</span>${memory.important ? '<span class="important-tag">Essentiel</span>' : ""}</div>
      <p class="memory-story">${esc(storyName(memory.storyId))}</p>
      <p class="memory-text">${esc(memory.text)}</p>
      <div class="item-actions"><button class="small" onclick="deleteMemory('${esc(memory.id)}')">Supprimer</button></div>
    </article>`).join("");
  $("emptyMemory").classList.toggle("hidden", data.memories.length > 0);
  updateMemoryStoryOptions();
  renderStoryMemory();
}

function updateMemoryStoryOptions() {
  const select = $("memoryStory");
  const current = select.value;
  select.innerHTML = '<option value="">Mémoire générale (toutes les histoires)</option>' +
    data.stories.map(story => `<option value="${esc(story.id)}">${esc(story.title)}</option>`).join("");
  if ([...select.options].some(option => option.value === current)) select.value = current;
}

function renderStoryMemory() {
  const box = $("storyMemory");
  if (!activeStory) { box.classList.add("hidden"); box.innerHTML = ""; return; }
  const memories = data.memories.filter(memory => !memory.storyId || memory.storyId === activeStory.id);
  if (!memories.length) { box.classList.add("hidden"); box.innerHTML = ""; return; }
  box.classList.remove("hidden");
  box.innerHTML = `<strong>Souvenirs conservés pour cette aventure</strong><ul>${memories.map(memory => `<li><b>${esc(memory.category || "Autre")} :</b> ${esc(memory.text)}</li>`).join("")}</ul>`;
}

function switchTab(name) {
  document.querySelectorAll(".tab").forEach(button => button.classList.toggle("active", button.dataset.tab === name));
  ["stories", "characters", "memory"].forEach(panel => $(panel).classList.toggle("hidden", panel !== name));
}
document.querySelectorAll(".tab").forEach(button => button.addEventListener("click", () => switchTab(button.dataset.tab)));

$("newStory").onclick = () => $("storyDialog").showModal();
$("storyForm").onsubmit = event => {
  event.preventDefault();
  const now = Date.now();
  data.stories.unshift({
    id: makeId(), title: $("storyTitle").value.trim(), genre: $("storyGenre").value,
    premise: $("storyPremise").value.trim(), messages: [], created: now, updated: now
  });
  $("storyForm").reset(); $("storyDialog").close(); save();
};

$("addCharacter").onclick = () => $("characterDialog").showModal();
$("characterForm").onsubmit = event => {
  event.preventDefault();
  data.characters.unshift({
    id: makeId(), name: $("characterName").value.trim(), age: $("characterAge").value,
    appearance: $("characterAppearance").value, personality: $("characterPersonality").value,
    backstory: $("characterBackstory").value
  });
  $("characterForm").reset(); $("characterDialog").close(); save();
};

window.openMemoryDialog = () => {
  const dialog = $("memoryDialog");
  if (!dialog) { alert("Fenêtre de mémoire introuvable. Vérifie que index.html est bien à jour."); return; }
  try { updateMemoryStoryOptions(); } catch (error) { console.error(error); }
  if (activeStory && $("memoryStory")) $("memoryStory").value = activeStory.id;
  try {
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  } catch (error) {
    console.error("Impossible d'ouvrir la fenêtre mémoire", error);
    dialog.setAttribute("open", "");
  }
};
$("addMemory").addEventListener("click", window.openMemoryDialog);
$("memoryForm").onsubmit = event => {
  event.preventDefault();
  const text = $("memoryText").value.trim();
  if (!text) return;
  data.memories.unshift({
    id: makeId(), storyId: $("memoryStory").value || null,
    category: $("memoryCategory").value, text,
    important: $("memoryImportant").checked, created: Date.now()
  });
  $("memoryForm").reset();
  $("memoryImportant").checked = true;
  $("memoryDialog").close();
  save();
};

window.deleteStory = id => {
  if (!confirm("Supprimer cette histoire ? Les souvenirs liés à cette histoire seront conservés comme mémoire générale.")) return;
  data.stories = data.stories.filter(story => story.id !== id);
  data.memories.forEach(memory => { if (memory.storyId === id) memory.storyId = null; });
  if (activeStory?.id === id) { activeStory = null; $("chatDialog").close(); }
  save();
};
window.deleteCharacter = id => {
  if (confirm("Supprimer ce personnage ?")) { data.characters = data.characters.filter(character => character.id !== id); save(); }
};
window.deleteMemory = id => {
  if (confirm("Supprimer définitivement ce souvenir ?")) { data.memories = data.memories.filter(memory => memory.id !== id); save(); }
};

window.openStory = id => {
  activeStory = data.stories.find(story => story.id === id);
  if (!activeStory) return;
  if (!Array.isArray(activeStory.messages)) activeStory.messages = [];
  $("chatTitle").textContent = activeStory.title;
  $("chatLog").innerHTML = "";
  renderStoryMemory();
  if (activeStory.messages.length === 0) addBubble("system", "Ton aventure commence ici. Tu peux conserver les faits importants dans l'onglet Mémoire.");
  activeStory.messages.forEach(message => addBubble(message.role, message.text));
  $("chatDialog").showModal();
};
function addBubble(role, text) {
  const bubble = document.createElement("div");
  bubble.className = "bubble " + (role === "user" ? "user" : "system");
  bubble.textContent = text;
  $("chatLog").appendChild(bubble);
  $("chatLog").scrollTop = $("chatLog").scrollHeight;
}
$("closeChat").onclick = () => $("chatDialog").close();
$("messageForm").onsubmit = event => {
  event.preventDefault();
  const text = $("messageInput").value.trim();
  if (!text || !activeStory) return;
  activeStory.messages.push({ role: "user", text, at: Date.now() });
  activeStory.updated = Date.now();
  addBubble("user", text);
  $("messageInput").value = "";
  save();
};

$("exportData").onclick = () => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = "nova-sauvegarde.json"; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$("importData").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const imported = normalizeData(JSON.parse(await file.text()));
    if (!confirm(`Remplacer les données actuelles par ${imported.stories.length} histoire(s), ${imported.characters.length} personnage(s) et ${imported.memories.length} souvenir(s) ? Exporte d'abord une sauvegarde actuelle si nécessaire.`)) return;
    data = imported; save(); alert("Sauvegarde importée.");
  } catch (error) {
    alert("Fichier de sauvegarde invalide ou illisible.");
  } finally { event.target.value = ""; }
};

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(error => console.warn("Service worker indisponible", error)));
}
load();
render();
