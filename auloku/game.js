import "./paint.js";
import { pickHome } from "./homes.js";
import { drive, park, pour, cancelRoad } from "./vehicles.js";
import { choose } from "./cast.js";
import { fasten } from "./boards.js";
import { invite, followPlayer, startParty } from "./companions.js";
import { enter, fireplace, indoors } from "./cabin.js";
import { cameraX, follow } from "./camera.js";
import { ridingWeapons, dig, fight, mountDragon, sleep, tagPlace, travel, enterCave } from "./adventure.js";
import { currentTool, putAway, resources, placing, makeGear, useGear, wear } from "./tools.js";

const get = (selector) => document.querySelector(selector);
const world = get("main");
const start = get("#start");
const player = get("#player");
const pet = get("#pet");
const friends = document.querySelectorAll(".friends button");
start.showModal();

function place(element, x, y) {
  element.style.left = x + "%";
  element.style.top = y + "%";
}

const ride = get("#ride");
document.addEventListener("vehicle", event => {
  if (world.classList.contains("inside")) {
    status.textContent = "Autolla voi ajaa ulkona.";
    return;
  }
  mount(false);
  drive(event.detail);
});
function mount(active) {
  ride.setAttribute("aria-pressed", String(active));
  player.classList.toggle("mounted", active);
  mountDragon(active);
  if (!active && player.querySelectorAll(":scope > svg").length > 1) player.firstElementChild.remove();
}
ride.onclick = () => {
  const active = !player.classList.contains("mounted");
  park();
  mount(active);
  world.classList.remove("sinking");
  status.textContent = active ? "Lennä napauttamalla taivasta!" : "Takaisin niitylle!";
  if (currentTool() !== "Miekka" && !ridingWeapons.includes(currentTool())) putAway();
  move(world.clientWidth / 2, world.clientHeight * (active ? 0.58 : 0.82));
};

function speak(message) {
  if (!("speechSynthesis" in window)) return;
  const line = new SpeechSynthesisUtterance(message);
  line.lang = "fi-FI";
  const voice = speechSynthesis.getVoices().find(v => v.lang.startsWith("fi"));
  if (voice) line.voice = voice;
  speechSynthesis.cancel();
  speechSynthesis.speak(line);
}

let trip;
let atSummit = false;
world.addEventListener("landchange", () => { atSummit = false; });
function move(x, y, tree, pan = false) {
  atSummit = false;
  const box = player.getBoundingClientRect();
  const from = [box.left + box.width / 2, box.bottom];
  const width = world.clientWidth;
  const height = world.clientHeight;
  const flying = player.matches(".mounted, .owl:not(.driving)");
  if (!flying && !tree && !world.classList.contains("inside") && world.dataset.place !== "Luola") {
    const ground = world.dataset.place === "Kalliorotko" ? .33 : .54;
    y = Math.max(y, height * ground);
  }
  const to = [pan ? x : Math.max(box.width / 2, Math.min(x, width - box.width / 2)),
    Math.max(box.height * (player.classList.contains("mounted") ? 1.15 : 1), Math.min(y, height))];
  const points = [from];
  if (tree) points.push([to[0], tree.bottom]);
  points.push(to);
  trip?.cancel();
  const distance = points.slice(1).reduce((sum, point, i) =>
    sum + Math.hypot(point[0] - points[i][0], point[1] - points[i][1]), 0);
  const duration = matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 0 : flying ? Math.min(300, distance * 0.38) : Math.min(1800, distance * (player.classList.contains("driving") ? .72 : 1.8));
  const shift = pan ? x - Math.max(width * .42, Math.min(width * .58, x)) : 0;
  const scroll = follow(shift, duration);
  to[0] = Math.max(box.width / 2, Math.min(to[0] - scroll, width - box.width / 2));
  const frames = points.map(([left, top]) => ({
    left: left / width * 100 + "%", top: top / height * 100 + "%",
  }));
  place(player, to[0] / width * 100, to[1] / height * 100);
  followPlayer(frames, duration);
  trip = player.animate(frames, { duration, easing: "ease-in-out" });
  pet.getAnimations().forEach(motion => motion.cancel());
  pet.animate(frames, { duration: duration * 1.15, easing: "ease-in-out" });
  place(pet, to[0] / width * 100, to[1] / height * 100);
  pet.style.setProperty("--side", to[0] > width / 2 ? "-145%" : "45%");
}

