import { currentTool, placing, putAway } from "./tools.js";
import { tagPlace } from "./adventure.js";

const get = selector => document.querySelector(selector);
const world = get("main");
const palette = get("#palette");
const paints = get("#paints");
const erase = get("#erase");
const ns = "http://www.w3.org/2000/svg";
const colors = { Punainen: "#ef3052", Keltainen: "#ffd62b", Vihreä: "#27c577",
  Sininen: "#2489ff", Violetti: "#ac53ed", Musta: "#1d1b32", Valkoinen: "#ffffff" };
let color;
let drawing;
let ground;
const rooms = new WeakMap();

function choose(button) {
  world.classList.toggle("erasing", button === erase);
  for (const option of [...paints.children, erase]) {
    option.setAttribute("aria-pressed", String(option === button));
  }
  if (button !== erase) color = button.dataset.color;
}

for (const [label, value] of Object.entries(colors)) {
  const button = document.createElement("button");
  button.setAttribute("aria-label", label);
  button.style.backgroundColor = button.dataset.color = value;
  button.onclick = () => choose(button);
  paints.append(button);
  // Preserve the texture and transparency of each painted sprite.
  const filter = document.createElementNS(ns, "filter");
  filter.id = "dye-" + value.slice(1);
  filter.innerHTML = '<feFlood flood-color="' + value + '" flood-opacity=".74"/>' +
    '<feComposite in2="SourceGraphic" operator="atop"/>';
  get("body > svg defs").append(filter);
}
choose(paints.firstChild);
erase.onclick = () => choose(erase);
palette.onclick = event => event.stopPropagation();
get("#finishPaint").onclick = putAway;

function syncTool() {
  const active = !placing() && ["Maalisuti", "Graffitipullo"].includes(currentTool());
  world.classList.toggle("painting", active);
  palette.hidden = !active;
  if (active) get("#status").textContent = "";
  if (!active) {
    drawing = null;
    choose(paints.querySelector('[aria-pressed=true]') || paints.firstChild);
  }
}
new MutationObserver(syncTool).observe(get("output"), { childList: true });
get("#equipment").addEventListener("close", syncTool);
world.addEventListener("landchange", () => { ground = drawing = null; });

function layer() {
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "paintLayer");
  svg.setAttribute("viewBox", "0 0 1000 1000");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  return svg;
}

export function paintRoom(key) {
  if (!rooms.has(key)) rooms.set(key, { wall: layer(), glass: layer() });
  const { wall, glass } = rooms.get(key);
  for (const old of get("#room").querySelectorAll(".paintLayer")) old.remove();
  get("#room").prepend(wall);
  get(".window").append(glass);
}

function surface(target) {
  const object = target.closest('.tree, [data-type="Koti"], .window');
  if (object) {
    let svg = object.querySelector(":scope > .paintLayer");
    if (!svg) {
      svg = layer();
      if (object.matches(".tree")) {
        svg.setAttribute("x", -84);
        svg.setAttribute("y", -280);
        svg.setAttribute("width", 168);
        svg.setAttribute("height", 280);
      }
      object.append(svg);
    }
    return svg;
  }
  if (world.classList.contains("inside")) return get("#room > .paintLayer");
  ground ??= get(".groundArt:not([hidden]) > .paintLayer");
  if (!ground) {
    const holder = document.createElement("div");
    holder.className = "groundArt";
    tagPlace(holder);
    ground = layer();
    holder.append(ground);
    get("#track").append(holder);
  }
  return ground;
}

const controls = "#palette,#exit,#open,#ride,#construct,#market,#surface,#turn,#baby,#west,#east,#forward," +
  "#leave,#floorNav,#hatchPanel,#chest,#curtains,#party,#stairSite";
function painting(target) {
  return !palette.hidden && !target.closest(controls) &&
    !world.matches(".camping,.asleep") && !get("#room").matches(".planning:not([hidden]),.roof:not([hidden])");
}

function point(event) {
  const { svg, line, mist } = drawing;
  function coordinate(x, y) {
    const p = svg.createSVGPoint();
    p.x = x;
    p.y = y;
    return p;
  }
  const pos = coordinate(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const last = line.points.numberOfItems ? line.points.getItem(line.points.numberOfItems - 1) : null;
  if (last && Math.hypot(last.x - pos.x, last.y - pos.y) < 1) return;
  line.points.appendItem(pos);
  if (!last) line.points.appendItem(coordinate(pos.x + .01, pos.y));
  if (mist) {
    const matrix = svg.getScreenCTM();
    for (let i = 0; i < 6; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * 10;
      mist.points.appendItem(coordinate(pos.x + Math.cos(angle) * r / matrix.a,
        pos.y + Math.sin(angle) * r / matrix.d));
    }
  }
}

world.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0 || !painting(event.target)) return;
  event.stopPropagation();
  const target = event.target;
  const object = target.closest('.tree, [data-type="Koti"], .window');
  const svg = surface(target);
  if (world.classList.contains("erasing")) {
    const stroke = target.closest(".mark");
    if (stroke) stroke.remove();
    else if (object) {
      object.style.removeProperty("--dye");
      svg.style.removeProperty("background");
    }
    return;
  }
  const spray = currentTool() === "Graffitipullo";
  if (!spray && object) {
    if (object.matches(".window")) {
      svg.style.background = color;
      get("#status").textContent = "Maalin läpi ei näe! Pyyhekumi puhdistaa ikkunan.";
    } else object.style.setProperty("--dye", "url(#dye-" + color.slice(1) + ")");
    return;
  }
  const mark = document.createElementNS(ns, "g");
  mark.setAttribute("class", "mark");
  mark.setAttribute("stroke", color);
  const line = document.createElementNS(ns, "polyline");
  line.setAttribute("stroke-width", spray ? 9 : 26);
  mark.append(line);
  const mist = spray ? line.cloneNode() : null;
  if (mist) {
    mist.setAttribute("class", "mist");
    mark.append(mist);
  }
  svg.append(mark);
  drawing = { id: event.pointerId, svg, line, mist };
  world.setPointerCapture(event.pointerId);
  point(event);
}, true);
world.addEventListener("pointermove", e => {
  if (drawing?.id === e.pointerId) point(e);
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  world.addEventListener(type, e => {
    if (drawing?.id === e.pointerId) drawing = null;
  });
}
world.addEventListener("click", event => {
  if (painting(event.target)) event.stopImmediatePropagation();
}, true);
