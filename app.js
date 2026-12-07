// Product Price Calculator – formulas follow Price_Calculation_Internal_2.xlsx
// Landed price = Invoice - Invoice x (Total % x 90%) - (Total Taka x 90%)   (90% = fixed after-tax factor)
const DEFAULTS = { mts:1.5, value:1.15, rprs:3, toc:1.5, base:1, trip:1.25, excl:0, addMts:1, shortPct:0, dhamPct:0, shortTk:0, dhamTk:0,
  regional:{ water:2, putty:1.5, ext:1, spd:1.25 } };
const TAX = 90;                                   // fixed after-tax factor (%)
const REGIONAL = { water:"Water Sealer", putty:"Wall Putty", ext:"Exterior Sealer", spd:"SPD" };
const SCHEMES = [
  ["mts","MTS","Only MTS products","pct"], ["value","Value","All products","pct"],
  ["rprs","RPRS","Only for Credit dealers","pct"], ["toc","TOC","Only for Credit dealers","pct"],
  ["base","Base Scheme","1–20 Dec","pct"], ["trip","Foreign Trip","Sept–Jan 2026","pct"], ["excl","Exclusivity","","pct"],
  ["addMts","Additional MTS","Only on APE and WeatherCoat","pct"], ["regional","Regional Scheme","","pct"],
  ["shortPct","Short booster (%)","","pct"], ["dhamPct","Dhamaka (%)","","pct"],
  ["shortTk","Short booster (Taka)","","tk"], ["dhamTk","Dhamaka (Taka)","","tk"] ];
const S = JSON.parse(JSON.stringify(DEFAULTS));
const O = { addMts: null, regional: null };       // typed values for products where the scheme defaults to 0
let invEdited = false;
const $ = (id) => document.getElementById(id);
const fm = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const tk = (n, d = 0) => "৳ " + fm(n, d);
const tkv = (n) => "৳ " + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
const packTxt = (p) => p.toFixed(3).replace(/0$/, "");
const NAMES = [...new Set(PRICES.map((r) => r[1]))];

const isApeWc = (n) => /\bAPE\b|\bW\/C\b|Weather ?Coat/i.test(n);
const regionalOf = (n) => /Water Sealer/i.test(n) ? "water" : /Wall Putty/i.test(n) ? "putty" : /W\/C Ext\. Sealer/i.test(n) ? "ext" : /^SPD/i.test(n) ? "spd" : null;
const cash = () => document.querySelector("input[name=pay]:checked").value === "cash";
const curRow = () => { const v = $("pack").value; return v === "" ? null : PRICES[Number(v)] || null; };
const locked = (k) => (k === "rprs" || k === "toc") && cash();
const applies = (k, row) => k === "addMts" ? !!row && isApeWc(row[1]) : k === "regional" ? !!row && !!regionalOf(row[1]) : true;
// effective value of a scheme for the current product (Additional MTS / Regional default to 0 but stay editable)
function eff(k, row) {
  if (locked(k)) return 0;
  if (k === "addMts") return applies(k, row) ? S.addMts : O.addMts ?? 0;
  if (k === "regional") return applies(k, row) ? S.regional[regionalOf(row[1])] : O.regional ?? 0;
  return S[k];
}

function buildSchemes() {
  $("sch").innerHTML = SCHEMES.map(([k, name, note, t]) => `<tr><td>${name}</td>
    <td><input class="sv" id="s-${k}" data-k="${k}" type="number" step="any" min="0"> <span class="note">${t === "tk" ? "Taka" : "%"}</span></td>
    <td><span class="note" id="n-${k}">${note}</span><span class="na" id="w-${k}"></span></td></tr>`).join("");
}

function syncSchemes() {
  const row = curRow();
  SCHEMES.forEach(([k]) => {
    const el = $("s-" + k), w = $("w-" + k), lk = locked(k);
    el.disabled = lk;
    w.className = lk ? "na" : "hint";
    w.textContent = lk ? "Cash dealer – fixed at 0" : !applies(k, row) ? "Default 0 for this product – you can still enter a value" : "";
    if (document.activeElement !== el) el.value = eff(k, row);
  });
  const reg = row && regionalOf(row[1]);
  $("n-regional").textContent = Object.entries(REGIONAL).map(([c, n]) => `${n} ${S.regional[c]}%`).join(" · ") + (reg ? ` — applying: ${REGIONAL[reg]}` : "");
}

function calc() {
  syncSchemes();
  const row = curRow(), pay = cash() ? 5 : 4;
  if (row && !invEdited) $("inv").value = row[pay];
  if (!row && !invEdited) $("inv").value = 0;
  const inv = Number($("inv").value) || 0, f = TAX / 100;
  let pct = 0, taka = 0;
  SCHEMES.forEach(([k, , , t]) => { const v = Number(eff(k, row)) || 0; if (t === "tk") taka += v; else pct += v; });
  const landed = inv - inv * (pct / 100) * f - taka * f;
  $("mrp").textContent = "MRP " + tk(row ? row[3] : 0) + (row && invEdited && Number($("inv").value) !== row[pay] ? ` · list price ${tk(row[pay])}` : "");
  if (!inv) { $("ben").textContent = tk(0, 2); $("landed").textContent = tk(0, 2); $("benpct").textContent = "0.00% + " + tk(0, 2); $("brk").textContent = ""; return; }
  $("landed").textContent = tk(landed, 2); $("ben").textContent = tk(inv - landed, 2);
  $("benpct").textContent = `${fm(pct * f, 2)}% + ${tk(taka * f, 2)}`;
  $("brk").textContent = `${tk(inv)} − ${fm(pct, 2)}% × ${TAX}% (after tax) − ${tkv(taka)} × ${TAX}% (after tax) = ${tk(landed, 2)}`;
}