function greet(friend) {
  for (const other of friends) {
    other.setAttribute("aria-expanded", String(friend === other));
  }
  if (friend) speak(friend.textContent.trim());
  get("#speech").textContent = friend?.textContent || "";
}

get("#play").onclick = () => {
  atSummit = false;
  const equipment = choose(player, pet);
  start.close();
  if (equipment === "Panssari" || equipment === "Kypärä") wear(equipment);
  else if (equipment) [...get("#tools").children].find(button => button.textContent.trim() === equipment)?.click();
  world.hidden = false;
  fitBuildings();
  startParty();
  place(player, 50, 82);
  place(pet, 50, 82);
};
start.oncancel = (event) => event.preventDefault();
get("#exit").onclick = () => {
  for (const actor of [player, pet]) {
    for (const motion of actor.getAnimations()) motion.cancel();
  }
  park();
  cancelRoad();
  mount(false);
  window.speechSynthesis?.cancel();
  status.textContent = "";
  get("#helper").hidden = true;
  greet(null);
  putAway();
  world.hidden = true;
  start.showModal();
};

const status = get("#status");
const buildings = get("#buildings");

function showIcon(item, id) {
  const icon = get("#tool").content.querySelector("svg").cloneNode(true);
  icon.querySelector("use").setAttribute("href", "#" + id);
  item.replaceChildren(icon);
}

function finishHome(item, shape) {
  item.dataset.shape = shape;
  showIcon(item, shape);
  item.firstElementChild.setAttribute("viewBox", shape === "pirtti" ? "0 0 165 100" : shape === "torni" ? "0 0 75 100" : "0 0 126 100");
  item.dataset.type = "Koti";
  item.setAttribute("aria-label", "Koti");
}

// Neighbours build on the same scrolling map as the player. Keep one
// construction schedule per country and terrain, even after a return trip.
const villages = new Map();
setInterval(() => {
  if (world.hidden || world.matches(".inside,.night,.camping") || get("dialog[open]") ||
      world.dataset.place === "Luola") return;
  const key = world.dataset.country + world.dataset.place;
  const seconds = (villages.get(key) || 0) + 1;
  const index = [8, 24, 40].indexOf(seconds);
  villages.set(key, seconds);
  if (index < 0) return;
  const home = document.createElement("button");
  home.className = "building neighbour";
  tagPlace(home);
  finishHome(home, ["pirtti", "torni", "koti"][index]);
  const builder = [...friends].find((friend, i) => i >= index && !friend.hidden)
    || [...friends].find(friend => !friend.hidden);
  if (!builder) {
    villages.set(key, seconds - 1);
    return;
  }
  builder.hidden = true;
  const owner = builder.getAttribute("aria-label");
  home.setAttribute("aria-label", owner + " · Koti");
  home.dataset.owner = owner;
  place(home, [32, -34, 144][index], [55, 64, 69][index]);
  buildings.append(home);
  const worker = builder.querySelector("svg").cloneNode(true);
  worker.classList.add("builder");
  home.append(worker);
  home.disabled = true;
  home.classList.add("underway");
  setTimeout(() => {
    builder.hidden = false;
    home.disabled = false;
    home.classList.remove("underway");
    worker.remove();
  }, 5200);
}, 1000);

function positionBuilding(item, x, y) {
  const half = item.offsetWidth / 2;
  const width = world.clientWidth;
  const height = world.clientHeight;
  const left = Math.max(half, Math.min(width - half, x));
  const controls = [get("#ride"), get("#open"), get("#baby")].map(b => b.getBoundingClientRect());
  let bottom = height;
  for (const rect of controls) {
    if (left + half > rect.left && left - half < rect.right) bottom = Math.min(bottom, rect.top - 8);
  }
  let margin = 0;
  for (const control of [get("#exit"), get("#surface")]) {
    if (control.hidden) continue;
    const rect = control.getBoundingClientRect();
    if (left + half > rect.left && left - half < rect.right) margin = Math.max(margin, rect.bottom + 8);
  }
  const top = Math.min(bottom, Math.max(item.offsetHeight + margin, y));
  place(item, (left + cameraX()) / width * 100, top / height * 100);
}

function fitBuildings() {
  if (world.hidden) return;
  for (const item of buildings.children) {
    if (item.hidden) continue;
    const rect = item.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    if (x >= 0 && x <= world.clientWidth) positionBuilding(item, x, rect.bottom);
  }
}
new ResizeObserver(fitBuildings).observe(world);
world.addEventListener("landchange", fitBuildings);
get("#surface").addEventListener("click", () => {
  const rect = player.getBoundingClientRect();
  move(rect.left + rect.width / 2, rect.bottom);
});

