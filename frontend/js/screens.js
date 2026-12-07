// Detail, login, claim, photo preview and match results. Uses helpers from app.js.
let user = null;
const VIEWS = ["listView", "detailView", "loginView"];
const show = (id) => VIEWS.forEach((v) => $(v).classList.toggle("d-none", v !== id));
const same = (a, b) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
const post = (url, body, isForm) => getJson(url, {
  method: "POST",
  headers: isForm ? undefined : { "Content-Type": "application/json" },
  body: isForm ? body : JSON.stringify(body),
});
const back = () => { const a = el("a", "d-inline-block mb-3", "\u2190 Back to items"); a.href = "#/"; return a; };

function route() {
  const m = location.hash.match(/^#\/item\/(\w+)$/);
  if (m) return showDetail(m[1]);
  if (location.hash === "#/login") return show("loginView");
  show("listView");
}
window.addEventListener("hashchange", route);
window.itemsReady.then(route);

async function showDetail(id) {
  show("detailView");
  const box = $("detailView");
  box.replaceChildren(el("p", "text-muted", "Loading..."));
  try {
    const item = useMock ? items.find((i) => String(i.id) === id) : await getJson(`${apiBase}/items/${id}`);
    if (!item) throw Object.assign(new Error("Item not found."), { status: 404 });
    box.replaceChildren(back(), detailCard(normalizeItem(item)));
    if (useMock) loadMatches(item);
  } catch (e) {
    box.replaceChildren(back(), el("p", "text-danger", e.status === 404 ? "Item not found." : e.message));
  }
}

function detailCard(i) {
  const c = el("article", "item");
  const photo = visual(i, "detail-visual");
  if (photo.tagName === "IMG") {
  const link = el("a", "d-block", "Open full-size photo");
  link.href = photo.src;
  link.target = "_blank";
  link.rel = "noopener";
  photo.addEventListener("click", () => link.click());
  }
  c.append(el("span", "tag " + i.type, i.type === "Lost" ? "Lost" : "Found"),
    el("h1", "h3 mt-2", i.title), photo,
    el("p", "mb-1", i.description || "No description."),
    el("p", "meta mb-1", `Category: ${i.category} | Color: ${i.color} | Location: ${i.location}`),
    el("p", "meta", `Date: ${fmtDate(i.eventDate)}`),
    claimSection(i), el("div", "mt-4", ""));
  c.lastChild.id = "matches";
  return c;
}

function claimSection(i) {
  const s = el("div", "mt-3");
  if (i.type !== "Found" || i.status !== "Open") return s;
  if (!user) { const p = el("p", "meta", "Log in to claim this item. "); const a = el("a", "", "Log in"); a.href = "#/login"; p.append(a); s.append(p); return s; }
  if (i.ownerId === user.id) { s.append(el("p", "meta", "This is your item.")); return s; }
  const f = el("form", "vstack gap-2");
  const ta = el("textarea", "form-control"); ta.rows = 2; ta.maxLength = 500; ta.id = "claimText";
  ta.placeholder = "Describe something only the owner would know";
  const lb = el("label", "form-label fw-semibold", "Claim this item"); lb.htmlFor = "claimText";
  const err = el("div", "text-danger small"); err.setAttribute("role", "alert");
  const btn = el("button", "btn btn-primary align-self-start", "Send claim"); btn.type = "submit";
  f.append(lb, ta, el("div", "meta", "Only you and the item owner can see this description."), err, btn);
  f.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (!ta.value.trim()) { err.textContent = "Please add a description."; return; }
    try {
      if (!useMock) await post(`${apiBase}/items/${i.id}/claims`, { description: ta.value });
      f.replaceChildren(el("p", "text-success mb-0", "Claim sent. It is pending review by the item owner."));
    } catch (e) {
      err.textContent = e.status === 401 ? "Please log in again." : e.status === 409 ? "A claim was already accepted for this item." : e.message;
    }
  });
  s.append(f);
  return s;
}

