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
    if (!Array.isArray(character.events)) character.events = [];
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
function normalizePhrase(value) {
  return String(value || "").toLocaleLowerCase("fr-FR")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
}
function findOrCreateCharacter(name) {
  const normalized = normalizePhrase(name);
  let character = data.characters.find(item => normalizePhrase(item.name) === normalized);
  if (!character) {
    character = {
      id: makeId(), name: name.trim(), age: "", appearance: "",
      personality: "", backstory: "", relationships: [], events: []
    };
    data.characters.unshift(character);
  }
  if (!Array.isArray(character.relationships)) character.relationships = [];
  if (!Array.isArray(character.events)) character.events = [];
  return character;
}
function addMemory(text, category, important, storyId, source = "auto") {
  const normalized = normalizePhrase(text).replace(/[.!?…]+$/g, "");
  const exists = data.memories.some(memory =>
    (memory.storyId || null) === (storyId || null) &&
    normalizePhrase(memory.text).replace(/[.!?…]+$/g, "") === normalized
  );
  if (exists) return false;
  data.memories.unshift({
    id: makeId(), storyId: storyId || null, category, text,
    important: !!important, source, created: Date.now()
  });
  return true;
}

/* Détecte les relations, y compris lorsque le nom du personnage comporte plusieurs mots.
   Les anciennes relations sont conservées dans l'historique au lieu d'être effacées. */
