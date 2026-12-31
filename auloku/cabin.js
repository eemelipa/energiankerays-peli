import { paintRoom } from "./paint.js";
import { openChest } from "./cellar.js";
import "./temperature.js";
import { startFloors, useStairs } from "./stairs.js";
import { currentTool, putAway, makeGear, placing, useGear } from "./tools.js";
import { sleep } from "./adventure.js";

const world = document.querySelector("main");
const room = document.querySelector("#room");
const hearth = document.querySelector("#hearth");
const status = document.querySelector("#status");
let house;
let floorKey;
const furniture = document.querySelector("#furniture");
const dust = document.querySelector("#dust");
let sleeping = null;
const contents = new WeakMap();
const windowButton = room.querySelector(".window");
const curtains = room.querySelector("#curtains");
const rug = room.querySelector(".rug");

function updateRoom() {
  const upstairs = floorKey !== house;
  room.classList.toggle("upstairs", upstairs);
  room.dataset.fire = house.dataset.fire || "0";
  const state = floorKey.dataset.curtains;
  windowButton.dataset.curtains = state || "none";
  curtains.textContent = !state ? "Tee verhot" : state === "closed" ? "Avaa verhot" : "Sulje verhot";
  windowButton.setAttribute("aria-pressed", String(floorKey.dataset.open === "yes"));
  rug.setAttribute("aria-pressed", String(floorKey.dataset.rug !== "away"));
  rug.textContent = floorKey.dataset.rug === "away" ? "+ Matto" : "";
}

function extraFire(event) {
  const fire = makeGear("Takka");
  fire.classList.add("stove");
  fire.dataset.size = "1";
  fire.style.left = Math.max(14, Math.min(82, event.clientX / world.clientWidth * 100)) + "%";
  fire.style.top = Math.max(36, Math.min(92, event.clientY / world.clientHeight * 100)) + "%";
  contents.get(floorKey).items.append(fire);
  status.textContent = "Uusi takka on valmis!";
}

function tendFire(fire, tool, move) {
  const mainFire = fire === hearth;
  const size = Number(mainFire ? house.dataset.fire || 0 : fire.dataset.size);
  if (!size) {
    fireplace(house, tool);
  } else if (tool === "Hakku" || tool === "Vasara") {
    if (mainFire) {
      if (size === 1) {
        delete house.dataset.fire;
        house.querySelector(".fireplace").remove();
      } else house.dataset.fire = size - 1;
    } else if (size === 1) fire.remove();
    else fire.dataset.size = size - 1;
    status.textContent = size === 1 ? "Takka purettu." : "Takka pieneni.";
    putAway();
  } else if (tool === "Saha") {
    if (mainFire) fireplace(house, tool);
    else {
      fire.dataset.size = Math.min(3, size + 1);
      status.textContent = size === 3 ? "Takka on jo suurimmillaan." : "Takka kasvoi!";
      putAway();
    }
  } else {
    const rect = fire.getBoundingClientRect();
    move(rect.left > world.clientWidth / 2 ? rect.left - 15 : rect.right + 15, rect.bottom + 12);
    world.classList.add("warming");
    status.textContent = "Ihana lämmin takka!";
  }
  updateRoom();
}

function furnish(home) {
  if (!contents.has(home)) {
    const floor = document.createElement("div");
    for (let i = 0; i < 7; i++) {
      const leaf = document.createElement("span");
      leaf.textContent = "❧";
      leaf.style.left = 10 + i * 11 + "%";
      leaf.style.top = 71 + (i % 3) * 7 + "%";
      floor.append(leaf);
    }
    contents.set(home, { floor, items: document.createElement("div") });
  }
  const { floor, items } = contents.get(home);
  dust.replaceChildren(floor);
  furniture.replaceChildren(items);
  paintRoom(home);
}


export function fireplace(home, tool) {
  let icon = home.querySelector(".fireplace");
  if (tool === "Takka" && !icon) {
    icon = hearth.querySelector("svg").cloneNode(true);
    icon.classList.add("fireplace");
    home.append(icon);
    home.dataset.fire = "1";
    status.textContent = "Takka on valmis!";
  } else if (tool === "Saha" && icon) {
    const size = Number(home.dataset.fire);
    home.dataset.fire = Math.min(3, size + 1);
    status.textContent = size === 3 ? "Takka on jo suurimmillaan." : "Takka kasvoi!";
  } else {
    status.textContent = icon ? "Valitse saha suurentaaksesi takkaa." : "Valitse varusteista takka.";
    return;
  }
  putAway();
}

