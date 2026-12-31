import { supplies, changeSupply, putAway } from "./tools.js";
import { treasures, changeTreasure } from "./adventure.js";

const storage = document.querySelector("#storage");
const stores = document.querySelector("#stores");
const chests = new WeakMap();

export function openChest(home) {
  putAway();
  if (!chests.has(home)) chests.set(home, {});
  const chest = chests.get(home);
  const gems = treasures();
  stores.replaceChildren();
  for (const [name, count] of Object.entries({ ...gems, ...supplies() })) {
    chest[name] ??= 0;
    let carried = count;
    const label = document.createElement("strong");
    const deposit = document.createElement("button");
    const take = document.createElement("button");
    function refresh() {
      label.textContent = name;
      deposit.textContent = "Talleta (" + carried + ")";
      take.textContent = "Ota (" + chest[name] + ")";
      deposit.disabled = carried === 0;
      take.disabled = chest[name] === 0;
    }
    function transfer(amount) {
      if (carried + amount < 0 || chest[name] - amount < 0) return;
      if (name in gems) changeTreasure(name, amount);
      else changeSupply(name, amount);
      carried += amount;
      chest[name] -= amount;
      refresh();
    }
    deposit.onclick = () => transfer(-1);
    take.onclick = () => transfer(1);
    refresh();
    stores.append(label, deposit, take);
  }
  storage.showModal();
}
document.querySelector("#shutChest").onclick = () => storage.close();