function boardsHere() {
  return [...buildings.querySelectorAll('[data-type="Puulaudat"]:not([hidden])')];
}

function build(tool, x, y) {
  if (!["Puulaudat", "Heinä", "Nuotio", "Roihu", "Vuode"].includes(tool)) return;
  if (tool === "Puulaudat" && boardsHere().length === 4) {
    status.textContent = "Kaikki laudat ovat paikallaan. Valitse naulat.";
    putAway();
    return;
  }
  const item = document.createElement("button");
  item.className = "building";
  item.dataset.type = tool;
  item.setAttribute("aria-label", tool);
  buildings.append(item);
  tagPlace(item);
  positionBuilding(item, x, y);
  if (tool === "Puulaudat") {
    const rect = item.getBoundingClientRect();
    const boards = boardsHere();
    const overlap = boards.some(other => {
      if (other === item) return false;
      const r = other.getBoundingClientRect();
      return Math.abs(r.x - rect.x) < rect.width * .7 && Math.abs(r.y - rect.y) < rect.height * .7;
    });
    if (overlap) {
      item.remove();
      status.textContent = "Valitse laudalle toinen paikka.";
      return;
    }
    item.append(document.createElement("span"));
    item.setAttribute("aria-label", "Lauta " + boards.length);
    if (boards.length < 4) {
      status.textContent = "Laudat " + boards.length + "/4. Aseta seuraava lauta.";
      return item;
    }
    status.textContent = "Valitse naulat ja napauta jokaista lautaa.";
  } else {
    showIcon(item, tool.toLowerCase());
  }
  putAway();
  return item;
}

let projects = 0;
let helperTimer;
function help(item) {
  const helper = get("#helper");
  const rect = item.getBoundingClientRect();
  const x = rect.left > world.clientWidth / 2 ? rect.left - 25 : rect.right + 25;
  place(helper, x / world.clientWidth * 100, rect.bottom / world.clientHeight * 100);
  helper.hidden = false;
  clearTimeout(helperTimer);
  helperTimer = setTimeout(() => { helper.hidden = true; }, 4500);
  const message = "Moi, olen Sisu! Naulasin yhden laudan avuksesi.";
  status.textContent = message;
  speak(message);
}


let sleepingBed;
function work(item, tool) {
  if (item.dataset.type === "Vuode" && tool !== "Luuta") {
    sleepingBed = item;
    item.classList.add("occupied");
    world.classList.add("camping");
    item.append(player.querySelector("svg").cloneNode(true));
    move(item.getBoundingClientRect().left + item.offsetWidth / 2, item.getBoundingClientRect().bottom);
    if (!world.classList.contains("night")) sleep();
    status.textContent = "Hyvää yötä! Napauta vuodetta herätäksesi.";
  } else if (tool === "Luuta") {
    item.remove();
    putAway();
  } else if (item.dataset.type === "Puulaudat") {
    const boards = boardsHere();
    if (!["Naulat", "Vasara", "Naulain"].includes(tool)) {
      status.textContent = "Valitse naulat tai vasara ja napauta lautoja.";
      return;
    }
    const before = boards.map(board => !!board.querySelector(".nailed"));
    const assisted = !before.some(Boolean) && boards.length > 1 &&
      tool !== "Naulain" && ++projects % 2 === 0;
    const result = fasten(before, boards.indexOf(item), assisted || tool === "Naulain" ? 2 : 1);
    boards.forEach((board, index) => {
      board.firstElementChild.classList.toggle("nailed", result.nailed[index]);
    });
    status.textContent = "Naulattu " + result.nailed.filter(Boolean).length + "/4";
    if (boards.length < 4) status.textContent += " · Lisää lautoja.";
    if (assisted) help(item);
    if (result.complete) {
      const rects = boards.map(board => board.getBoundingClientRect());
      const center = rects.reduce((sum, r) => sum + r.x + r.width / 2, 0) / boards.length;
      for (const other of boards) if (other !== item) other.remove();
      const spread = axis => Math.max(...rects.map(r => r[axis])) - Math.min(...rects.map(r => r[axis]));
      const ratio = spread("x") / Math.max(1, spread("y"));
      const shape = ratio > 1.5 ? "pirtti" : ratio < .75 ? "torni" : "koti";
      if (boards.some(piece => piece.classList.contains("steel"))) item.style.setProperty("--paint", "#95b2c2");
      finishHome(item, get("#model").value || shape);
      const bottom = Math.max(...rects.map(r => r.bottom));
      positionBuilding(item, center, bottom);
      pickHome((model, art, tint, number) => {
        const current = item.getBoundingClientRect();
        item.dataset.shape = model.shape;
        item.dataset.title = model.title;
        item.dataset.model = number;
        item.style.setProperty("--tint", tint);
        item.replaceChildren(art);
        positionBuilding(item, current.left + current.width / 2, current.bottom);
      });
      status.textContent = "Koti on valmis! Napauta sitä ja astu sisään.";
      putAway();
    }
  } else if (item.dataset.type === "Koti" && ["Saha", "Metallitangot", "Metallisaha"].includes(tool)) {
    const rect = item.getBoundingClientRect();
    if (item.classList.contains("huge")) {
      status.textContent = "Koti on jo suurimmillaan.";
      putAway();
      return;
    }
    item.classList.add(item.classList.contains("large") ? "huge" : "large");
    positionBuilding(item, rect.left + rect.width / 2, rect.bottom);
    status.textContent = "Talo laajeni!";
    putAway();
  } else if (item.dataset.type === "Koti" && tool === "Takka") {
    fireplace(item, tool);
  } else if (item.dataset.type === "Koti") {
    park();
    enter(item, move);
  }
}