function fillPacks(sel) {
  const name = $("prod").value.trim().toLowerCase(), opts = [];
  PRICES.forEach((r, i) => { if (r[1].toLowerCase() === name) opts.push(`<option value="${i}">${packTxt(r[2])}</option>`); });
  $("pack").innerHTML = opts.length ? opts.join("") : "<option value=''>Select a product first</option>";
  $("prod").classList.toggle("bad", $("prod").value.trim() !== "" && !opts.length);
  if (sel !== undefined) $("pack").value = sel;
}
function newSelection() { invEdited = false; O.addMts = null; O.regional = null; }

function renderList() {
  const q = $("search").value.trim().toLowerCase(), out = [];
  PRICES.forEach((r, i) => { if (!q || (r[1] + " " + r[0] + " " + packTxt(r[2])).toLowerCase().includes(q)) out.push(i); });
  $("count").textContent = `${out.length} of ${PRICES.length} items`;
  $("plist").innerHTML = out.map((i) => { const r = PRICES[i]; return `<tr><td>${r[1]} <span class="note">${r[0]}</span></td>
    <td class="r" data-l="Pack size">${packTxt(r[2])}</td><td class="r" data-l="MRP">${fm(r[3])}</td><td class="r" data-l="Credit">${fm(r[4])}</td><td class="r" data-l="Cash">${fm(r[5])}</td>
    <td class="go"><button class="use" data-i="${i}">Use</button></td></tr>`; }).join("") || `<tr><td colspan="6" class="empty">No product found.</td></tr>`;
}

document.addEventListener("DOMContentLoaded", () => {
  buildSchemes(); renderList(); fillPacks(); calc();
  const CODE = {}; PRICES.forEach((r) => (CODE[r[1]] = r[0]));
  let act = -1; const sug = $("sug");
  function showSug() {
    const q = $("prod").value.trim().toLowerCase();
    const m = NAMES.filter((n) => !q || n.toLowerCase().includes(q) || CODE[n].toLowerCase().includes(q)).slice(0, 40);
    act = -1; sug.innerHTML = m.map((n) => `<li data-n="${NAMES.indexOf(n)}">${n} <small>${CODE[n]}</small></li>`).join("") || "<li class='none'>No product found</li>";
    sug.hidden = false;
  }
  function choose(n) { $("prod").value = n; sug.hidden = true; newSelection(); fillPacks(); calc(); $("prod").blur(); }
  $("prod").addEventListener("input", () => { newSelection(); fillPacks(); calc(); showSug(); });
  $("prod").addEventListener("focus", showSug);
  $("prod").addEventListener("keydown", (e) => {
    const li = [...sug.querySelectorAll("li[data-n]")];
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); act = (act + (e.key === "ArrowDown" ? 1 : -1) + li.length) % li.length; li.forEach((x, i) => x.classList.toggle("on", i === act)); li[act] && li[act].scrollIntoView({ block: "nearest" }); }
    else if (e.key === "Enter" && li.length) { e.preventDefault(); choose(NAMES[li[act < 0 ? 0 : act].dataset.n]); }
    else if (e.key === "Escape") sug.hidden = true;
  });
  sug.addEventListener("pointerdown", (e) => { const li = e.target.closest("li[data-n]"); if (!li) return; e.preventDefault(); choose(NAMES[li.dataset.n]); });
  document.addEventListener("pointerdown", (e) => { if (!e.target.closest(".combo")) sug.hidden = true; });
  $("pack").addEventListener("change", () => { invEdited = false; calc(); });
  document.querySelectorAll("input[name=pay]").forEach((e) => e.addEventListener("change", () => { invEdited = false; calc(); }));
  $("inv").addEventListener("input", () => { invEdited = true; calc(); });
  $("sch").addEventListener("input", (e) => {
    const k = e.target.dataset.k; if (!k) return; const v = parseFloat(e.target.value) || 0, row = curRow();
    if (k === "regional") { if (applies(k, row)) S.regional[regionalOf(row[1])] = v; else O.regional = v; }
    else if (k === "addMts") { if (applies(k, row)) S.addMts = v; else O.addMts = v; }
    else S[k] = v;
    calc();
  });
  $("reset").addEventListener("click", () => { Object.assign(S, JSON.parse(JSON.stringify(DEFAULTS))); O.addMts = null; O.regional = null; invEdited = false; calc(); });
  $("search").addEventListener("input", renderList);
  $("plist").addEventListener("click", (e) => {
    const b = e.target.closest(".use"); if (!b) return; const i = Number(b.dataset.i);
    $("prod").value = PRICES[i][1]; sug.hidden = true; newSelection(); fillPacks(i); calc(); $("calc").scrollIntoView({ behavior: "smooth" });
  });
});
