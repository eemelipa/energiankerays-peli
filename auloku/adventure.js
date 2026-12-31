import { sprite, animateWings } from "./cast.js";
import { cameraX, loadMap, follow } from "./camera.js";
import { currentTool, putAway, resources, shoot, fireCannon, showHand, holdTreasure } from "./tools.js";

const get = selector => document.querySelector(selector);
const world = get("main");
const player = get("#player");
const status = get("#status");
const enemies = get("#zombies");
const lands = ["Niitty", "Kalliorotko", "Lumikenttä", "Aavikko", "Suo"];
let area = 0;
let underground = false;
let mine = "";
let nextMine = 0;
let returnX = 0;
let town = false;
let night = false;
let elapsed = 0;
let sharp = false;
let edge = 6;
let flights = 0;
const depths = new Map();
let gold = 0;
let diamonds = 0;

export function tagPlace(item) {
  item.dataset.place = world.dataset.place;
  item.dataset.country = world.dataset.country;
  item.dataset.mine = underground ? mine : "";
}

function landscape() {
  const name = underground ? "Luola" : town ? "Kaupunki" : lands[area];
  world.dataset.place = name;
  world.dataset.country = get("#country").value;
  loadMap(name, world.dataset.country);
  const birds = get("#birds");
  birds.replaceChildren();
  if (["Niitty", "Suo", "Lumikenttä"].includes(name)) {
    birds.append(sprite(name === "Lumikenttä" ? 6 : 3), sprite(6));
  }
  for (const object of world.querySelectorAll("[data-place]:not(main)")) {
    object.hidden = object.dataset.place !== name || object.dataset.country !== world.dataset.country ||
      (object.dataset.mine || "") !== (underground ? mine : "");
  }
  get("#surface").hidden = !underground;
  get("#helper").hidden = true;
  status.textContent = name;
  get("#market").hidden = !town || underground;
  get("#visit").disabled = town || underground;
  if (town) resources();
  world.dispatchEvent(new Event("landchange"));
}
landscape();
get("#country").onchange = () => {
  town = underground = false;
  area = [0, 2, 1, 3][get("#country").selectedIndex];
  putAway();
  landscape();
  status.textContent = world.dataset.country + " · " + lands[area];
  get("#equipment").close();
};

export function treasures() {
  return { Kulta: gold, Timantti: diamonds };
}

export function changeTreasure(name, amount) {
  if (name === "Kulta") gold += amount;
  else diamonds += amount;
  showFinds();
}

function showFinds() {
  get("#treasure").textContent = "Kultaa " + gold + " · Timantteja " + diamonds;
  get("#finds").hidden = false;
  get("#finds").textContent = "🪙 " + gold + "  💎 " + diamonds;
}

get("#visit").onclick = () => {
  town = true;
  putAway();
  get("#equipment").close();
  landscape();
  showFinds();
};
get("#returnLand").onclick = () => {
  town = false;
  putAway();
  landscape();
};
function buy(price, name) {
  if (resources() < price) return;
  resources(0, -price);
  if (name === "kulta") gold++;
  else diamonds++;
  holdTreasure(name);
  showFinds();
  status.textContent = name === "kulta" ? "Ostit kultaa!" : "Ostit timantin!";
}
get("#buyGold").onclick = () => buy(3, "kulta");
get("#buyDiamond").onclick = () => buy(6, "timantti");

export function enterCave(id = "kallio") {
  returnX = cameraX() / world.clientWidth;
  mine = id;
  underground = true;
  landscape();
}

export function travel(direction, mountain = false) {
  town = false;
  area = mountain ? lands.indexOf("Kalliorotko") : (area + direction + lands.length) % lands.length;
  landscape();
}

export function dig(tool, x, y, pit) {
  if (!["Hakku", "Maapora", "Lapio"].includes(tool)) return false;
  showHand();
  showFinds();
  if (!pit) {
    pit = document.createElement("button");
    pit.className = "pit";
    pit.setAttribute("aria-label", "Kuoppa");
    pit.dataset.id = String(++nextMine);
    tagPlace(pit);
    pit.style.left = (cameraX() + x) / world.clientWidth * 100 + "%";
    pit.style.top = y / world.clientHeight * 100 + "%";
    get("#track").append(pit);
  }
  const hits = Number(pit.dataset.hits || 0) + (tool === "Maapora" ? 3 : 1);
  pit.dataset.hits = hits;
  if (underground) {
    const amount = tool === "Maapora" ? 3 : 1;
    const metal = resources(0, amount, true);
    let find = "Metallia " + metal;
    for (let i = 0; i < amount; i++) {
      const depth = (depths.get(mine) || 0) + 1;
      depths.set(mine, depth);
      if (depth % 12 === 0) {
        diamonds++;
        holdTreasure("timantti");
        find = "Löysit timantin!";
      } else if (depth % 5 === 0) {
        gold++;
        holdTreasure("kulta");
        find = "Löysit kultaa!";
      }
    }
    showFinds();
    status.textContent = depths.get(mine) + " m · " + find;
  } else if (hits >= 3) {
    pit.classList.add("entrance");
    pit.setAttribute("aria-label", "Oma kaivos");
    enterCave(pit.dataset.id);
    status.textContent = "Louhi metallia napauttamalla kalliota.";
  } else {
    status.textContent = "Kaiva vielä " + (3 - hits) + " kertaa.";
  }
  return true;
}
get("#surface").onclick = () => {
  underground = false;
  landscape();
  follow(returnX * world.clientWidth, 0);
  putAway();
};

