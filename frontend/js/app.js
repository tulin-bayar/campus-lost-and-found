const { useMock, apiBase } = window.APP_CONFIG;
const $ = (id) => document.getElementById(id);
let lookups = { categories: [], locations: [], colors: [] };
let items = [];

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;   // textContent is safe against XSS
  return e;
}

async function getJson(url, opts) {
  const r = await fetch(url, opts);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(body.message || "Request failed"), { status: r.status, body });
  return body;
}
function normalizeItem(item) {
  return {
    ...item,
    type: item.type === 1 ? "Lost"
      : item.type === 2 ? "Found"
      : item.type
  };
}
async function load() {
  try {
    lookups = await getJson("mock/lookups.json");       // Will change once the API has a categories/locations endpoint
    const data = useMock ? await getJson("mock/items.json") : await getJson(`${apiBase}/items`);
    const list = Array.isArray(data) ? data : data.items;
    items = list.map(normalizeItem);
    const categories = [...new Set([
  ...lookups.categories,
  ...items.map(i => i.category)
])].sort();

const locations = [...new Set([
  ...lookups.locations,
  ...items.map(i => i.location)
])].sort();

fillSelect($("fCat"), categories, "All categories");
fillSelect($("fLoc"), locations, "All locations");
    fillSelect($("category"), lookups.categories);
    fillSelect($("location"), lookups.locations);
    $("color").replaceChildren(...lookups.colors.map((c) => new Option(c, c)));
    render();
  } catch (e) {
    $("count").textContent = "Could not load items. Make sure the page is opened through a web server.";
  }
}

function fillSelect(sel, list, first) {
  const opts = list.map((x) => new Option(x, x));
  if (first) opts.unshift(new Option(first, ""));
  sel.replaceChildren(...opts);
}

const ICONS = { "Phone": "phone", "Wallet": "wallet2", "Keys": "key", "Bag": "backpack", "Books / Notebooks": "journal-text", "Headphones": "headphones", "Clothing": "tag", "Other": "box-seam" };

function visual(i, cls) {
  const url = i.photoKey
  ? `${apiBase}/items/${i.id}/photo`
  : i.images?.[0]?.url;
  if (url) { const im = el("img", cls); im.src = url; im.alt = i.title; return im; }
  const d = el("div", `${cls} visual ${i.type}`);
  d.append(el("i", "bi bi-" + (ICONS[i.category] || "box-seam")));
  d.setAttribute("role", "img");
  d.setAttribute("aria-label", `${i.category} (no photo)`);
  return d;
}

const chip = (icon, text) => { const c = el("span", "chip"); c.append(el("i", "bi bi-" + icon), document.createTextNode(" " + text)); return c; };
const fmtDate = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function titleEl(i) {
  const h = el("h3", "item-title"), a = el("a", "text-reset stretched-link", i.title);
  a.href = "#/item/" + i.id;
  h.append(a);
  return h;
}

function render() {
$("statLost").textContent =
  items.filter((i) => i.type === "Lost").length;

$("statFound").textContent =
  items.filter((i) => i.type === "Found").length;

$("statResolved").textContent = items.length;

  const q = $("fSearch").value.trim().toLowerCase();
  const t = $("fType").value, c = $("fCat").value, l = $("fLoc").value;
  const shown = items.filter((i) =>
    (!q || i.title.toLowerCase().includes(q)) && (!t || i.type === t) &&
    (!c || i.category === c) && (!l || i.location === l));
  $("count").textContent = shown.length ? `${shown.length} item${shown.length === 1 ? "" : "s"}` : "";
  const box = $("list");
  box.replaceChildren();
  if (!shown.length) {
    const e = el("div", "empty");
    e.append(el("i", "bi bi-search"), el("p", "mb-0", "No items match these filters. Clear the filters or post a new item."));
    box.append(e);
    return;
  }
  for (const i of shown) {
    const col = el("div", "col-sm-6 col-lg-4");
    const card = el("article", "item" + (i.status === "Resolved" ? " resolved" : ""));
    const top = el("div", "d-flex justify-content-between align-items-center");
    top.append(el("span", "tag " + i.type, i.type), el("span", "meta", fmtDate(i.eventDate)));
    const foot = el("div", "chips");
    foot.append(chip("geo-alt", i.location), chip("palette", i.color));
    if (i.status === "Resolved") foot.append(chip("check-circle", "Returned"));
    const body = el("div", "item-body");
    body.append(top, titleEl(i), el("p", "desc", i.description || ""), foot);
    card.append(visual(i, "card-visual"), body);
    col.append(card);
    box.append(col);
  }
}

