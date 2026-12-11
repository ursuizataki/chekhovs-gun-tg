// Связь с личным iCloud пользователя (CloudKit Web Services). Данные идут напрямую между телефоном и Apple.
const Cloud = (() => {
  const TOKEN = "02344a6a7b8457d58e93bd81d76b1eba9c2952039920e48db21d5a1a938872f6";
  const BASE = "https://api.apple-cloudkit.com/database/1/iCloud.com.bordeniuc.kadr/production";
  const KEY = "ckSession", ZONE = { zoneName: "QuickNotes" };
  let chain = Promise.resolve();   // запросы идут по одному: ключ входа может обновляться с каждым ответом

  function session() { try { return localStorage.getItem(KEY); } catch { return null; } }
  function keep(v) { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch {} }

  function call(path, body) {
    const run = async () => {
      let u = BASE + path + "?ckAPIToken=" + TOKEN;
      const s = session();
      if (s) u += "&ckWebAuthToken=" + encodeURIComponent(s);
      const r = await fetch(u, body ? { method: "POST", body: JSON.stringify(body) } : {});
      const j = await r.json().catch(() => ({}));
      if (j.ckWebAuthToken) keep(j.ckWebAuthToken);
      return { status: r.status, json: j };
    };
    const p = chain.then(run, run);
    chain = p.catch(() => {});
    return p;
  }

  /// Ключ входа, который Apple вернул в адресе после входа.
  function takeRedirect() {
    const q = new URLSearchParams(location.search);
    const got = q.get("ckWebAuthToken") || q.get("ckSession");
    if (!got) return false;
    keep(got);
    q.delete("ckWebAuthToken"); q.delete("ckSession");
    const rest = q.toString();
    history.replaceState(null, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    return true;
  }

  /// null — вход выполнен; иначе адрес страницы входа Apple.
  async function signInURL() {
    const r = await call("/public/users/caller");
    if (r.status === 200) return null;
    keep(null);
    if (!r.json.redirectURL) throw new Error(r.json.reason || ("iCloud " + r.status));
    return r.json.redirectURL;
  }

  function signOut() { keep(null); }

  const val = (rec, k) => rec.fields && rec.fields[k] ? rec.fields[k].value : undefined;

  async function asset(a, kind) {
    if (!a || !a.downloadURL) return null;
    const r = await fetch(a.downloadURL.replace("${f}", "file"));
    if (!r.ok) return null;
    return kind === "json" ? r.json() : r.blob();
  }

  /// Вся зона: проекты (со сценариями) и заметки.
  async function fetchAll() {
    const records = new Map();
    let syncToken;
    for (;;) {
      const r = await call("/private/changes/zone", { zones: [{ zoneID: ZONE, syncToken }] });
      if (r.status === 401 || r.status === 421) { const e = new Error("auth"); e.auth = true; throw e; }
      const z = (r.json.zones || [])[0];
      if (!z) throw new Error(r.json.reason || ("iCloud " + r.status));
      if (z.serverErrorCode === "ZONE_NOT_FOUND") break;
      if (z.serverErrorCode) throw new Error(z.reason || z.serverErrorCode);
      for (const rec of z.records || []) rec.deleted ? records.delete(rec.recordName) : records.set(rec.recordName, rec);
      syncToken = z.syncToken;
      if (!z.moreComing) break;
    }
    const projects = [], notes = [];
    for (const [name, rec] of records) {
      if (rec.recordType === "QuickNote") {
        const heading = val(rec, "sceneHeading");
        notes.push({ id: name, text: val(rec, "text") || "", projectID: val(rec, "projectID") || "",
          created: val(rec, "created") || (rec.created && rec.created.timestamp) || 0,
          scene: heading ? { heading } : null, photo: val(rec, "photo"), audio: val(rec, "audio") });
      } else if (rec.recordType === "ProjectStub" && name.startsWith("project-")) {
        projects.push({ id: val(rec, "projectID") || name.slice(8), title: val(rec, "title") || "",
          isSeries: val(rec, "isSeries") === 1, updated: val(rec, "updated") || 0, scriptAsset: val(rec, "script"), script: undefined });
      }
    }
    projects.sort((a, b) => b.updated - a.updated);
    notes.sort((a, b) => b.created - a.created);
    return { projects, notes };
  }

  async function loadScript(p) {
    if (p.script !== undefined) return p.script;
    p.script = (await asset(p.scriptAsset, "json").catch(() => null)) || null;
    return p.script;
  }

  async function modify(operations) {
    const r = await call("/private/records/modify", { operations, zoneID: ZONE });
    if (r.status !== 200) throw new Error(r.json.reason || ("iCloud " + r.status));
    const bad = (r.json.records || []).find(x => x.serverErrorCode && x.serverErrorCode !== "NOT_FOUND");
    if (bad) throw new Error(bad.reason || bad.serverErrorCode);
  }

  async function saveNote(n) {
    // Зона создаётся приложением на Mac или iPhone; если её ещё нет — создаём.
    await call("/private/zones/modify", { operations: [{ operationType: "create", zone: { zoneID: ZONE } }] }).catch(() => {});
    const fields = { text: { value: n.text }, projectID: { value: n.projectID }, created: { value: n.created, type: "TIMESTAMP" } };
    if (n.scene) {
      fields.sceneHeading = { value: n.scene.heading };
      fields.sceneParagraph = { value: n.scene.paragraph, type: "INT64" };
      fields.sceneEpisode = { value: n.scene.episode == null ? -1 : n.scene.episode, type: "INT64" };
    }
    await modify([{ operationType: "forceReplace", record: { recordType: "QuickNote", recordName: n.id, fields } }]);
  }

  const deleteNote = id => modify([{ operationType: "forceDelete", record: { recordName: id } }]);

  return { takeRedirect, signInURL, signOut, fetchAll, loadScript, saveNote, deleteNote, asset, hasSession: () => !!session() };
})();
