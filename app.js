const tg = window.Telegram && Telegram.WebApp;
const inTelegram = !!(tg && tg.platform && tg.platform !== "unknown");
if (tg) { try { tg.ready(); tg.expand(); tg.disableVerticalSwipes && tg.disableVerticalSwipes(); } catch {} }
// На телефоне — во весь экран, без шапки Telegram: остаются только его кнопки поверх приложения.
if (inTelegram) { try {
  const c = tg.themeParams && tg.themeParams.bg_color;
  if (c) { tg.setHeaderColor(c); tg.setBackgroundColor(c); tg.setBottomBarColor && tg.setBottomBarColor(c); }
  if ((tg.platform === "ios" || tg.platform === "android") && tg.isVersionAtLeast("8.0") && !tg.isFullscreen) tg.requestFullscreen();
} catch {} }
const RU = ((tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.language_code) || navigator.language || "ru").toLowerCase().startsWith("ru");
const tr = (ru, en) => RU ? ru : en;
const DEMO = new URLSearchParams(location.search).has("demo");
const $ = s => document.querySelector(s);
const app = $("#app"), sheet = $("#sheet");
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "n" + Date.now() + Math.random().toString(16).slice(2)).toUpperCase();
const ICON = {
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  find: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>',
  people: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.5-5.5 7-5.5s6.200 1.900 7 5.500"/></svg>',
  text: '<svg viewBox="0 0 24 24"><path d="M4 18L9 6l5 12M5.800 14h6.400M15 18l3-7 3 7M16 16h4"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300M19.500 4.500v4h-4"/></svg>' };