function clearErrors() {
  document.querySelectorAll("#itemForm .is-invalid").forEach((e) => e.classList.remove("is-invalid"));
  $("formError").textContent = "";
}
function setError(field, msg) {
  const input = $(field);
  if (!input) { $("formError").textContent = msg; return; }
  input.classList.add("is-invalid");
  input.parentElement.querySelector(".invalid-feedback").textContent = msg;
}

function validate(d) {
  const e = {};
  if (!d.description.trim()) e.description = "Description is required.";
  if (!d.title.trim()) e.title = "Title is required.";
  if (!d.category) e.category = "Choose a category.";
  if (!d.location) e.location = "Choose a location.";
  if (!d.eventDate) {
  e.eventDate = "Date is required.";
} else {
  const parsed = new Date(d.eventDate + "T00:00:00Z");
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(d.eventDate) &&
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === d.eventDate;

  if (!valid) {
    e.eventDate = "Enter a valid date as YYYY-MM-DD.";
  } else {
    const now = new Date();
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0")
    ].join("-");

    if (d.eventDate > today)
      e.eventDate = "Date cannot be in the future.";
  }
}
  return e;
}

$("itemForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  clearErrors();
  const f = new FormData(ev.target);
  // ownerId and createdAt are not sent by the client; the API sets them.
  const d = {
    title: f.get("title"), description: f.get("description"), type: f.get("type"),
    category: f.get("category"), location: f.get("location"),
    color: f.get("color"), eventDate: f.get("eventDate"),
  };
  const errs = validate(d);
  if (Object.keys(errs).length) { Object.entries(errs).forEach(([k, m]) => setError(k, m)); return; }
  try {
    const saved = useMock
      ? { ...d, id: Date.now(), status: "Open", ownerId: "me", createdAt: new Date().toISOString() }
      : await getJson(`${apiBase}/items`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
  ...d,
  type: d.type === "Lost" ? 1 : 2
}) });
    items.unshift(normalizeItem(saved));
    const photoUploaded = window.afterSave
  ? await window.afterSave(saved)
  : true;
    bootstrap.Modal.getInstance($("itemModal")).hide();
    ev.target.reset();
    render();
    toast(photoUploaded
  ? "Item saved."
  : "Item saved, but the photo upload failed.");
  } catch (e) {
   const errors = e.body?.errors || e.body?.fieldErrors;

if (errors) {
  Object.entries(errors).forEach(([key, messages]) => {
    const field = key.charAt(0).toLowerCase() + key.slice(1);
    const message = Array.isArray(messages)
      ? messages.join(" ")
      : String(messages);

    setError(field, message);
  });
} else {
  $("formError").textContent = e.status === 401
    ? "Log in to post an item."
    : e.message;
}
  }
});

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.remove("d-none");
  setTimeout(() => t.classList.add("d-none"), 3000);
}

["fSearch", "fType", "fCat", "fLoc"].forEach((id) => $(id).addEventListener("input", render));
document.querySelectorAll("[data-post]").forEach((b) => b.addEventListener("click", () => {
  $(b.dataset.post === "Found" ? "tFound" : "tLost").checked = true;
}));
window.itemsReady = load();
