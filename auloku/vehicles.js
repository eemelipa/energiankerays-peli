import { cameraX } from "./camera.js";
import { tagPlace } from "./adventure.js";
import { putAway } from "./tools.js";

const world = document.querySelector("main");
const player = document.querySelector("#player");
const status = document.querySelector("#status");
const roads = document.createElement("div");
roads.id = "roads";
document.querySelector("#track").querySelector(".tiles").after(roads);
let start;

function vehicle(type) {
  const car = document.createElement("span");
  car.className = "car";
  car.dataset.model = type;
  car.innerHTML = '<svg aria-hidden="true" viewBox="0 0 100 100"><use href="#' + type.toLowerCase() + '"/></svg>';
  return car;
}

export function park() {
  player.querySelector(".car")?.remove();
  player.classList.remove("driving");
}

export function drive(type) {
  const onFoot = player.querySelector(".car")?.dataset.model !== type;
  park();
  if (onFoot) {
    player.classList.add("driving");
    player.append(vehicle(type));
    status.textContent = "Napauta määränpäätä. Valitse auto uudestaan noustaksesi pois.";
  } else status.textContent = "Jatketaan jalan!";
  putAway();
}

export function cancelRoad() {
  start?.remove();
  start = null;
}
world.addEventListener("landchange", cancelRoad);
document.querySelector("#open").addEventListener("click", cancelRoad);
document.querySelector("#construct").addEventListener("click", cancelRoad);

export function pour(x, y) {
  const left = (cameraX() + x) / world.clientWidth * 100;
  const top = y / world.clientHeight * 100;
  if (!start) {
    start = document.createElement("div");
    start.className = "road-start";
    start.style.left = left + "%";
    start.style.top = top + "%";
    roads.append(start);
    status.textContent = "Napauta tien toista päätä.";
    return;
  }
  const x1 = parseFloat(start.style.left);
  const y1 = parseFloat(start.style.top);
  if (Math.hypot(left - x1, top - y1) < 10) {
    status.textContent = "Jatka tietä kauemmas.";
    return;
  }
  const road = document.createElement("div");
  road.className = "road";
  tagPlace(road);
  road.style.left = Math.min(x1, left) + "%";
  road.style.top = Math.min(y1, top) + "%";
  road.style.width = Math.abs(left - x1) + "%";
  road.style.height = Math.abs(top - y1) + "%";
  const downhill = (left - x1) * (top - y1) >= 0;
  const line = downhill ? "M0 0L100 100" : "M0 100L100 0";
  road.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none">' +
    ['#655f56', '#afaead', '#fff4bd'].map((stroke, i) =>
      '<path d="' + line + '" stroke="' + stroke + '" stroke-width="' + [44, 38, 3][i] +
      '" stroke-linecap="round" vector-effect="non-scaling-stroke" ' +
      (i === 2 ? 'stroke-dasharray="14 12"' : '') + '/>').join("") + '</svg>';
  for (const [i, type] of ["Auto", "Maasturi"].entries()) {
    const car = vehicle(type);
    const friend = document.querySelectorAll(".friends svg")[i].cloneNode(true);
    car.prepend(friend);
    road.append(car);
    car.animate([
      { left: "0%", top: downhill ? "0%" : "100%" },
      { left: "100%", top: downhill ? "100%" : "0%" },
    ], { duration: 5400, delay: -i * 5400, direction: "alternate", iterations: Infinity });
  }
  roads.append(road);
  cancelRoad();
  status.textContent = "Tie on valmis! Jatka uudesta kohdasta tai valitse toinen varuste.";
}
