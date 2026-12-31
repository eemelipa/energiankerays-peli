const version = "energia-9";
const files = [
  "./",
  "./index.html",
  "./game.js",
  "./render.js",
  "./icon.png",
  "./game.webmanifest",
  "./pelit/",
  "./pelit/index.html",
  "./pelit/pelit.webmanifest",
  "./auloku/",
  "./auloku/adventure.js",
  "./auloku/boards.js",
  "./auloku/cabin.js",
  "./auloku/camera.js",
  "./auloku/cast.js",
  "./auloku/cellar.js",
  "./auloku/companions.js",
  "./auloku/game.js",
  "./auloku/hahmot.png",
  "./auloku/hahmot.svg",
  "./auloku/homes.js",
  "./auloku/housing.js",
  "./auloku/index.html",
  "./auloku/niitty.svg",
  "./auloku/paint.js",
  "./auloku/selat.png",
  "./auloku/stairs.js",
  "./auloku/style.css",
  "./auloku/talot.png",
  "./auloku/temperature.js",
  "./auloku/tools.js",
  "./auloku/tupa.png",
  "./auloku/vehicles.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(version).then((cache) => cache.addAll(files)));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("energia-") && key !== version)
            .map((key) => caches.delete(key)),
        ),
      ),
  );
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches
      .open(version)
      .then(
        async (cache) =>
          (await cache.match(event.request)) || fetch(event.request),
      ),
  );
});
