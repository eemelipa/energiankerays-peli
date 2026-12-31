const world = document.querySelector("main");
const room = document.querySelector("#room");
const display = document.querySelector("#temperature");
const climates = { Niitty: 19, Kalliorotko: 9, Lumikenttä: -12, Aavikko: 36, Suo: 14, Luola: 8, Kaupunki: 21 };

function measure() {
  let degrees = climates[world.dataset.place] ?? 19;
  if (world.classList.contains("night") && world.dataset.place !== "Luola") degrees -= 7;
  if (world.classList.contains("inside") && !room.classList.contains("roof")) {
    const cellar = room.classList.contains("cellar");
    const fire = room.querySelector(".stove") || (!room.classList.contains("upstairs") && Number(room.dataset.fire));
    const open = !cellar && room.querySelector('.window[aria-pressed="true"]');
    const indoor = (cellar ? 8 : 20) + (fire ? 4 : 0);
    degrees = open ? Math.round((degrees + indoor * 2) / 3) : indoor;
    if (world.classList.contains("warming")) degrees += 3;
  }
  display.textContent = "🌡 " + degrees + " °C";
}
const observer = new MutationObserver(measure);
observer.observe(world, { attributes: true, attributeFilter: ["class", "data-place"] });
observer.observe(room, { attributes: true, attributeFilter: ["class", "data-fire", "aria-pressed"], childList: true, subtree: true });
measure();
