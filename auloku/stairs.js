import { houseModel } from "./housing.js";
import { putAway, equipTool, useWood } from "./tools.js";

const room = document.querySelector("#room");
const status = document.querySelector("#status");
const stairs = document.querySelector("#stairs");
const site = document.querySelector("#stairSite");
const down = document.querySelector("#down");
const roof = document.querySelector("#roof");
const levels = new WeakMap();
const hatch = document.querySelector("#hatch");
const panel = document.querySelector("#hatchPanel");
const cover = document.querySelector("#hatchCover");
const lock = document.querySelector("#lock");
const showLock = document.querySelector("#showLock");
let collapsed;
let model;
let floors;
let cellar;
let level;
let onRoof;
let planning;

export function startFloors(home) {
  if (!levels.has(home)) levels.set(home, [{ key: home }]);
  floors = levels.get(home);
  model = houseModel(home);
  cellar = false;
  level = 0;
  onRoof = planning = collapsed = false;
  render();
}

function render() {
  const { opening } = floors[level];
  const built = opening?.built;
  const top = level === floors.length - 1;
  room.classList.toggle("roof", onRoof);
  room.classList.toggle("planning", planning);
  room.classList.toggle("cellar", cellar);
  room.querySelector("#floorName").textContent = onRoof ? "Katto" : cellar ? "Kellari" : (level + 1) + "/" + model.limit + ". kerros";
  hatch.hidden = !model.cellar || onRoof || level !== 0 || planning;
  const ground = floors[0];
  showLock.hidden = hatch.hidden || cellar || !ground.cellar;
  panel.hidden = showLock.hidden || collapsed;
  showLock.textContent = (ground.locked ? "🔒 " : "🔓 ") + (collapsed ? "Näytä lukko" : "Piilota lukko");
  showLock.setAttribute("aria-expanded", String(!panel.hidden));
  document.querySelector("#chest").hidden = !cellar;
  hatch.disabled = !cellar && !!ground.locked;
  hatch.textContent = cellar ? "↑ Luukusta ylös" : !ground.cellar ? "Tee kellariluukku · 1 puu"
    : ground.locked ? "🔒 Lukossa" : "↓ Kellariin";
  cover.disabled = !!ground.locked;
  cover.textContent = ground.open ? "Sulje luukku" : "Avaa luukku";
  panel.classList.toggle("open", !!ground.open);
  lock.textContent = ground.locked ? "🔒 Avaa lukko" : "🔓 Lukitse";
  lock.setAttribute("aria-pressed", String(!!ground.locked));
  down.hidden = !onRoof && level === 0;
  down.textContent = "↓ " + (onRoof ? level + 1 : level) + ". kerros";
  roof.hidden = cellar || onRoof || !top || (!built && level + 1 < model.limit);
  stairs.hidden = cellar || onRoof || level + 1 >= model.limit;
  stairs.textContent = built ? (top ? "+ Uusi kerros" : "↑ " + (level + 2) + ". kerros")
    : planning || opening ? "Peru portaat" : "Rakenna portaat · 2 puuta";
  site.hidden = cellar || onRoof || !opening;
  if (!opening) return;
  site.style.left = opening.x + "%";
  site.style.top = opening.y + "%";
  site.dataset.stage = built ? "built" : opening.hits;
  site.setAttribute("aria-label", built ? "Portaat ylös" : opening.hits === 3 ? "Rakenna portaat aukkoon" : "Hakkaa lattiaa");
}

function freeSpot(event) {
  const x = event.clientX;
  const y = event.clientY;
  const w = room.clientWidth;
  const h = room.clientHeight;
  if (x < .13 * w || x > .87 * w || y < .63 * h || y > .88 * h) return false;
  const half = Math.max(24, Math.min(w, h) * .075);
  for (const obstacle of document.querySelectorAll("#room .gear, #room-bed, #hearth, .rug, #baby, #open")) {
    const rect = obstacle.getBoundingClientRect();
    if (rect.width && x + half > rect.left && x - half < rect.right &&
        y + half > rect.top && y - half < rect.bottom) return false;
  }
  return true;
}

