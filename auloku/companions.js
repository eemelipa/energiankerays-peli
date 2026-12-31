const party = document.querySelector("#party");
const player = document.querySelector("#player");
const status = document.querySelector("#status");
const world = document.querySelector("main");

function join(image, name, original) {
  const member = document.createElement("button");
  member.setAttribute("aria-label", name);
  member.append(image.cloneNode(true));
  if (original) original.hidden = true;
  else {
    member.classList.add("young", "egg");
    member.setAttribute("aria-label", "Lohikäärmeen muna");
    member.querySelector("use").setAttribute("href", "#muna");
    setTimeout(() => {
      member.replaceChildren(image.cloneNode(true));
      member.classList.remove("egg");
      member.setAttribute("aria-label", name);
      if (!world.hidden) status.textContent = "Poikanen kuoriutui!";
    }, 3500);
  }
  member.onclick = event => {
    event.stopPropagation();
    if (member.classList.contains("egg")) return;
    if (original) {
      original.hidden = false;
      original.setAttribute("aria-expanded", "false");
      member.remove();
      status.textContent = name + " palasi kotiin.";
    } else {
      const position = member.dataset.perch;
      const previous = party.querySelector('[data-perch="head"]');
      if (previous && previous !== member) delete previous.dataset.perch;
      if (!position) {
        member.dataset.perch = "head";
        status.textContent = "Poikanen kiipesi päähäsi!";
      } else if (position === "head") {
        const other = party.querySelector('[data-perch="side"]');
        if (other) delete other.dataset.perch;
        member.dataset.perch = "side";
        status.textContent = "Poikanen vaihtoi puolta.";
      } else {
        delete member.dataset.perch;
        status.textContent = "Poikanen seuraa sinua!";
      }
    }
  };
  party.append(member);
  if (!original) member.dataset.perch = "";
}

export function invite(friend) {
  const name = friend.getAttribute("aria-label");
  join(friend.querySelector("svg"), name, friend);
  status.textContent = friend.textContent.trim() + " Lähden mukaasi!";
}

document.querySelector("#baby").onclick = event => {
  event.stopPropagation();
  const baby = document.querySelector("#baby svg");
  join(baby, "Poikanen");
  const count = party.querySelectorAll(".young").length;
  document.querySelector("#baby span").textContent = count;
  party.classList.toggle("flock", count > 10);
  party.style.setProperty("--spacing", Math.min(15, 135 / Math.ceil(Math.sqrt(count))) + "%");
  status.textContent = "Muna! Pian kuoriutuu poikanen.";
};

export function followPlayer(frames, duration) {
  party.getAnimations().forEach(motion => motion.cancel());
  party.style.left = frames.at(-1).left;
  party.style.top = frames.at(-1).top;
  party.animate(frames, { duration: duration * 1.25, easing: "ease-in-out" });
  party.classList.toggle("left", parseFloat(party.style.left) > 50);
}

export function startParty() {
  party.getAnimations().forEach(motion => motion.cancel());
  party.style.left = "50%";
  party.style.top = "82%";
  party.classList.remove("left");
  world.classList.remove("sinking");
}

new ResizeObserver(() => {
  party.style.setProperty("--hero-height", player.offsetHeight + "px");
}).observe(player);