const cuts = new WeakMap();
function chop(tree, x, y, tool) {
  const rect = tree.getBoundingClientRect();
  const height = (y - rect.top) / rect.height;
  const offset = x - rect.left - rect.width / 2;
  const previous = cuts.get(tree);
  const cut = previous && Math.hypot(previous.offset - offset, (previous.height - height) * rect.height) < 24
    ? previous : { height, offset, count: 0 };
  cut.count += tool === "Moottorisaha" ? 2 : 1;
  cuts.set(tree, cut);
  if (cut.count >= 4) {
    tree.classList.add("fallen");
    resources(2);
    for (let i = 0; i < 6; i++) {
      const leaf = document.createElement("span");
      leaf.textContent = "❧";
      place(leaf, (cameraX() + rect.left + rect.width / 2) / world.clientWidth * 100 + i * 4 - 10,
        rect.bottom / world.clientHeight * 100 + (i % 3) * 4);
      get("#leaves").append(leaf);
      tagPlace(leaf);
    }
    status.textContent = "Puu kaatui! Sait kaksi puuta.";
    putAway();
  } else {
    status.textContent = "Napauta samaa kohtaa vielä " +
      Math.ceil((4 - cut.count) / (tool === "Moottorisaha" ? 2 : 1)) + " kertaa.";
    tree.animate([{ rotate: "0deg" }, { rotate: "3deg" }, { rotate: "0deg" }], 150);
  }
}

function wake() {
  if (!sleepingBed) return;
  sleepingBed.classList.remove("occupied");
  sleepingBed.lastElementChild.remove();
  sleepingBed = null;
  world.classList.remove("camping");
  if (world.classList.contains("night")) sleep();
}
world.addEventListener("click", event => {
  if (!sleepingBed) return;
  wake();
  event.stopImmediatePropagation();
}, true);

const paving = document.createElement("div");
get("#roads").before(paving);
function pave(x, y) {
  const col = Math.floor((x + cameraX()) / world.clientWidth * 10);
  const row = Math.floor(y / world.clientHeight * 14);
  const cell = col + ":" + row;
  const existing = paving.querySelector('[data-cell="' + cell + '"]:not([hidden])');
  if (existing) {
    existing.remove();
    status.textContent = "Kivet poistettu.";
    return;
  }
  const slab = document.createElement("div");
  slab.className = "paving";
  slab.dataset.cell = cell;
  tagPlace(slab);
  place(slab, col * 10, row * 100 / 14);
  paving.append(slab);
  status.textContent = "Kivetys valmis! Jatka tai valitse toinen varuste.";
}