export function sunrise() {
  elapsed = 0;
  night = false;
  world.classList.remove("night");
  enemies.replaceChildren();
  status.textContent = "Hyvää huomenta!";
}

function sunset() {
  night = true;
  world.classList.add("night");
  status.textContent = "Yö saapuu! Valitse miekka tai nuku vuoteessa.";
  for (const x of [22, 50, 78]) spawnEnemy(x, x === 78);
}

function spawnEnemy(x, orc) {
  const zombie = document.createElement("button");
  zombie.setAttribute("aria-label", orc ? "Örkki" : "Zombi");
  zombie.style.left = (x + cameraX() / world.clientWidth * 100) + "%";
  zombie.style.top = (x === 50 ? 68 : 55 + Math.random() * 25) + "%";
  zombie.append(sprite(orc ? 2 : 7));
  enemies.append(zombie);
}
setInterval(() => {
  if (world.hidden || get("dialog[open]")) return;
  elapsed++;
  if (night && elapsed > 92) {
    approach();
    if (elapsed % 3 === 0 && elapsed < 135) {
      if (enemies.childElementCount >= 10) enemies.firstElementChild.remove();
      spawnEnemy(elapsed % 2 ? 10 : 90, elapsed % 9 === 0);
    }
  }
  if (elapsed === 90) sunset();
  if (elapsed >= 135) sunrise();
}, 1000);

export const ridingWeapons = ["Tikari", "Jousipyssy", "Kivääri"];
const meleeReach = .41;
export function fight(zombie) {
  const name = zombie.getAttribute("aria-label");
  const weapon = currentTool();
  if (player.classList.contains("mounted") && !ridingWeapons.includes(weapon)) {
    status.textContent = "Valitse selässä tikari, jousipyssy tai kivääri.";
    return;
  }
  if (["Tykki", "Ukkostykki"].includes(weapon) && !fireCannon(weapon)) {
    status.textContent = "Lataa tykki R-valikossa.";
    return;
  }
  if (weapon === "Kivääri" && !shoot()) {
    status.textContent = "Luodit loppuivat. Valmista lisää R-valikossa.";
    return;
  }
  if (["Kivääri", "Tykki", "Ukkostykki", "Jousipyssy"].includes(weapon) ||
      (weapon === "Tikari" && player.classList.contains("mounted"))) {
    const shot = document.createElement("div");
    shot.className = "shot";
    shot.textContent = weapon === "Tikari" ? "🗡️" : weapon === "Jousipyssy" ? "➳" : "✦";
    const from = player.getBoundingClientRect();
    const to = zombie.getBoundingClientRect();
    world.append(shot);
    shot.animate([from, to].map(rect => ({
      left: rect.left + rect.width / 2 + "px", top: rect.top + rect.height / 2 + "px"
    })), { duration: 230 }).onfinish = () => shot.remove();
    if (weapon === "Ukkostykki") {
      for (const other of [...enemies.children]) {
        const rect = other.getBoundingClientRect();
        if (Math.hypot(rect.left - to.left, rect.top - to.top) < 120) other.remove();
      }
    }
    zombie.remove();
    status.textContent = "Osuma! " + name + " katosi.";
    return;
  }
  const dagger = currentTool() === "Tikari";
  if (!dagger && currentTool() !== "Miekka") {
    status.textContent = "Valitse miekka, tikari tai kivääri.";
    return;
  }
  if (player.classList.contains("mounted") || player.classList.contains("driving")) {
    status.textContent = "Nouse ensin kyydistä.";
    return;
  }
  const hero = player.getBoundingClientRect();
  const foe = zombie.getBoundingClientRect();
  const distance = Math.hypot(hero.left + hero.width / 2 - foe.left - foe.width / 2,
    hero.top + hero.height / 2 - foe.top - foe.height / 2);
  if (distance > (hero.width + foe.width) * (dagger ? .38 : meleeReach)) {
    status.textContent = "Mene lähemmäs vihollista!";
    return;
  }
  if (!dagger && !edge) {
    status.textContent = "Miekka tylsyi. Hankaa sitä lohikäärmeen siipeen.";
    return;
  }
  if (!dagger) edge--;
  if ((!dagger && sharp) || zombie.classList.contains("hit")) {
    zombie.remove();
    status.textContent = enemies.childElementCount ? name + " pakeni!" : "Kaikki viholliset pakenivat!";
  } else {
    zombie.classList.add("hit");
    status.textContent = "Iske vielä kerran!";
  }
  if (!dagger && !edge) status.textContent += " Teroita miekka siipeen.";
}