function mockMatches(item) {
  return items.filter((o) => o.id !== item.id && o.status === "Open" && o.type !== item.type && same(o.category, item.category))
    .map((o) => {
      const lost = item.type === "Lost" ? item : o, found = item.type === "Lost" ? o : item;
      const d = (new Date(found.eventDate) - new Date(lost.eventDate)) / 864e5;
      if (d < 0) return null;
      let s = 40; const r = ["Same category (+40)"];
      if (same(o.color, item.color)) { s += 20; r.push("Same color (+20)"); }
      if (same(o.location, item.location)) { s += 25; r.push("Same campus location (+25)"); }
      if (d <= 3) { s += 15; r.push(`Found ${d} day(s) after it was lost (+15)`); }
      return { itemId: o.id, score: s, reasons: r };
    }).filter((m) => m && m.score >= 60).sort((a, b) => b.score - a.score);
}

async function loadMatches(item) {
  const box = $("matches");
  if (item.status !== "Open") return;
  box.append(el("h2", "h5", "Possible matches"));
  try {
    const list = useMock ? mockMatches(item) : await getJson(`${apiBase}/items/${item.id}/matches`);
    if (!list.length) { box.append(el("p", "meta", "No matches yet.")); return; }
    for (const m of list) {
      const o = items.find((x) => x.id === m.itemId);
      const row = el("div", "border rounded p-2 mb-2");
      const a = el("a", "fw-semibold", o ? o.title : `Item #${m.itemId}`); a.href = "#/item/" + m.itemId;
      row.append(a, el("span", "badge text-bg-dark ms-2", `${m.score}/100`));
      const ul = el("ul", "meta mb-0"); m.reasons.forEach((r) => ul.append(el("li", "", r)));
      row.append(ul); box.append(row);
    }
    box.append(el("p", "meta", "Scores are only suggestions. Ownership is checked separately."));
  } catch (e) { box.append(el("p", "text-danger", "Could not load matches.")); }
}

// ---- login ----
function setUser(u) {
  user = u;
  $("authLink").textContent = u ? "Log out" : "Log in";
  $("authLink").href = u ? "#/" : "#/login";
}
$("authLink").addEventListener("click", () => {
  if (!user) return;
  if (!useMock) post(`${apiBase}/auth/logout`, {}).catch(() => {});  // endpoint name: confirm with Tulin
  setUser(null);
});
$("loginForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const email = $("email").value.trim(), password = $("password").value;
  $("loginError").textContent = "";
  if (!email || !password) { $("loginError").textContent = "Enter email and password."; return; }
  try {
    const res = useMock ? { id: "me", email } : await post(`${apiBase}/auth/login`, { email, password });  // endpoint name: confirm with Tulin
    setUser({ id: res.id || "me", email });
    ev.target.reset();
    location.hash = "#/";
  } catch (e) {
    $("loginError").textContent = e.status === 401 ? "Wrong email or password." : e.message;
  }
});

// ---- photo select + preview ----
function clearPhoto(msg) {
  $("photo").value = "";
  $("photoPreview").classList.add("d-none");
  $("photoError").textContent = msg || "";
}
$("photo").addEventListener("change", () => {
  const f = $("photo").files[0];
  if (!f) return clearPhoto();
  if (!["image/jpeg", "image/png"].includes(f.type)) return clearPhoto("Only JPG or PNG files are allowed.");
  if (f.size > 5 * 1024 * 1024) return clearPhoto("The file is larger than 5 MB.");
  $("photoError").textContent = "";
  $("photoPreview").src = URL.createObjectURL(f);
  $("photoPreview").classList.remove("d-none");
});
$("itemForm").addEventListener("reset", () => clearPhoto());
window.afterSave = async (saved) => {
  const file = $("photo").files[0];
  if (!file || useMock) return true;

  try {
    const fd = new FormData();
    fd.append("file", file);

    await post(`${apiBase}/items/${saved.id}/photo`, fd, true);

    const refreshed = await getJson(`${apiBase}/items/${saved.id}`);
    const index = items.findIndex((item) => item.id === saved.id);

    if (index !== -1) items[index] = normalizeItem(refreshed);

    return true;
  } catch (e) {
    console.error("Photo upload failed:", e);
    return false;
  }
};