world.onclick = (event) => {
  const target = event.target;
  if (target.closest("#open, #exit, #ride, #surface, #construct, #market")) return;
  status.textContent = "";
  if (indoors(event, move)) return;
  const pit = target.closest(".pit");
  if (pit && !placing()) {
    if (currentTool() === "Betoni") {
      cancelRoad();
      pit.remove();
      status.textContent = "Kuoppa täytetty betonilla.";
      return;
    }
    if (pit.classList.contains("entrance")) {
      enterCave(pit.dataset.id);
      move(world.clientWidth * .5, world.clientHeight * .74);
      return;
    }
    if (!dig(currentTool(), event.clientX, event.clientY, pit)) {
      status.textContent = "Kaiva syvemmälle hakulla tai täytä betonilla.";
    }
    move(event.clientX, event.clientY);
    return;
  }
  if (currentTool() === "Kivetys" && !placing() && !target.closest("#west, #east, #forward")) {
    pave(event.clientX, event.clientY);
    return;
  }
  if (currentTool() === "Betoni" && !placing() && !target.closest("#west, #east, #forward")) {
    pour(event.clientX, event.clientY);
    return;
  }
  const mountainTap = target.closest(".mountain, .cave-mouth") &&
    !["Puulaudat", "Metallitangot", "Vuode", "Nuotio", "Heinä", "Roihu"].includes(currentTool()) &&
    !placing() && (!["Hakku", "Lapio", "Maapora"].includes(currentTool()) || target.closest(".cave-mouth"));
  if (target.closest("#forward") || mountainTap) {
    const cave = target.closest(".cave-mouth");
    const peak = target.closest(".mountain") || get("#forward");
    const rect = (cave || peak).getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = cave ? rect.bottom : peak.id === "forward" ? world.clientHeight * .27 : rect.top + 10;
    const high = world.dataset.place === "Kalliorotko";
    const next = high && !cave && target.closest("#forward") && atSummit;
    move(x, y, { bottom: world.clientHeight * .57 }, true);
    trip.onfinish = () => {
      if (world.hidden) return;
      if (cave) enterCave();
      else if (next) travel(1);
      else if (!high) travel(1, true);
      atSummit = !cave && !next;
      status.textContent = cave ? "Onkalo · Louhi hakulla!" : next ? world.dataset.place : "Huipulla! Tutki onkaloa.";
      if (cave || next) move(world.clientWidth * .5, world.clientHeight * .73);
    };
    return;
  }
  if (target.closest("#west, #east")) {
    world.classList.remove("sinking");
    greet(null);
    const direction = target.closest("#west") ? -1 : 1;
    travel(direction);
    move(world.clientWidth * (direction > 0 ? .28 : .72), world.clientHeight * .76);
    return;
  }

  const loose = target.closest(".gear");
  if (loose && loose.dataset.gear === "Metallitangot" &&
      ["Naulat", "Naulain", "Vasara"].includes(currentTool())) {
    const rods = [...buildings.querySelectorAll('[data-gear="Metallitangot"]:not([hidden])')];
    if (rods.length >= 4 && !boardsHere().length) {
      const pieces = [loose, ...rods.filter(r => r !== loose)].slice(0, 4);
      for (const rod of pieces) {
        rod.className = "building steel";
        delete rod.dataset.gear;
        rod.dataset.type = "Puulaudat";
        rod.setAttribute("aria-label", "Rautatanko");
        rod.replaceChildren(document.createElement("span"));
      }
      work(loose, currentTool());
      return;
    }
  }
  if (loose) return useGear(loose);
  const zombie = target.closest("#zombies button");
  if (zombie) return fight(zombie);
  const friend = target.closest(".friends button");
  let tree = target.closest(".tree");
  const tool = currentTool();
  let item = target.closest(".building");
  let x = event.clientX;
  let y = event.clientY;
  if (tree) {
    const rect = tree.getBoundingClientRect();
    const depth = (y - rect.top) / rect.height;
    const reach = depth > 0.72 ? 18 : 16 + depth * rect.width * 0.6;
    if (Math.abs(x - rect.left - rect.width / 2) > reach) tree = null;
  }
  greet(null);
  const dropGear = placing() && tool && !item && !["Puulaudat", "Vuode"].includes(tool);
  if (dropGear || (tool === "Metallitangot" && item?.dataset.type !== "Koti") || (["Pelti", "Rautalaatta"].includes(tool) && !item)) {
    const gear = makeGear(tool);
    tagPlace(gear);
    buildings.append(gear);
    positionBuilding(gear, x, y);
    status.textContent = tool === "Metallitangot" ? "Napauta kahdesti saadaksesi rautalaatan." : "Asetettu: " + tool;
    return;
  }
  world.classList.remove("sinking");
  if (player.classList.contains("mounted")) {
    move(x, y + player.offsetHeight / 2, null, true);
    return;
  }
  if (["Puulaudat", "Vuode"].includes(tool) && !item) {
    build(tool, x, y);
    move(x, y);
    return;
  }
  if (friend && !["Heinä", "Vuode", "Roihu", "Nuotio"].includes(tool)) {
    speak(friend.textContent.trim());
    invite(friend);
    return;
  }
  if (target.closest(".bog") && !player.matches(".owl:not(.driving)")) {
    world.classList.add("sinking");
    status.textContent = "Uppoat! Napauta kuivaa maata tai kutsu lohikäärme.";
    move(x, y, null, true);
    return;
  }
  if (!item && !tree && dig(tool, x, y)) {
    move(x, y);
    return;
  }
  if (["Lehtipuhallin", "Ruohonleikkuri", "Luuta"].includes(tool) && !item) {
    const reach = tool === "Luuta" ? 65 : tool === "Lehtipuhallin" ? 200 : Infinity;
    for (const leaf of get("#leaves").querySelectorAll("span:not([hidden])")) {
      const rect = leaf.getBoundingClientRect();
      if (Math.hypot(x - rect.left, y - rect.top) < reach) leaf.classList.add("cleared");
    }
    get("#leaves").querySelectorAll(".cleared").forEach(leaf => leaf.remove());
    move(x, y);
    return;
  }
  if (tree) {
    const rect = tree.getBoundingClientRect();
    const trunk = y > rect.top + rect.height * 0.72;
    if (trunk && ["Kirves", "Moottorisaha", "Saha", "Hakku"].includes(tool)) {
      chop(tree, x, y, tool);
      move(rect.left + rect.width / 2 + player.offsetWidth / 2, rect.bottom);
    } else {
      move(rect.left + rect.width / 2, trunk ? rect.bottom : rect.top + 8, trunk ? null : rect);
    }
    return;
  }
  if (item) work(item, tool);
  else item = build(tool, x, y);
  if (world.classList.contains("inside") || sleepingBed) return;
  if (item?.isConnected) {
    const rect = item.getBoundingClientRect();
    const middle = rect.left + rect.width / 2;
    x = middle + (middle > world.clientWidth / 2 ? -1 : 1) * (rect.width + player.offsetWidth) / 2;
    y = rect.bottom;
  }
  move(x, y, null, !item && !friend);
  if (!item && !friend && world.dataset.place !== "Luola") {
    trip.onfinish = () => {
      if (world.hidden || Math.abs(cameraX()) < world.clientWidth * 2) return;
      travel(Math.sign(cameraX()));
      move(world.clientWidth * .5, world.clientHeight * .74);
    };
  }
};