export function useStairs(event, move, changeFloor) {
  const target = event.target;
  const floor = floors[level];
  const opening = floor.opening;
  if (target.closest("#showLock")) {
    collapsed = !collapsed;
    render();
    return true;
  }
  if (target.closest("#lock, #hatchCover")) {
    if (target.closest("#lock")) {
      floor.locked = !floor.locked;
      floor.open = false;
      status.textContent = floor.locked ? "Luukku on lukossa." : "Lukko avattu.";
    } else {
      floor.open = !floor.open;
      status.textContent = floor.open ? "Luukku on auki." : "Luukku on kiinni.";
    }
    render();
    return true;
  }
  if (target.closest("#hatch")) {
    if (!floor.cellar) {
      if (!useWood(1)) return true;
      floor.cellar = document.createElement("div");
      status.textContent = "Kellari valmis! Avaa luukku.";
      render();
      return true;
    }
    collapsed = false;
    floor.open = true;
    cellar = !cellar;
  } else if (cellar) {
    return false;
  } else if (target.closest("#down")) {
    if (!onRoof) level--;
    onRoof = false;
  } else if (target.closest("#roof")) {
    onRoof = true;
  } else if (onRoof) {
    move(event.clientX, Math.max(event.clientY, room.clientHeight * .64));
    return true;
  } else if (target.closest("#stairs") && !opening?.built) {
    planning = !planning && !opening;
    delete floor.opening;
    putAway();
    status.textContent = planning ? "Valitse vapaa lattia. Siirrä matto tarvittaessa." : "Rakentaminen peruttu.";
    render();
    return true;
  } else if (planning) {
    if (target.closest(".rug") && !room.querySelector(".rug").matches("[aria-pressed=false]")) return false;
    if (!freeSpot(event)) {
      status.textContent = "Valitse tyhjä kohta lattian vihreältä alueelta.";
      return true;
    }
    floor.opening = { x: event.clientX / room.clientWidth * 100, y: event.clientY / room.clientHeight * 100, hits: 0 };
    planning = false;
    const side = event.clientX > room.clientWidth / 2 ? -1 : 1;
    move(event.clientX + side * Math.min(room.clientWidth, room.clientHeight) * .19, event.clientY + 24);
    equipTool("Hakku");
    status.textContent = "Hakkaa merkkiä kolme kertaa.";
    render();
    return true;
  } else if (target.closest("#stairSite") && !opening.built) {
    if (opening.hits < 3) {
      equipTool("Hakku");
      opening.hits++;
      status.textContent = "Isku " + opening.hits + "/3";
      if (opening.hits === 3) {
        equipTool("Vasara");
        status.textContent = "Aukko valmis! Napauta sitä rakentaaksesi portaat.";
      }
    } else {
      if (!useWood(2)) return true;
      opening.built = true;
      putAway();
      status.textContent = "Portaat valmiit! Valitse uusi kerros tai katto.";
    }
    render();
    return true;
  } else if (target.closest("#stairs, #stairSite")) {
    if (level + 1 >= model.limit) return true;
    level++;
    if (!floors[level]) floors.push({ key: document.createElement("div") });
  } else return false;

  planning = false;
  putAway();
  render();
  changeFloor(cellar ? floor.cellar : floors[level].key);
  move(room.clientWidth * .5, room.clientHeight * (onRoof || target.closest("#hatch") ? .78 : .61));
  status.textContent = target.closest("#hatch") && !cellar ? "Paina Sulje luukku." : onRoof ? "Katolla!" : cellar ? "Kellari" : (level + 1) + ". kerros" + (level + 1 === model.limit ? " · Ylin kerros" : "");
  return true;
}
