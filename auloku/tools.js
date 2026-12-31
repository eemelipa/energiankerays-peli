const tools = ["Saha", "Vasara", "Kirves", "Lapio", "Hakku", "Omena", "Puulaudat", "Naulat", "Heinä", "Nuotio", "Roihu", "Maalisuti", "Graffitipullo", "Moottorisaha", "Luuta", "Lehtipuhallin", "Metallitangot", "Takka", "Kypärä", "Kilpi", "Haarniska", "Jousipyssy", "Betoni", "Auto", "Maasturi", "Kivääri", "Miekka", "Tikari", "Vuode", "Reppu", "Kivetys", "Verhot", "Tuoli", "Pöytä", "Kukka"];
const dialog = document.querySelector("#equipment");
const list = document.querySelector("#tools");
const selected = document.querySelector("output");

const materials = ["Puulaudat", "Metallitangot", "Naulat", "Vasara", "Saha", "Betoni", "Kivetys", "Rautalaatta", "Takka", "Vuode", "Pelti", "Maalisuti", "Graffitipullo", "Hakku", "Naulain", "Maapora", "Metallisaha"];
let platesInBag = 0;
function markTools() {
  const packed = document.querySelector("#player").classList.contains("packed");
  for (const item of list.children) {
    const name = item.textContent.trim();
    if (name === "Rautalaatta") {
      item.disabled = !platesInBag;
      item.dataset.count = platesInBag;
    }
    item.setAttribute("aria-pressed", String(name === currentTool() || (name === "Reppu" && packed)));
  }
}

function openTools(building) {
  markTools();
  dialog.classList.toggle("constructing", building);
  document.querySelector("#heading").textContent = building ? "Rakentaminen" : "Varusteet";
  document.querySelector("#workshop").open = building;
  document.querySelector("#drop").checked = false;
  updateMouth();
  dialog.showModal();
  dialog.scrollTop = 0;
}
document.querySelector("#open").onclick = () => openTools(false);
document.querySelector("#construct").onclick = () => openTools(true);
document.querySelector("#emptyHands").onclick = () => {
  putAway();
  dialog.close();
};
document.querySelector("#close").onclick = () => dialog.close();

export function addTool(name) {
  if ([...list.children].some(b => b.textContent.trim() === name)) return;
  const button = document.querySelector("#tool").content.firstElementChild.cloneNode(true);
  if (["Tuoli", "Pöytä", "Kukka", "Verhot"].includes(name)) button.classList.add("decor");
  if (name === "Kivetys") button.classList.add("outside");
  button.classList.toggle("material", materials.includes(name));
  button.querySelector("use").setAttribute("href", "#" + name.toLowerCase());
  button.querySelector("span").textContent = name;
  button.setAttribute("aria-pressed", "false");
  button.onclick = () => {
    if (["Betoni", "Kivetys"].includes(name) && currentTool() === name) {
      putAway();
      dialog.close();
      return;
    }
    if (!placing() && name === "Reppu") {
      const worn = document.querySelector("#player").classList.toggle("packed");
      markTools();
      document.querySelector("#status").textContent = worn ? document.querySelector("#treasure").textContent + " · " + document.querySelector("#stock").textContent : "Reppu riisuttu.";
      dialog.close();
      return;
    }
    if (!placing() && ["Auto", "Maasturi"].includes(name)) {
      dialog.close();
      document.dispatchEvent(new CustomEvent("vehicle", { detail: name }));
      return;
    }
    if (!placing() && ["Kypärä", "Panssari", "Kilpi", "Haarniska"].includes(name)) {
      wear(name);
      dialog.close();
      return;
    }
    selected.replaceChildren(button.firstElementChild.cloneNode(true), name);
    if (name === "Verhot") document.querySelector("#status").textContent = "Napauta ikkunaa ripustaaksesi verhot.";
    if (name === "Kivetys") document.querySelector("#status").textContent = "Napauta kivetyksen paikkaa. Toinen napautus poistaa kivet.";
    markTools();
    dialog.close();
  };
  list.append(button);
}