new ResizeObserver(() => {
  if (world.hidden || !player.offsetWidth) return;
  const box = player.getBoundingClientRect();
  const top = player.classList.contains("mounted") ? box.height * 0.15 : 0;
  if (box.left < -0.5 || box.right > world.clientWidth + 0.5 || box.top < top - 0.5) {
    move(box.left + box.width / 2, box.bottom);
  }
}).observe(player);

// A tap uses the current tool. Only a deliberate drag relocates the home.
let drag;
buildings.addEventListener("pointerdown", event => {
  const home = event.target.closest('[data-type="Koti"]');
  if (!home || !event.isPrimary || player.classList.contains("mounted")) return;
  const hero = player.getBoundingClientRect();
  move(hero.left + hero.width / 2, hero.bottom);
  const rect = home.getBoundingClientRect();
  drag = { home, id: event.pointerId, x: event.clientX, y: event.clientY,
    center: rect.left + rect.width / 2, bottom: rect.bottom };
  home.setPointerCapture(event.pointerId);
});
buildings.addEventListener("pointermove", event => {
  if (!drag || drag.id !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!drag.moving && Math.hypot(dx, dy) < 8) return;
  drag.moving = true;
  drag.home.classList.add("dragging");
  positionBuilding(drag.home, drag.center + dx, drag.bottom + dy);
});
function endDrag(event) {
  if (!drag || drag.id !== event.pointerId) return;
  drag.home.classList.remove("dragging");
  if (drag.moving) {
    status.textContent = "Koti siirretty!";
    const stopTap = e => e.stopPropagation();
    drag.home.addEventListener("click", stopTap, { once: true });
    const home = drag.home;
    setTimeout(() => home.removeEventListener("click", stopTap), 400);
  }
  drag = null;
}
buildings.addEventListener("pointerup", endDrag);
buildings.addEventListener("pointercancel", endDrag);
