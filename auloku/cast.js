const names = ["Latti", "Tervahammas", "Pitkäkynsi", "Huhu", "Myrsky", "Roihu", "Lumi", "Kalmo",
  "Hopeasusi", "Ruuvi", "Otso", "Kettu", "Tuisku", "Vasara", "Kauko", "Huurre"];
const gear = ["", "Kypärä", "Panssari", "Saha", "Miekka", "Hakku", "Vasara", "Tikari"];
const get = selector => document.querySelector(selector);
const namespace = "http://www.w3.org/2000/svg";

// One sprite sheet is shared by the picker, companions, player and encounters.
const defs = get("body > svg defs");
for (let i = 0; i < names.length; i++) {
  const symbol = document.createElementNS(namespace, "symbol");
  symbol.id = "actor-" + i;
  symbol.setAttribute("viewBox", "0 0 100 100");
  symbol.setAttribute("overflow", "hidden");
  const x = -(i % 4) * 100;
  const y = -Math.floor(i / 4) * 100;
  symbol.innerHTML = '<image href="hahmot.png" width="400" height="400" x="' + x + '" y="' + y + '"/>';
  const back = symbol.cloneNode(true);
  back.id = "back-" + i;
  back.querySelector("image").setAttribute("href", "selat.png");
  defs.append(back);
  if (i === 4) {
    symbol.innerHTML += '<path fill="#fff3cd" stroke="#67472d" stroke-width=".45" d="M50 24Q49 30 53 35L52 24ZM55 24L54 35Q58 30 57 24Z"/>';
  }
  defs.append(symbol);
}

export function sprite(index) {
  const svg = document.createElementNS(namespace, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.innerHTML = '<use href="#actor-' + index + '"/>';
  return svg;
}

for (const use of document.querySelectorAll('use[href^="#actor-"]')) {
  use.parentElement.setAttribute("viewBox", "0 0 100 100");
}

const heroes = get("#heroes");
const badge = get("#badge");
const color = get("#color");
const page = get("#page");
const number = get("#number");
const total = 1000;
let selected = 4;
let pet = 3;

export function variant(i) {
  const kind = i % names.length;
  const equipment = gear[Math.floor(i / names.length) % gear.length];
  const hue = Math.floor(i / (names.length * gear.length)) * 40;
  return { kind, equipment, hue };
}

function render() {
  heroes.replaceChildren();
  const start = Math.floor(selected / 10) * 10;
  page.value = start / 10 + 1;
  number.value = selected + 1;
  for (let i = start; i < start + 10; i++) {
    const { kind, equipment, hue } = variant(i);
    const button = document.createElement("button");
    button.setAttribute("aria-pressed", String(selected === i));
    button.style.setProperty("--hue", (hue + Number(color.value) * 18) + "deg");
    button.dataset.mark = badge.value;
    button.append(sprite(kind), names[kind]);
    const caption = document.createElement("small");
    caption.textContent = "#" + (i + 1) + (equipment ? " · " + equipment : "");
    button.append(caption);
    if (equipment) {
      const icon = get("#tool").content.querySelector("svg").cloneNode(true);
      icon.querySelector("use").setAttribute("href", "#" + equipment.toLowerCase());
      icon.classList.add("loadout");
      button.append(icon);
    }
    button.onclick = () => select(i);
    heroes.append(button);
  }
}
function select(index) {
  selected = Math.min(total - 1, Math.max(0, Math.round(index)));
  render();
}
get("#previous").onclick = () => select((selected + total - 10) % total);
get("#next").onclick = () => select((selected + 10) % total);
page.oninput = () => select((page.value - 1) * 10);
number.onchange = () => select(Number(number.value) - 1);
for (const mark of ["", "★", "♥", "♦", "☀", "☾", "⚡", "✿", "♛", "♫"]) {
  badge.add(new Option(mark || "Ei mitään", mark));
}
color.oninput = badge.onchange = render;
render();

for (const index of [0, 3, 4, 6, 15]) {
  const button = document.createElement("button");
  button.append(sprite(index), names[index]);
  button.setAttribute("aria-pressed", String(index === pet));
  button.onclick = () => {
    pet = index;
    for (const other of get("#pets").children) other.setAttribute("aria-pressed", String(other === button));
  };
  get("#pets").append(button);
}

export function choose(player, companion) {
  const { kind, equipment, hue } = variant(selected);
  player.classList.remove("armored", "shielded", "packed", "back");
  get("#turn").setAttribute("aria-pressed", "false");
  player.dataset.outfit = "none";
  for (const outfit of document.querySelectorAll("#clothes button")) {
    outfit.setAttribute("aria-pressed", String(outfit.dataset.outfit === "none"));
  }
  player.classList.toggle("dragon", kind === 4 || kind === 5);
  player.classList.toggle("owl", kind === 3 || kind === 6);
  companion.classList.toggle("owl", pet === 3 || pet === 6);
  const shield = document.createElement("span");
  shield.className = "shield";
  shield.setAttribute("aria-hidden", "true");
  const hero = sprite(kind);
  hero.classList.add("hero");
  player.replaceChildren(hero, shield);
  if (player.matches(".dragon,.owl")) animateWings(hero, kind);
  for (const id of ["haarniska", "reppu"]) {
    const layer = document.createElement("span");
    layer.className = id;
    layer.innerHTML = '<svg aria-hidden="true" viewBox="0 0 100 100"><use href="#' + id + '"/></svg>';
    player.append(layer);
  }
  player.style.setProperty("--hue", (hue + Number(color.value) * 18) + "deg");
  player.dataset.mark = badge.value;
  const petArt = sprite(pet);
  if ([3, 4, 6].includes(pet)) animateWings(petArt, pet);
  companion.replaceChildren(petArt);
  return equipment;
}

export function animateWings(svg, kind) {
  const owl = kind === 3 || kind === 6;
  const ref = svg.querySelector("use").getAttribute("href");
  if (owl) {
    const color = kind === 3 ? "#805738" : "#cbd2de";
    const tip = kind === 3 ? "#392821" : "#8894a5";
    for (const flip of ["", "translate(100 0) scale(-1 1)"]) {
      const group = document.createElementNS(namespace, "g");
      group.setAttribute("transform", flip);
      group.innerHTML = '<g class="feathers" fill="' + color + '" stroke="' + tip + '" stroke-width="1.5">' +
        '<path d="M32 44Q13 24 -13 21L-32 19Q-20 38 -7 49L16 64L34 68Z"/>' +
        '<path d="M-25 28L7 43M-16 40L14 51M-4 51L19 58" fill="none"/></g>';
      svg.prepend(group);
    }
    return;
  }
  // Divide each wing at the shoulder so the head and tail remain still.
  svg.innerHTML = '<use class="wing-left" href="' + ref + '"/><use class="wing-right" href="' + ref +
    '"/><use class="wing-body" href="' + ref + '"/>';
}

get("#turn").onclick = event => {
  event.stopPropagation();
  const player = get("#player");
  const back = player.classList.toggle("back");
  get("#turn").setAttribute("aria-pressed", String(back));
  for (const use of player.querySelectorAll(":scope > svg use")) {
    const ref = use.getAttribute("href");
    use.setAttribute("href", ref.replace(/^#(actor|back)-/, back ? "#back-" : "#actor-"));
  }
  get("#status").textContent = back ? "Selkäpuoli" : "Etupuoli";
};