export function currentTool() {
  return selected.textContent;
}

export function equipTool(name) {
  document.querySelector("#drop").checked = false;
  const button = [...list.children].find(item => item.textContent.trim() === name);
  selected.replaceChildren(button.firstElementChild.cloneNode(true), name);
  markTools();
}

export function putAway() {
  document.querySelector("#drop").checked = false;
  selected.replaceChildren();
  markTools();
}

tools.forEach(addTool);
const recipes = document.querySelectorAll("#workshop button[data-metal], #workshop button[data-wood]");
const parts = document.querySelector("#parts");
const loads = new Map();
let lead = 0;
let balls = 0;
const makeBall = document.querySelector("#makeBall");
makeBall.onclick = () => {
  if (!lead) return;
  lead--;
  balls++;
  updateLoads();
};
parts.onchange = () => resources();

function updateLoads() {
  makeBall.disabled = !lead;
  document.querySelector("#stock").textContent = "Lyijyä " + lead + " · Tykinkuulia " + balls;
  for (const [name, cannon] of loads) {
    cannon.button.textContent = name + (cannon.ready ? " · Ladattu" : " · Lataa kuula");
    cannon.button.disabled = cannon.ready || !balls;
  }
}

function addCannon(name) {
  const button = document.createElement("button");
  const cannon = { button, ready: false };
  loads.set(name, cannon);
  document.querySelector("#loaders").append(button);
  button.onclick = () => {
    if (cannon.ready || !balls) return;
    balls--;
    cannon.ready = true;
    updateLoads();
    [...list.children].find(item => item.textContent.trim() === name).click();
  };
  updateLoads();
}

export function fireCannon(name) {
  const cannon = loads.get(name);
  if (!cannon?.ready) return false;
  cannon.ready = false;
  updateLoads();
  return true;
}
let ammo = 12;
let capacity = 12;
function ammoInfo() {
  document.querySelector("#ammo").textContent = "Luodit " + ammo + "/" + capacity;
}
ammoInfo();
export function shoot() {
  if (!ammo) return false;
  ammo--;
  resources();
  ammoInfo();
  return true;
}
let wood = 4;
export function useWood(amount) {
  if (wood < amount) {
    document.querySelector("#status").textContent = "Puu ei riitä. Kaada kuusi kirveellä tai sahalla.";
    return false;
  }
  resources(-amount);
  return true;
}
let metal = 0;
export function supplies() {
  return { Puu: wood, Metalli: metal, Lyijy: lead, Tykinkuula: balls, Rautalaatta: platesInBag };
}

export function changeSupply(name, amount) {
  if (name === "Lyijy") lead += amount;
  if (name === "Tykinkuula") balls += amount;
  if (name === "Rautalaatta") {
    platesInBag += amount;
    markTools();
  }
  resources(name === "Puu" ? amount : 0, name === "Metalli" ? amount : 0);
}

