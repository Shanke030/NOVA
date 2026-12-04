const KEY = "nova-starter-v1";
let data = { stories: [], characters: [], memories: [], settings: { autoMemory: true } };
let activeStory = null;
const $ = id => document.getElementById(id);
const makeId = () => (crypto.randomUUID ? crypto.randomUUID() : `nova-${Date.now()}-${Math.random().toString(16).slice(2)}`);

function normalizeData(value) {
  const clean = value && typeof value === "object" ? value : {};
  clean.stories = Array.isArray(clean.stories) ? clean.stories : [];
  clean.characters = Array.isArray(clean.characters) ? clean.characters : [];
  clean.memories = Array.isArray(clean.memories) ? clean.memories : [];
  clean.settings = clean.settings && typeof clean.settings === "object" ? clean.settings : {};
  if (typeof clean.settings.autoMemory !== "boolean") clean.settings.autoMemory = true;
  clean.stories.forEach(story => {
    if (!Array.isArray(story.messages)) story.messages = [];
    if (!story.id) story.id = makeId();
  });
  clean.characters.forEach(character => {
    if (!character.id) character.id = makeId();
    if (!Array.isArray(character.relationships)) character.relationships = [];
  });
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

function setAutoMemoryUI() {
  const toggle = $("autoMemoryEnabled");
  const status = $("autoMemoryStatus");
  if (!toggle || !status) return;
  toggle.checked = data.settings.autoMemory !== false;
  status.textContent = toggle.checked ? "Détection active" : "Détection désactivée";
}

/* Reconnaissance simple des relations explicitement formulées.
   Cette fonction fonctionne hors ligne et ne remplace pas un modèle IA. */
function detectCharacterRelationship(message, storyId) {
  if (!message) return false;
  const patterns = [
    /(?:^|[.!?]\s*)([A-ZÀ-ÖØ-Þ][\p{L}'’-]{1,30})\s+est\s+(?:mon|ma)\s+([^,.!?;]{2,40})/iu,
    /(?:^|[.!?]\s*)([A-ZÀ-ÖØ-Þ][\p{L}'’-]{1,30})\s+est\s+(?:mon|ma)\s+([^,.!?;]{2,40})/iu
  ];
  let match = null;
  for (const pattern of patterns) {
    match = message.match(pattern);
    if (match) break;
  }
  if (!match) return false;

  const name = match[1].trim();
  const relation = match[2].trim().replace(/\s+/g, " ").replace(/[.!?]+$/, "");
  if (!name || name.length < 2 || relation.length < 2) return false;

  let character = data.characters.find(item =>
    String(item.name || "").toLocaleLowerCase("fr-FR") === name.toLocaleLowerCase("fr-FR")
  );

  if (!character) {
    character = {
      id: makeId(),
      name,
      age: "",
      appearance: "",
      personality: "",
      backstory: "",
      relationships: []
    };
    data.characters.unshift(character);
  }
  if (!Array.isArray(character.relationships)) character.relationships = [];

  const relationKey = relation.toLocaleLowerCase("fr-FR");
  const exists = character.relationships.some(item =>
    item.storyId === (storyId || null) &&
    String(item.label || "").toLocaleLowerCase("fr-FR") === relationKey
  );
  if (exists) return false;

  character.relationships.unshift({
    label: relation,
    storyId: storyId || null,
    sourceText: message.trim(),
    created: Date.now()
  });

  const memoryText = `${name} est ${relation}.`;
  const memoryExists = data.memories.some(memory =>
    memory.storyId === (storyId || null) &&
    String(memory.text || "").toLocaleLowerCase("fr-FR") === memoryText.toLocaleLowerCase("fr-FR")
  );
  if (!memoryExists) {
    data.memories.unshift({
      id: makeId(),
      storyId: storyId || null,
      category: "Relation",
      text: memoryText,
      important: false,
      source: "auto",
      created: Date.now()
    });
  }
  return true;
}

function detectMemoryFromMessage(message, storyId) {
  if (!data.settings.autoMemory || !message) return false;
  const text = message.trim().replace(/\s+/g, " ");
  if (text.length < 8 || text.length > 1200) return false;

  const relationshipDetected = detectCharacterRelationship(text, storyId);
  const rules = [
    { category: "Événement", important: true, pattern: /\b(souviens[- ]toi|à retenir|a retenir|n'oublie pas|ne l'oublie pas|c'est important|événement important|evenement important)\b/i },
    { category: "Promesse", important: true, pattern: /\b(promis|promesse|je te le promets|a promis|m'a promis|nous avons promis)\b/i },
    { category: "Secret", important: true, pattern: /\b(secret|garde ça pour toi|ne le dis à personne|personne ne doit savoir)\b/i },
    { category: "Relation", important: false, pattern: /\b(amoureux|amoureuse|en couple|mari et femme|sa femme|son mari|me fait confiance|je lui fais confiance|ennemi juré|me déteste|je l'aime)\b/i },
    { category: "Personnage", important: false, pattern: /\b(s'appelle|se nomme|est le fils de|est la fille de|son prénom est|sa personnalité)\b/i }
  ];
  const match = rules.find(rule => rule.pattern.test(text));
  if (!match) return relationshipDetected;

  const normalized = text.toLocaleLowerCase("fr-FR").replace(/[.!?…]+$/g, "").trim();
  const duplicate = data.memories.some(memory =>
    memory.storyId === (storyId || null) &&
    String(memory.text || "").toLocaleLowerCase("fr-FR").replace(/[.!?…]+$/g, "").trim() === normalized
  );
  if (!duplicate) {
    data.memories.unshift({
      id: makeId(), storyId: storyId || null, category: match.category,
      text, important: match.important, source: "auto", created: Date.now()
    });
  }
  return true;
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
      ${(character.relationships || []).length ? `<p class="character-relations"><strong>Relations :</strong> ${(character.relationships || []).map(item => esc(item.label) + (item.storyId ? " · " + esc(storyName(item.storyId)) : "")).join(" ; ")}</p>` : ""}
      <div class="item-actions"><button class="small" onclick="deleteCharacter('${esc(character.id)}')">Supprimer</button></div>
    </article>`).join("");
  $("emptyCharacters").classList.toggle("hidden", data.characters.length > 0);

  $("memoryStories").textContent = data.stories.length;
  $("memoryCharacters").textContent = data.characters.length;
  $("memoryNotes").textContent = data.memories.length;
  $("memoryList").innerHTML = data.memories.slice().sort((a, b) => (b.important === true) - (a.important === true) || (b.created || 0) - (a.created || 0)).map(memory => `
    <article class="item memory-item">
      <div class="memory-item-head"><span class="memory-category">${esc(memory.category || "Autre")}</span>${memory.important ? '<span class="important-tag">Essentiel</span>' : ""}</div>
      <p class="memory-story">${esc(storyName(memory.storyId))}${memory.source === "auto" ? " · Détecté automatiquement" : ""}</p>
      <p class="memory-text">${esc(memory.text)}</p>
      <div class="item-actions"><button class="small" onclick="deleteMemory('${esc(memory.id)}')">Supprimer</button></div>
    </article>`).join("");
  $("emptyMemory").classList.toggle("hidden", data.memories.length > 0);
  setAutoMemoryUI();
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
    backstory: $("characterBackstory").value, relationships: []
  });
  $("characterForm").reset(); $("characterDialog").close(); save();
};

$("addMemory").onclick = () => {
  updateMemoryStoryOptions();
  if (activeStory) $("memoryStory").value = activeStory.id;
  $("memoryDialog").showModal();
};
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
  data.characters.forEach(character => (character.relationships || []).forEach(item => { if (item.storyId === id) item.storyId = null; }));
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
if ($("autoMemoryEnabled")) {
  $("autoMemoryEnabled").addEventListener("change", event => {
    data.settings.autoMemory = event.target.checked;
    save();
    setAutoMemoryUI();
  });
}
$("messageForm").onsubmit = event => {
  event.preventDefault();
  const text = $("messageInput").value.trim();
  if (!text || !activeStory) return;
  activeStory.messages.push({ role: "user", text, at: Date.now() });
  const memoryDetected = detectMemoryFromMessage(text, activeStory.id);
  activeStory.updated = Date.now();
  addBubble("user", text);
  if (memoryDetected) {
    addBubble("system", "NOVA a détecté une information et l'a ajoutée à la mémoire et/ou à la fiche du personnage. Tu peux la consulter dans Personnages et Mémoire.");
  }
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