let state = { projects: [], notes: [], draft: "", draftProject: "" };
let toastTimer;
function toast(t) { const el = $("#toast"); el.textContent = t; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => el.hidden = true, 2600); }
function haptic() { try { tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred("light"); } catch {} }
function when(ms) { const d = new Date(ms); return d.toLocaleDateString(RU ? "ru" : "en", { day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString(RU ? "ru" : "en", { hour: "2-digit", minute: "2-digit" }); }
function closeSheet() { sheet.hidden = true; sheet.innerHTML = ""; }
sheet.addEventListener("click", e => { if (e.target === sheet) closeSheet(); });

// ——— вход ———
function showSignIn(message) {
  Reader.stop();
  app.innerHTML = `<div class="center"><h1 style="margin:0 0 8px">Chekhov’s Gun</h1>
    <p>${esc(message || tr("Сценарии и заметки лежат в вашем личном iCloud. Войдите тем же Apple ID, что и на Mac.", "Your scripts and notes live in your own iCloud. Sign in with the same Apple ID as on your Mac."))}</p>
    <button class="primary" id="in">${tr("Войти через Apple", "Sign in with Apple")}</button>
    <button class="plain" id="demo">${tr("Посмотреть пример", "See an example")}</button></div>`;
  $("#in").onclick = async e => {
    e.target.disabled = true;
    try { const u = await Cloud.signInURL(); if (u) location.href = u; else start(); }
    catch (err) { e.target.disabled = false; toast(tr("Нет связи с iCloud: ", "Can’t reach iCloud: ") + err.message); }
  };
  $("#demo").onclick = () => { location.search = "?demo"; };
}

async function start() {
  if (DEMO) { Object.assign(state, Demo.data()); return showHome(); }
  Cloud.takeRedirect();
  if (!Cloud.hasSession()) return showSignIn();
  app.innerHTML = `<div class="center"><p>${tr("Загружаю из iCloud…", "Loading from iCloud…")}</p></div>`;
  await refresh(true);
}

async function refresh(first) {
  if (DEMO) return showHome();
  try {
    const all = await Cloud.fetchAll();
    state.projects = all.projects; state.notes = all.notes;
    showHome();
  } catch (e) {
    if (e.auth) return showSignIn();
    if (first) showSignIn(tr("Не удалось обновить: ", "Couldn’t refresh: ") + e.message);
    else toast(tr("Не удалось обновить: ", "Couldn’t refresh: ") + e.message);
  }
}

// ——— главный экран: заметка, проекты, заметки ———
function projectTitle(id) { const p = state.projects.find(p => p.id === id); return p ? (p.title || tr("Без названия", "Untitled")) : ""; }

function showHome() {
  Reader.stop();
  const opts = [`<option value="">${tr("Без проекта", "No project")}</option>`].concat(state.projects.map(p =>
    `<option value="${esc(p.id)}"${p.id === state.draftProject ? " selected" : ""}>${esc(p.title || tr("Без названия", "Untitled"))}</option>`)).join("");
  const projects = state.projects.length ? state.projects.map((p, i) => `<button class="row" data-p="${i}"><span class="t"><b>${esc(p.title || tr("Без названия", "Untitled"))}</b>
      <span>${p.isSeries ? tr("Сериал", "Series") + " · " : ""}${when(p.updated)}</span></span><span class="chev">›</span></button>`).join("")
    : `<div class="empty">${tr("Откройте проект на Mac — он появится здесь", "Open a project on your Mac — it will appear here")}</div>`;
  const notes = state.notes.length ? state.notes.map(n => `<div class="row"><span class="t note"><b>${esc(n.text) || tr("Заметка", "Note")}</b>
      <span>${esc([projectTitle(n.projectID) || tr("Без проекта", "No project"), n.scene && n.scene.heading, n.photo && tr("фото", "photo"), n.audio && tr("голос", "voice"), when(n.created)].filter(Boolean).join(" · "))}</span></span>
      <button class="del" data-del="${esc(n.id)}" aria-label="${tr("Удалить", "Delete")}">×</button></div>`).join("")
    : `<div class="empty">${tr("Заметок пока нет", "No notes yet")}</div>`;
  app.innerHTML = `<div class="bar"><button id="out" style="font-size:15px;color:var(--dim)">${DEMO ? tr("Войти", "Sign in") : tr("Выйти", "Sign out")}</button><h2></h2><button id="re">${ICON.refresh}</button></div>
    <div class="big">Chekhov’s Gun</div>
    <div class="composer"><textarea id="draft" placeholder="${tr("Идея, реплика, сцена…", "An idea, a line, a scene…")}">${esc(state.draft)}</textarea>
      <div class="foot"><select id="proj">${opts}</select><button class="send" id="send" disabled>${tr("Отправить", "Send")}</button></div></div>
    <div class="group">${tr("Проекты", "Projects")}</div><div class="list">${projects}</div>
    <div class="group">${tr("Заметки", "Notes")}</div><div class="list" style="margin-bottom:40px">${notes}</div>`;
  const draft = $("#draft"), send = $("#send");
  const sync = () => { state.draft = draft.value; send.disabled = !draft.value.trim(); };
  draft.oninput = sync; sync();
  $("#proj").onchange = e => state.draftProject = e.target.value;
  send.onclick = async () => {
    send.disabled = true;
    if (await sendNote({ text: draft.value.trim(), projectID: state.draftProject, scene: null })) { state.draft = ""; showHome(); } else sync();
  };
  $("#re").onclick = () => { toast(tr("Обновляю…", "Refreshing…")); refresh(); };
  $("#out").onclick = () => { if (DEMO) { location.search = ""; return; } Cloud.signOut(); showSignIn(); };
  app.querySelectorAll("[data-p]").forEach(b => b.onclick = () => openProject(state.projects[+b.dataset.p]));
  app.querySelectorAll("[data-del]").forEach(b => b.onclick = () => removeNote(b.dataset.del));
  window.scrollTo(0, 0);
}

async function sendNote(n) {
  const note = Object.assign({ id: uuid(), created: Date.now() }, n);
  try {
    if (!DEMO) await Cloud.saveNote(note);
    state.notes.unshift(note); haptic();
    toast(DEMO ? tr("Пример: заметка не отправляется", "Demo: the note isn’t sent") : tr("Заметка отправлена на Mac", "Note sent to your Mac"));
    return true;
  } catch (e) { toast(tr("Не отправилось: ", "Not sent: ") + e.message); return false; }
}

async function removeNote(id) {
  const ask = tr("Удалить заметку?", "Delete this note?");
  const ok = await new Promise(res => inTelegram && tg.showConfirm ? tg.showConfirm(ask, res) : res(confirm(ask)));
  if (!ok) return;
  try { if (!DEMO) await Cloud.deleteNote(id); state.notes = state.notes.filter(n => n.id !== id); showHome(); }
  catch (e) { toast(tr("Не удалилось: ", "Not deleted: ") + e.message); }
}

async function openProject(p) {
  if (p.script === undefined) {
    toast(tr("Загружаю сценарий…", "Loading the script…"));
    try { await Cloud.loadScript(p); } catch { p.script = null; }
  }
  Reader.open(p);
}

// ——— читалка ———
const Reader = (() => {
  let project, part = 0, lines = [], size = +(localStorageGet("size") || 16), hits = [], hit = 0, finding = false;
  let speaking = false, paused = false, at = 0, rate = +(localStorageGet("rate") || 1);
  const what = { sceneHeading: true, action: true, parenthetical: false };
  function localStorageGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
  function localStorageSet(k, v) { try { localStorage.setItem(k, v); } catch {} }
  const cls = { sceneHeading: "sceneHeading", action: "action", character: "character", parenthetical: "parenthetical", dialogue: "dialogue",
    transition: "transition", shot: "shot", centered: "centered", note: "notep" };

  function open(p) { project = p; part = 0; finding = false; render(); window.scrollTo(0, 0); }

  function render() {
    stop();
    const s = project.script, parts = (s && s.parts) || [];
    lines = (parts[part] && parts[part].lines) || [];
    const title = project.title || tr("Сценарий", "Script");
    const tabs = parts.length > 1 ? `<div class="parts">${parts.map((x, i) => `<button class="${i === part ? "on" : ""}" data-part="${i}">${esc(x.title || (tr("Серия", "Episode") + " " + (i + 1)))}</button>`).join("")}</div>` : "";
    const body = !s ? `<div class="empty">${tr("Сценария пока нет", "No script yet")}</div>`
      : !lines.length ? `<div class="empty">${tr("Сценарий пока пустой.", "The script is empty so far.")}</div>`
      : lines.map((l, i) => {
          const c = cls[l.t] || "action", rev = l.rev ? " rev" : "";
          if (l.omitted) return `<div class="sceneHeading omitted" data-i="${i}"><span class="n">${esc(l.n || "")}</span><span class="x">${tr("ИСКЛЮЧЕНА", "OMITTED")}</span></div>`;
          if (l.t === "sceneHeading") return `<div class="sceneHeading${rev}" data-i="${i}">${l.n ? `<span class="n">${esc(l.n)}</span>` : ""}<span class="x">${esc(l.x)}</span><button class="add" data-note="${i}" aria-label="${tr("Заметка к сцене", "Note on this scene")}">＋</button></div>`;
          return `<div class="${c}${rev}" data-i="${i}">${esc(l.x)}${l.d ? ` <span class="ep">${esc(l.d)}</span>` : ""}</div>`;
        }).join("");
    app.innerHTML = `<div class="bar"><button id="back">${ICON.back}</button><h2>${esc(title)}</h2>
      <button id="bfind">${ICON.find}</button><button id="bsize">${ICON.text}</button><button id="bpeople">${ICON.people}</button><button id="blisten">${ICON.play}</button></div>
      ${finding ? `<div class="find"><input id="q" placeholder="${tr("Найти в сценарии", "Find in script")}" enterkeyhint="search"><span id="qn"></span><button id="qp">‹</button><button id="qx">›</button></div>` : ""}
      ${tabs}<div class="script" id="script" style="--size:${size}px">${body}</div><div id="player"></div>`;
    $("#back").onclick = showHome;
    $("#bfind").onclick = () => { finding = !finding; const y = scrollY; render(); scrollTo(0, y); if (finding) $("#q").focus(); };
    $("#bsize").onclick = sizeSheet;
    $("#bpeople").onclick = peopleSheet;
    $("#blisten").onclick = listenSheet;
    app.querySelectorAll("[data-part]").forEach(b => b.onclick = () => { part = +b.dataset.part; render(); scrollTo(0, 0); });
    app.querySelectorAll("[data-note]").forEach(b => b.onclick = () => noteSheet(+b.dataset.note));
    if (finding) { const q = $("#q"); q.oninput = () => search(q.value); $("#qp").onclick = () => step(-1); $("#qx").onclick = () => step(1); }
    if (tg && tg.BackButton && inTelegram) { tg.BackButton.show(); tg.BackButton.offClick(showHome); tg.BackButton.onClick(showHome); }
  }

  const el = i => app.querySelector(`[data-i="${i}"]`);

  function search(text) {
    const q = text.trim().toLowerCase();
    app.querySelectorAll("#script [data-i]").forEach(d => { const i = +d.dataset.i, l = lines[i]; if (l.t !== "sceneHeading" && !l.omitted) d.textContent = l.x; });
    hits = q ? lines.map((l, i) => (!l.omitted && l.x.toLowerCase().includes(q)) ? i : -1).filter(i => i >= 0) : [];
    hit = 0;
    for (const i of hits) {
      const l = lines[i], target = l.t === "sceneHeading" ? el(i).querySelector(".x") : el(i);
      const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
      target.innerHTML = esc(l.x).replace(re, m => `<mark>${m}</mark>`);
    }
    showHit();
  }
  function showHit() {
    $("#qn").textContent = hits.length ? tr(`${hit + 1} из ${hits.length}`, `${hit + 1} of ${hits.length}`) : ($("#q").value.trim() ? tr("Не найдено", "No matches") : "");
    if (hits.length) el(hits[hit]).scrollIntoView({ block: "center" });
  }
  function step(d) { if (hits.length) { hit = (hit + d + hits.length) % hits.length; showHit(); } }

  function card(title, inner, done) {
    sheet.innerHTML = `<div class="card"><div class="bar"><button id="sx" style="font-size:15px">${tr("Отмена", "Cancel")}</button><h2>${esc(title)}</h2>
      <button id="sok" style="font-size:15px;font-weight:600">${esc(done || tr("Готово", "Done"))}</button></div>${inner}</div>`;
    sheet.hidden = false;
    $("#sx").onclick = closeSheet; $("#sok").onclick = closeSheet;
  }

  function noteSheet(i) {
    const l = lines[i];
    card(tr("Заметка к сцене", "Note on this scene"), `<textarea id="nt" placeholder="${tr("Что поправить в этой сцене?", "What to fix in this scene?")}"></textarea>
      <p class="hint">${esc(l.x)}<br>${tr("Заметка придёт на Mac на поля этой сцены.", "The note arrives on your Mac in this scene’s margin.")}</p>`, tr("Отправить", "Send"));
    $("#nt").focus();
    $("#sok").onclick = async () => {
      const text = $("#nt").value.trim();
      if (!text) return closeSheet();
      $("#sok").disabled = true;
      const ok = await sendNote({ text, projectID: project.id, scene: { heading: l.x, paragraph: l.p == null ? i : l.p, episode: project.isSeries ? part : null } });
      if (ok) closeSheet(); else $("#sok").disabled = false;
    };
  }

  function sizeSheet() {
    card(tr("Вид", "View"), `<div class="opt"><span>${tr("Размер текста", "Text size")}</span><span><button class="send" id="sm">A−</button> <button class="send" id="lg">A+</button></span></div>`);
    $("#sx").hidden = true;
    const set = d => { size = Math.max(12, Math.min(26, size + d)); localStorageSet("size", size); $("#script").style.setProperty("--size", size + "px"); };
    $("#sm").onclick = () => set(-1); $("#lg").onclick = () => set(1);
  }

  function peopleSheet() {
    const list = (project.script && project.script.characters) || [];
    const role = r => RU ? r : ({ "Главный герой": "Protagonist", "Антагонист": "Antagonist" }[r] || r);
    card(tr("Персонажи", "Characters"), list.length ? list.map(c => `<div class="person">${c.photo ? `<img src="data:image/jpeg;base64,${esc(c.photo)}" alt="">` : `<div class="ph"></div>`}
        <div><h4>${esc(c.name)}</h4>${c.role ? `<small>${esc(role(c.role))}</small>` : ""}
        ${c.oneLine ? `<p>${esc(c.oneLine)}</p>` : ""}${c.want ? `<p><small>${tr("Хочет", "Wants")}</small>${esc(c.want)}</p>` : ""}${c.need ? `<p><small>${tr("Нуждается", "Needs")}</small>${esc(c.need)}</p>` : ""}
        ${!c.oneLine && !c.want && !c.need ? `<p class="hint">${tr("Карточка пока пустая — её заполняют на Mac.", "The card is empty — fill it in on your Mac.")}</p>` : ""}</div></div>`).join("")
      : `<div class="empty">${tr("В сценарии пока нет персонажей", "No characters in the script yet")}</div>`);
    $("#sx").hidden = true;
  }

  // ——— читка вслух голосом устройства ———
  const synth = window.speechSynthesis;
  function language() { const sample = lines.slice(0, 60).map(l => l.x).join(" "); return /[а-яё]/i.test(sample) ? "ru-RU" : "en-US"; }
  function readable(l) {
    if (!l || l.omitted || !l.x.trim()) return false;
    if (l.t === "note") return false;
    if (l.t === "sceneHeading") return what.sceneHeading;
    if (l.t === "action" || l.t === "shot" || l.t === "transition" || l.t === "centered") return what.action;
    if (l.t === "parenthetical") return what.parenthetical;
    return true;
  }
  function spoken(l) {
    let x = l.x;
    if (l.t === "character") x = x.replace(/\(.*?\)/g, "").trim().toLowerCase() + ".";
    if (l.t === "parenthetical") x = x.replace(/[()]/g, "");
    return x.replace(/\b(ИНТ|INT)\./g, RU ? "интерьер." : "interior.").replace(/\b(НАТ|EXT)\./g, RU ? "натура." : "exterior.");
  }
  function firstVisible() {
    for (const d of app.querySelectorAll("#script [data-i]")) if (d.getBoundingClientRect().bottom > 70 + (parseFloat(getComputedStyle(app).paddingTop) || 0)) return +d.dataset.i;
    return 0;
  }
  function mark() { app.querySelectorAll(".now").forEach(d => d.classList.remove("now")); const d = el(at); if (d && speaking) { d.classList.add("now"); d.scrollIntoView({ block: "center", behavior: "smooth" }); } }
  function speak() {
    while (at < lines.length && !readable(lines[at])) at++;
    if (at >= lines.length) return stop();
    const u = new SpeechSynthesisUtterance(spoken(lines[at])), lang = language();
    u.lang = lang; u.rate = rate;
    const v = synth.getVoices().filter(v => v.lang.replace("_", "-").startsWith(lang.slice(0, 2)));
    if (v.length) u.voice = v.find(x => /premium|enhanced|natural/i.test(x.name)) || v.find(x => x.default) || v[0];
    const mine = at;
    u.onend = () => { if (speaking && !paused && at === mine) { at++; speak(); } };
    u.onerror = e => { if (e.error !== "interrupted" && e.error !== "canceled") { toast(tr("Голос недоступен на этом устройстве", "No voice available on this device")); stop(); } };
    mark(); synth.speak(u);
  }
  function player() {
    const p = $("#player"); if (!p) return;
    p.innerHTML = speaking ? `<div class="player"><button id="pb" aria-label="${tr("Строка назад", "Previous line")}">⏮</button>
      <button id="pp">${paused ? "▶" : "⏸"}</button><button id="pf" aria-label="${tr("Строка вперёд", "Next line")}">⏭</button>
      <select id="pr">${[0.8, 1, 1.2, 1.5].map(r => `<option value="${r}"${r === rate ? " selected" : ""}>${r}×</option>`).join("")}</select>
      <button id="ps" aria-label="${tr("Стоп", "Stop")}">⏹</button></div>` : "";
    if (!speaking) return;
    const jump = d => { let j = at + d; while (j >= 0 && j < lines.length && !readable(lines[j])) j += d; if (j < 0 || j >= lines.length) return; at = j; paused = false; synth.cancel(); setTimeout(() => { speak(); player(); }, 60); };
    $("#pb").onclick = () => jump(-1); $("#pf").onclick = () => jump(1); $("#ps").onclick = stop;
    $("#pp").onclick = () => { paused = !paused; if (paused) synth.cancel(); else speak(); player(); };
    $("#pr").onchange = e => { rate = +e.target.value; localStorageSet("rate", rate); if (!paused) { synth.cancel(); setTimeout(speak, 60); } };
  }
  function listenSheet() {
    if (speaking) return stop();
    if (!synth) return toast(tr("Голос недоступен на этом устройстве", "No voice available on this device"));
    if (!lines.length) return;
    const row = (k, t) => `<label class="opt"><span>${t}</span><input type="checkbox" data-w="${k}"${what[k] ? " checked" : ""}></label>`;
    card(tr("Читка", "Table read"), `<p class="hint" style="margin-top:14px">${tr("Читает сценарий вслух с верхней строки на экране", "Reads the script aloud from the top line on screen")}</p>
      ${row("sceneHeading", tr("Читать заголовки сцен", "Read scene headings"))}${row("action", tr("Читать описание действия", "Read action"))}${row("parenthetical", tr("Читать ремарки", "Read parentheticals"))}`, tr("Слушать", "Listen"));
    sheet.querySelectorAll("[data-w]").forEach(c => c.onchange = () => what[c.dataset.w] = c.checked);
    $("#sok").onclick = () => { closeSheet(); at = firstVisible(); speaking = true; paused = false; synth.cancel(); speak(); player(); };
  }
  function stop() {
    speaking = false; paused = false;
    try { synth && synth.cancel(); } catch {}
    app.querySelectorAll(".now").forEach(d => d.classList.remove("now"));
    const p = $("#player"); if (p) p.innerHTML = "";
    if (tg && tg.BackButton && inTelegram && !$("#script")) tg.BackButton.hide();
  }
  return { open, stop };
})();

const _home = showHome;
showHome = function () { _home(); try { tg && tg.BackButton && tg.BackButton.hide(); } catch {} };
start();