export function resources(timber = 0, ore = 0, mined = false) {
  wood += timber;
  metal += ore;
  if (mined) lead += ore;
  updateLoads();
  document.querySelector("#wood").textContent = wood;
  document.querySelector("#timberCount").textContent = "Puu " + wood;
  document.querySelector("#metal").textContent = metal;
  document.querySelector("#wallet").textContent = "Metallia " + metal;
  document.querySelector("#buyGold").disabled = metal < 3;
  document.querySelector("#buyDiamond").disabled = metal < 6;
  for (const recipe of recipes) {
    recipe.disabled = (recipe.hasAttribute("data-cannon") && parts.querySelector("input:not(:checked)") !== null) ||
      (recipe.textContent === "Luodit" && ammo === capacity) || wood < Number(recipe.dataset.wood || 0) ||
      metal < Number(recipe.dataset.metal || 0);
    recipe.title = (recipe.dataset.wood || 0) + " puuta, " +
      (recipe.dataset.metal || 0) + " metallia";
    recipe.dataset.cost = recipe.title;
  }
  return metal;
}
resources();
for (const recipe of recipes) {
  recipe.onclick = () => {
    if (recipe.disabled) return;
    resources(-Number(recipe.dataset.wood || 0), -Number(recipe.dataset.metal || 0));
    const name = recipe.textContent;
    if (name === "Luodit" || name === "Lipas") {
      if (name === "Lipas") capacity += 6;
      ammo = Math.min(capacity, ammo + 6);
      resources();
      ammoInfo();
      return;
    }
    if (name === "Miekka") {
      document.querySelector("#status").textContent = "Uusi miekka on valmis!";
      [...list.children].find(button => button.textContent.trim() === name).click();
      document.dispatchEvent(new Event("new-sword"));
    } else {
      addTool(name);
      if (recipe.hasAttribute("data-cannon")) {
        addCannon(name);
        recipe.remove();
        for (const box of parts.querySelectorAll("input")) box.checked = false;
        resources();
        document.querySelector("#loaders").scrollIntoView({ block: "nearest" });
        return;
      }
      recipe.remove();
      list.lastElementChild.click();
    }
    document.querySelector("#workshop").open = false;
  };
}

const outfits = document.querySelectorAll("#clothes button");
for (const outfit of outfits) {
  outfit.onclick = () => {
    document.querySelector("#player").dataset.outfit = outfit.dataset.outfit;
    if (outfit.dataset.outfit === "none") document.querySelector("#player").classList.remove("armored", "shielded");
    for (const other of outfits) other.setAttribute("aria-pressed", String(outfit === other));
    document.querySelector("#clothes").open = false;
    dialog.close();
  };
}

const hand = document.createElement("span");
hand.className = "hand";
hand.setAttribute("aria-hidden", "true");
function updateMouth() {
  document.querySelector("#eat").hidden = currentTool() !== "Omena" || placing();
}
document.querySelector("#drop").onchange = updateMouth;

export function showHand() {
  delete hand.dataset.find;
  updateMouth();
  if (["Maalisuti", "Graffitipullo", "Omena", "Vasara", "Hakku", "Miekka", "Tikari", "Kivääri", "Lehtipuhallin", "Jousipyssy", "Tykki", "Ukkostykki"].includes(currentTool())) {
    hand.replaceChildren(selected.querySelector("svg").cloneNode(true));
    document.querySelector("#player").append(hand);
  } else {
    hand.remove();
  }
}
new MutationObserver(showHand).observe(selected, { childList: true });

export function placing() {
  return document.querySelector("#drop").checked;
}

export function wear(name) {
  putAway();
  if (name === "Kypärä") {
    document.querySelector('[data-outfit="helmet"][aria-pressed]').click();
  } else {
    document.querySelector("#player").classList.add(name === "Kilpi" ? "shielded" : "armored");
  }
  document.querySelector("#status").textContent = name + " puettu!";
}

export function makeGear(name) {
  if (name === "Rautalaatta") platesInBag--;
  const item = document.createElement("button");
  item.className = "gear";
  item.dataset.gear = name;
  item.setAttribute("aria-label", name);
  const icon = document.querySelector("#tool").content.querySelector("svg").cloneNode(true);
  icon.querySelector("use").setAttribute("href", "#" + name.toLowerCase());
  item.append(icon);
  putAway();
  return item;
}

