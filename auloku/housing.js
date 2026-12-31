export const models = [
  { title: "Omakotitalo", shape: "koti", limit: 2, cellar: true },
  { title: "Talo", shape: "pirtti", limit: 9, cellar: true },
  { title: "Torni", shape: "torni", limit: 14 },
  { title: "Kartano", shape: "pirtti", limit: 6, cellar: true },
  { title: "Linna", shape: "pirtti", limit: 12, cellar: true },
  { title: "Majakka", shape: "torni", limit: 20 },
];

export function houseModel(home) {
  return models.find(model => model.title === home.dataset.title)
    || models.find(model => model.shape === home.dataset.shape) || models[1];
}