export function enter(home, move) {
  house = home;
  startFloors(home);
  floorKey = home;
  furnish(home);
  room.hidden = false;
  world.classList.add("inside");
  updateRoom();
  room.style.setProperty("--wall", home.style.getPropertyValue("--paint") || "#b97040");
  putAway();
  move(world.clientWidth * .5, world.clientHeight * .84);
  status.textContent = "Tervetuloa kotiin!";
}

export function indoors(event, move) {
  if (!house) return false;
  const target = event.target;
  const tool = currentTool();
  const bed = target.closest("#room-bed, .extra-bed");
  const asleep = sleeping && sleeping === bed;
  sleeping?.classList.remove("covered");
  sleeping = null;
  world.classList.remove("asleep", "warming");
  if (target.closest("#leave")) {
    room.hidden = true;
    world.classList.remove("inside");
    const rect = house.getBoundingClientRect();
    house = null;
    putAway();
    move(rect.left + rect.width / 2, rect.bottom);
  } else if (target.closest("#chest")) {
    openChest(house);
  } else if (useStairs(event, move, key => {
    floorKey = key;
    furnish(key);
    updateRoom();
  })) {
    return true;
  } else if (target.closest("#curtains") || (tool === "Verhot" && target.closest(".window"))) {
    const state = floorKey.dataset.curtains;
    floorKey.dataset.curtains = state === "open" ? "closed" : "open";
    if (tool === "Verhot") putAway();
    updateRoom();
    status.textContent = !state ? "Verhot ovat valmiit!" : state === "open" ? "Verhot kiinni." : "Verhot auki.";
  } else if (target.closest(".window")) {
    floorKey.dataset.open = floorKey.dataset.open === "yes" ? "no" : "yes";
    updateRoom();
    status.textContent = floorKey.dataset.open === "yes" ? "Ikkuna on auki." : "Ikkuna suljettu.";
  } else if (target.closest("#hearth, .stove")) {
    tendFire(target.closest("#hearth, .stove"), tool, move);
  } else if (target.closest(".gear") && !bed) {
    useGear(target.closest(".gear"));
  } else if (!bed && tool && tool !== "Takka" && (tool === "Vuode" || placing() || ["Metallitangot", "Pelti", "Rautalaatta", "Tuoli", "Pöytä", "Kukka"].includes(tool))) {
    const item = makeGear(tool);
    if (tool === "Vuode") item.classList.add("extra-bed");
    item.style.left = Math.max(10, Math.min(87, event.clientX / world.clientWidth * 100)) + "%";
    item.style.top = Math.max(32, Math.min(95, event.clientY / world.clientHeight * 100)) + "%";
    contents.get(floorKey).items.append(item);
  } else if (bed && tool === "Luuta" && bed.classList.contains("extra-bed")) {
    bed.remove();
    putAway();
  } else if (bed) {
    if (!asleep) {
      const rect = bed.getBoundingClientRect();
      move(rect.left + rect.width * .6, rect.top + rect.height * .64);
      sleeping = bed;
      bed.classList.add("covered");
      world.classList.add("asleep");
      if (!world.classList.contains("night")) sleep();
      status.textContent = "Hyvää yötä! Herää napauttamalla sänkyä.";
    } else {
      if (world.classList.contains("night")) sleep();
      move(world.clientWidth * .5, world.clientHeight * .84);
    }
  } else if (tool === "Takka") {
    extraFire(event);
  } else if (["Lehtipuhallin", "Luuta"].includes(tool)) {
    for (const leaf of dust.querySelectorAll("span")) {
      leaf.animate([{ transform: "translateX(0)" }, { transform: "translateX(110vw) rotate(360deg)" }],
        { duration: 650, easing: "ease-in" }).onfinish = () => leaf.remove();
    }
    status.textContent = "Lattia on puhdas!";
    putAway();
  } else if (target.closest(".rug")) {
    floorKey.dataset.rug = floorKey.dataset.rug === "away" ? "back" : "away";
    updateRoom();
  } else {
    move(event.clientX, Math.max(event.clientY, world.clientHeight * .67));
  }
  return true;
}