export function useGear(item) {
  const name = item.dataset.gear;
  const tool = currentTool();
  if (name === "Metallitangot" && (!tool || tool === name)) {
    const marked = item.classList.toggle("marked");
    if (marked) {
      document.querySelector("#status").textContent = "Napauta tankoa uudelleen, niin saat rautalaatan.";
    } else {
      item.dataset.gear = "Rautalaatta";
      item.setAttribute("aria-label", "Rautalaatta");
      item.querySelector("use").setAttribute("href", "#rautalaatta");
      putAway();
      document.querySelector("#status").textContent = "Rautalaatta valmis! Tee panssariin kuusi laattaa.";
    }
    return;
  }
  const status = document.querySelector("#status");
  if (name === "Panssari") {
    if (tool) {
      status.textContent = "Valitse tyhjät kädet ja kerää panssari.";
      return;
    }
    addTool(name);
    status.textContent = "Panssari kerätty! Pue se sahan valikosta.";
  } else if (name === "Rautalaatta" && ["Naulat", "Vasara"].includes(tool)) {
    const plates = [...item.parentElement.querySelectorAll('[data-gear="Rautalaatta"]:not([hidden])')];
    if (plates.length < 6) {
      status.textContent = "Panssariin tarvitaan 6 rautalaattaa. Paikalla " + plates.length + "/6.";
      return;
    }
    if (tool === "Naulat") {
      item.classList.add("pinned");
      const count = plates.filter(plate => plate.classList.contains("pinned")).length;
      status.textContent = count < 6 ? "Naulat " + count + "/6. Napauta eri laattoja." : "Ota vasara ja lyö naulat kiinni.";
      return;
    }
    if (!item.classList.contains("pinned")) {
      status.textContent = "Laita ensin naula laattaan.";
      return;
    }
    item.classList.add("fastened");
    const ready = plates.filter(plate => plate.classList.contains("fastened"));
    if (ready.length < 6) {
      status.textContent = "Kiinnitetty " + ready.length + "/6";
      return;
    }
    for (const other of ready) if (other !== item) other.remove();
    item.classList.remove("fastened", "pinned");
    item.dataset.gear = "Panssari";
    item.querySelector("use").setAttribute("href", "#panssari");
    item.setAttribute("aria-label", "Panssari");
    putAway();
    status.textContent = "Panssari valmis! Kerää se napauttamalla.";
    return;
  } else if (name === "Rautalaatta") {
    if (tool && tool !== "Luuta") {
      status.textContent = "Kerää laatta tyhjin käsin tai käytä nauloja ja vasaraa.";
      return;
    }
    platesInBag++;
    addTool(name);
    markTools();
    status.textContent = "Rautalaattoja repussa " + platesInBag;
  } else if (["Metallitangot", "Pelti"].includes(name) && tool === "Naulat") {
    status.textContent = "Panssariin tarvitaan kuusi rautalaattaa.";
    return;
  } else if (name === "Metallitangot" && tool === "Vasara") {
    addTool("Pelti");
    document.querySelector("#workshop [data-product=pelti]")?.remove();
    const sheet = makeGear("Pelti");
    sheet.style.cssText = item.style.cssText;
    if (item.dataset.place) sheet.dataset.place = item.dataset.place;
    if (item.dataset.country) sheet.dataset.country = item.dataset.country;
    if (item.dataset.mine) sheet.dataset.mine = item.dataset.mine;
    item.replaceWith(sheet);
    document.querySelector("#status").textContent = "Pelti on valmis!";
    return;
  } else {
    document.querySelector("#status").textContent = name + " kerätty.";
  }
  item.remove();
}

export function holdTreasure(name) {
  const icon = document.querySelector("#tool").content.querySelector("svg").cloneNode(true);
  icon.querySelector("use").setAttribute("href", "#" + name);
  hand.replaceChildren(icon);
  hand.dataset.find = name;
  document.querySelector("#player").append(hand);
}


document.querySelector("#eat").onclick = event => {
  event.stopPropagation();
  if (currentTool() !== "Omena") return;
  putAway();
  document.querySelector("#status").textContent = "Rouskis! Söit omenan.";
  document.querySelector("#player .hero").animate(
    [{ scale: 1 }, { scale: 1.08 }, { scale: 1 }], { duration: 400 });
};
