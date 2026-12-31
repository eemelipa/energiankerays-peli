import { models } from "./housing.js";
const gallery = document.querySelector("#homes");
const grid = document.querySelector("#models");
const gardens = ["", "kukka", "pihapuu", "aita"];
let page = 0;
let apply;

function preview(index) {
  const shape = index % models.length;
  const garden = gardens[Math.floor(index / 30)];
  const width = [126, 165, 75, 182, 190, 75][shape];
  const art = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  art.setAttribute("viewBox", "0 0 " + width + " 100");
  art.setAttribute("aria-hidden", "true");
  function add(id, x, y, w, h) {
    const use = document.createElementNS(art.namespaceURI, "use");
    use.setAttribute("href", "#" + id);
    use.setAttribute("x", x);
    use.setAttribute("y", y);
    use.setAttribute("width", w);
    use.setAttribute("height", h);
    art.append(use);
  }
  if (shape === 3) {
    add("pirtti", 0, 4, width, 96);
    add("koti", 35, 0, 112, 100);
  } else if (shape === 4) {
    add("pirtti", 24, 23, 142, 77);
    for (const x of [0, 129]) add("torni", x, 0, 61, 100);
  } else if (shape === 5) add("majakka", 0, 0, width, 100);
  else add(models[shape].shape, 0, 0, width, 100);
  if (garden) {
    for (const x of [0, width - 25]) {
      add(garden, 0, 0, 100, 100);
      art.lastChild.setAttribute("transform", "translate(" + x + " 73) scale(.26)");
    }
  }
  return art;
}

function render() {
  grid.replaceChildren();
  document.querySelector("#range").textContent = (page * 10 + 1) + "–" + (page * 10 + 10) + " / 100";
  for (let i = page * 10; i < page * 10 + 10; i++) {
    const button = document.createElement("button");
    const art = preview(i);
    const tint = Math.floor(i / models.length) % 5 * 72 + "deg";
    art.style.filter = "hue-rotate(" + tint + ")";
    const model = models[i % models.length];
    const label = document.createElement("small");
    label.textContent = model.limit + " krs" + (model.cellar ? " + kellari" : "");
    button.append(art, model.title + " " + (i + 1), label);
    button.onclick = () => {
      art.style.removeProperty("filter");
      apply(model, art, tint, i + 1);
      gallery.close();
    };
    grid.append(button);
  }
}
document.querySelector("#backTen").onclick = () => { page = (page + 9) % 10; render(); };
document.querySelector("#aheadTen").onclick = () => { page = (page + 1) % 10; render(); };
document.querySelector("#keep").onclick = () => gallery.close();
gallery.onclose = () => { apply = null; };

export function pickHome(callback) {
  apply = callback;
  page = 0;
  render();
  gallery.showModal();
}
