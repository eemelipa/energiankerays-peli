const world = document.querySelector("main");
const track = document.querySelector("#track");
track.append(document.querySelector("#zombies"));
track.querySelector("#buildings").before(document.querySelector(".friends"));
const forest = [...document.querySelectorAll(".tree")];
const maps = new Map();
const limit = 20;
let motion;

// The track is one viewport wide. Objects beyond its edges use the same
// percentage coordinates as the starting meadow, even after rotation.
export function cameraX() {
  return -track.getBoundingClientRect().left;
}

export function follow(delta, duration) {
  const width = world.clientWidth;
  const from = cameraX() / width;
  const to = Math.max(-limit, Math.min(limit, from + delta / width));
  const transform = x => "translateX(" + (-100 * x) + "%)";
  motion?.cancel();
  track.style.transform = transform(to);
  motion = track.animate([from, to].map(x => ({ transform: transform(x) })),
    { duration, easing: "ease-in-out" });
  return (to - from) * width;
}

export function loadMap(name, country) {
  const key = country + name;
  motion?.cancel();
  track.style.transform = "";
  if (!maps.has(key)) {
    const tiles = document.createElement("div");
    tiles.className = "tiles";
    for (let i = -limit; i <= limit; i++) {
      const tile = document.createElement("div");
      tile.className = "tile";
      tile.style.left = i * 100 + "%";
      const ridge = document.createElement("div");
      ridge.className = "ridge";
      tile.append(ridge);
      if (name === "Kaupunki") {
        for (const [j, id] of ["torni", "pirtti", "koti", "torni"].entries()) {
          const house = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          house.setAttribute("viewBox", id === "torni" ? "0 0 75 100" : id === "koti" ? "0 0 126 100" : "0 0 165 100");
          house.setAttribute("preserveAspectRatio", "xMidYMax meet");
          house.innerHTML = '<use href="#' + id + '"/>';
          house.style.left = j * 25 + "%";
          house.style.filter = "hue-rotate(" + j * 75 + "deg)";
          ridge.append(house);
        }
      } else if (name !== "Luola") {
        const mountain = document.createElement("button");
        mountain.className = "mountain";
        mountain.setAttribute("aria-label", "Kiipeä vuorelle");
        tile.append(mountain);
        if (name === "Kalliorotko") {
          for (const side of ["west-peak", "east-peak"]) {
            const peak = mountain.cloneNode(true);
            peak.classList.add(side);
            tile.append(peak);
          }
        }
        if (name === "Kalliorotko") {
          const cave = document.createElement("button");
          cave.className = "cave-mouth";
          cave.setAttribute("aria-label", "Mene onkaloon");
          tile.append(cave);
        }
      }
      if (["Niitty", "Suo", "Lumikenttä"].includes(name)) {
        for (const [j, source] of forest.entries()) {
          const tree = source.cloneNode(true);
          if (i) tree.style.left = [16, 50, 81][j] + Math.sin(i * 5 + j) * 9 + "%";
          tile.append(tree);
        }
      }
      if (name === "Suo") {
        const bog = document.createElement("div");
        bog.className = "bog";
        tile.append(bog);
      }
      if (i) {
        const rock = document.createElement("div");
        rock.className = "rock";
        rock.style.left = 45 + 28 * Math.sin(i) + "%";
        rock.style.bottom = 5 + 13 * Math.abs(Math.sin(i)) + "%";
        tile.append(rock);
      }
      tiles.append(tile);
    }
    maps.set(key, tiles);
  }
  track.querySelector(".tiles")?.remove();
  track.prepend(maps.get(key));
}
forest.forEach(tree => tree.remove());