export function sleep() {
  if (night) sunrise();
  else {
    elapsed = 90;
    sunset();
  }
}

export function mountDragon(active) {
  const babies = get("#hatchlings");
  babies.hidden = !active || ++flights % 2 !== 0;
  if (!active) return;
  const mount = sprite(4);
  if (player.classList.contains("back")) mount.querySelector("use").setAttribute("href", "#back-4");
  animateWings(mount, 4);
  player.prepend(mount);
  babies.replaceChildren(sprite(15), sprite(15));
}

document.addEventListener("new-sword", () => { sharp = false; edge = 6; });
let stroke;
let rubbed = false;
world.addEventListener("pointerdown", event => {
  stroke = null;
  rubbed = false;
  if (currentTool() !== "Miekka" || !player.classList.contains("mounted")) return;
  const rect = player.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  if (x < 0 || x > 1 || (x > 0.34 && x < 0.66) || y < 0.1 || y > 0.65) return;
  stroke = { x: event.clientX, direction: 0 };
  world.setPointerCapture(event.pointerId);
});
world.addEventListener("pointermove", event => {
  if (!stroke) return;
  const delta = event.clientX - stroke.x;
  if (Math.abs(delta) < 16) return;
  if (stroke.direction && Math.sign(delta) !== stroke.direction) {
    sharp = true;
    edge = 6;
    status.textContent = "Miekka on terävä! Yksi isku riittää.";
  } else if (!sharp) {
    status.textContent = "Hankaa takaisin!";
  }
  rubbed = true;
  stroke.direction = Math.sign(delta);
  stroke.x = event.clientX;
});
world.addEventListener("pointerup", () => { stroke = null; });
world.addEventListener("pointercancel", () => { stroke = null; });

let nextHelper = 0;
function defend(zombie, distance, reach) {
  const members = get("#party").querySelectorAll("button:not(.egg)");
  if (!members.length || distance > reach || world.classList.contains("camping")) return false;
  const helper = members[nextHelper++ % members.length];
  const from = helper.getBoundingClientRect();
  const to = zombie.getBoundingClientRect();
  helper.animate([
    { translate: "0 0" },
    { translate: (to.x - from.x) + "px " + (to.y - from.y) + "px" },
    { translate: "0 0" }
  ], { duration: 460 });
  status.textContent = helper.classList.contains("young")
    ? "Poikanen puraisi vihollista!" : helper.getAttribute("aria-label") + " torjui vihollisen!";
  zombie.remove();
  return true;
}

function approach() {
  if (world.classList.contains("inside") || world.classList.contains("camping")) return;
  if (player.classList.contains("mounted")) return;
  const hero = player.getBoundingClientRect();
  for (const zombie of [...enemies.children]) {
    const rect = zombie.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const dx = hero.left + hero.width / 2 - x;
    const dy = hero.top + hero.height / 2 - y;
    const distance = Math.hypot(dx, dy);
    if (defend(zombie, distance, (hero.width + rect.width) * .81)) continue;
    if (distance <= (hero.width + rect.width) * meleeReach) {
      zombie.remove();
      status.textContent = player.matches(".armored, .shielded") ? "Varuste torjui vihollisen!" : zombie.getAttribute("aria-label") + " puraisi ja katosi. Sinulle ei käynyt kuinkaan!";
    } else {
      const speed = Math.min(1, Math.min(world.clientWidth, world.clientHeight) * .035 / distance);
      zombie.style.left = (cameraX() + x + dx * speed) / world.clientWidth * 100 + "%";
      zombie.style.top = (y + dy * speed) / world.clientHeight * 100 + "%";
    }
  }
}
world.addEventListener("click", event => {
  if (rubbed) {
    event.stopImmediatePropagation();
    rubbed = false;
  }
}, true);