function detectCharacterRelationship(message, storyId) {
  const text = String(message || "").trim();
  if (!text) return false;

  const relationWords = [
    "ma meilleure amie", "mon meilleur ami", "mon ex-compagnon", "ma ex-compagne",
    "mon ex-femme", "mon ex-mari", "mon ex-épouse", "mon ex-époux",
    "ma petite amie", "mon petit ami", "ma fiancée", "mon fiancé",
    "mon épouse", "ma femme", "mon mari", "mon époux", "ma compagne", "mon compagnon",
    "ma grand-mère", "mon grand-père", "ma cousine", "mon cousin",
    "ma sœur", "mon frère", "ma mère", "mon père", "ma fille", "mon fils",
    "ma tante", "mon oncle", "ma meilleure amie", "mon amie", "mon ami",
    "mon ennemie", "mon ennemi", "mon rival", "ma rivale",
    "ma collègue", "mon collègue", "ma protégée", "mon protégé"
  ].sort((a, b) => b.length - a.length);
  const relationPattern = relationWords.map(word => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");

  // On recherche d'abord les noms déjà enregistrés : cela gère « Test NOVA ».
  const knownCharacters = data.characters.map(character => character.name).filter(Boolean).sort((a, b) => b.length - a.length);
  let match = null;
  let name = "";
  let relation = "";
  for (const knownName of knownCharacters) {
    const escapedName = knownName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const knownRegex = new RegExp("(?:^|[.!?]\\s*)(" + escapedName + ")\\s+(?:est|devient|était)\\s+(" + relationPattern + ")\\b", "iu");
    const found = text.match(knownRegex);
    if (found) { match = found; name = knownName; relation = found[2].trim(); break; }
  }

  // Si le personnage n'existe pas encore, on accepte un prénom/nom simple.
  if (!match) {
    const genericRegex = new RegExp("(?:^|[.!?]\\s*)([A-ZÀ-ÖØ-Þ][\\p{L}'’-]{1,30})\\s+(?:est|devient|était)\\s+(" + relationPattern + ")\\b", "iu");
    match = text.match(genericRegex);
    if (!match) return false;
    name = match[1].trim();
    relation = match[2].trim();
  }

  const character = findOrCreateCharacter(name);
  const relKey = normalizePhrase(relation);
  const exists = character.relationships.some(item =>
    (item.storyId || null) === (storyId || null) && normalizePhrase(item.label) === relKey && item.status !== "historique"
  );
  if (exists) return false;

  // Toute relation actuelle différente devient historique, sans supprimer son entrée.
  character.relationships.forEach(item => {
    if ((item.storyId || null) === (storyId || null) && item.status === "actuelle" && normalizePhrase(item.label) !== relKey) {
      item.status = "historique";
    }
  });
  const isFormer = /ex-/.test(relKey) || /ex /.test(relKey);
  character.relationships.unshift({
    label: relation, storyId: storyId || null,
    sourceText: text, created: Date.now(), status: isFormer ? "ancienne" : "actuelle"
  });
  addMemory(`${name} est ${relation}.`, "Relation", true, storyId);
  return true;
}

/* Détecte une séparation ou une réconciliation sans créer de doublon pour « devient mon ex-femme ». */
function detectRelationshipChange(message, storyId) {
  const text = String(message || "").trim();
  if (!text) return false;
  const knownCharacters = data.characters.map(character => character.name).filter(Boolean).sort((a, b) => b.length - a.length);
  const patterns = [
    { verb: "réconciliés", label: "Réconciliation", status: "actuelle", re: /(?:et moi\s+)?(?:nous\s+)?(?:nous sommes|sommes)\s+(?:réconciliés|réconciliées)/iu },
    { verb: "séparés", label: "Séparation", status: "ancienne", re: /(?:et moi\s+)?(?:nous\s+)?(?:nous sommes|sommes)\s+(?:séparés|séparées)/iu }
  ];
  for (const knownName of knownCharacters) {
    const escapedName = knownName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    for (const item of patterns) {
      const re = new RegExp("(?:^|[.!?]\\s*)" + escapedName + "\\s+" + item.re.source, "iu");
      if (!re.test(text)) continue;
      const character = findOrCreateCharacter(knownName);
      character.relationships.forEach(rel => {
        if ((rel.storyId || null) === (storyId || null) && rel.status === "actuelle") rel.status = "historique";
      });
      if (character.relationships.some(rel => (rel.storyId || null) === (storyId || null) && normalizePhrase(rel.label) === normalizePhrase(item.label))) return false;
      character.relationships.unshift({ label: item.label, storyId: storyId || null, sourceText: text, created: Date.now(), status: item.status });
      addMemory(`${knownName} : ${item.label.toLocaleLowerCase("fr-FR")}.`, "Évolution relationnelle", true, storyId);
      return true;
    }
  }
  return false;
}

/* Détecte un événement formulé explicitement autour d'un personnage.
   Exemple : « Lyra a été blessée pendant la bataille » ou « Kael a sauvé Lyra ». */
function detectCharacterEvent(message, storyId) {
  const text = String(message || "").trim();
  if (!text) return false;
  const eventHints = /\b(a été|a subi|a perdu|a gagné|a sauvé|a sauvee|a rencontré|a rencontre|a découvert|a decouvert|a promis|a juré|a jure|s'est blessé|s'est blessée|est né|est née|a disparu|est mort|est morte|a quitté|a quitte|a rejoint|a trahi|a pardonné|a pardonne|a embrassé|a embrasse|s'est marié|s'est mariée)\b/i;
  if (!eventHints.test(text)) return false;
  const names = data.characters.map(character => character.name).filter(Boolean).sort((a, b) => b.length - a.length);
  const mentioned = names.filter(name => new RegExp(`(^|[^\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\p{L}]|$)`, "iu").test(text));
  if (!mentioned.length) return false;
  let added = false;
  mentioned.forEach(name => {
    const character = data.characters.find(item => normalizePhrase(item.name) === normalizePhrase(name));
    if (!character) return;
    if (!character.events.some(event =>
      (event.storyId || null) === (storyId || null) && normalizePhrase(event.text) === normalizePhrase(text)
    )) {
      character.events.unshift({ text, storyId: storyId || null, created: Date.now() });
      added = true;
    }
  });
  if (added) addMemory(text, "Événement", true, storyId);
  return added;
}
function detectMemoryFromMessage(message, storyId) {
  if (!data.settings.autoMemory || !message) return false;
  const text = message.trim().replace(/\s+/g, " ");
  if (text.length < 8 || text.length > 1200) return false;

  let detected = detectCharacterRelationship(text, storyId);
  detected = detectRelationshipChange(text, storyId) || detected;
  detected = detectCharacterEvent(text, storyId) || detected;
  const rules = [
    { category: "Événement", important: true, pattern: /\b(souviens[- ]toi|à retenir|a retenir|n'oublie pas|ne l'oublie pas|c'est important|événement important|evenement important)\b/i },
    { category: "Promesse", important: true, pattern: /\b(promis|promesse|je te le promets|a promis|m'a promis|nous avons promis)\b/i },
    { category: "Secret", important: true, pattern: /\b(secret|garde ça pour toi|ne le dis à personne|personne ne doit savoir)\b/i },
    { category: "Relation", important: false, pattern: /\b(amoureux|amoureuse|en couple|mari et femme|sa femme|son mari|me fait confiance|je lui fais confiance|ennemi juré|me déteste|je l'aime)\b/i },
    { category: "Personnage", important: false, pattern: /\b(s'appelle|se nomme|est le fils de|est la fille de|son prénom est|sa personnalité)\b/i }
  ];
  const ruleMatch = rules.find(rule => rule.pattern.test(text));
  if (ruleMatch) detected = addMemory(text, ruleMatch.category, ruleMatch.important, storyId) || detected;
  return detected;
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
      ${(character.relationships || []).length ? `<p class="character-relations"><strong>Relations :</strong> ${(character.relationships || []).map(item => esc(item.label) + (item.status ? " · " + esc(item.status) : "") + (item.storyId ? " · " + esc(storyName(item.storyId)) : "")).join(" ; ")}</p>` : ""}
      ${(character.events || []).length ? `<p class="character-events"><strong>Événements :</strong> ${(character.events || []).slice(0, 5).map(item => esc(item.text) + (item.storyId ? " · " + esc(storyName(item.storyId)) : "")).join(" ; ")}</p>` : ""}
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
    backstory: $("characterBackstory").value, relationships: [], events: []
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
  data.characters.forEach(character => {
    (character.relationships || []).forEach(item => { if (item.storyId === id) item.storyId = null; });
    (character.events || []).forEach(item => { if (item.storyId === id) item.storyId = null; });
  });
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
