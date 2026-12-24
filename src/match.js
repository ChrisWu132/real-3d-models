// Finds the best model for plain words like "floor lamp". The last word is the
// thing itself and must match; earlier words (floor, wooden, potted) refine.
const SAME = [
  ["sofa", "couch", "settee"], ["lamp", "light", "lighting"], ["plant", "houseplant"], ["trash", "bin", "garbage"], ["tv", "television"],
  ["rug", "carpet"], ["cupboard", "cabinet"], ["bookshelf", "bookcase", "shelf", "shelves"], ["laptop", "computer", "notebook"], ["phone", "telephone", "payphone", "smartphone"],
  ["crate", "box"], ["rock", "stone", "boulder"], ["gun", "pistol", "rifle"], ["knife", "dagger"], ["picture", "painting"], ["frame", "painting"],
  ["wooden", "wood"], ["fridge", "refrigerator"], ["stove", "oven", "cooker"], ["ball", "football", "baseball"], ["pillow", "cushion"], ["bush", "shrub"],
  ["street", "road"], ["controller", "gamepad"], ["ship", "boat"], ["barrel", "keg"], ["nightstand", "bedside"], ["potted", "pot", "houseplant"], ["mug", "cup"],
  ["sword", "estoc", "katana", "saber", "sabre"], ["candlestick", "candleholder"], ["bicycle", "bike"], ["motorcycle", "motorbike"],
  ["gravestone", "tombstone", "headstone"], ["headphone", "headset"],
];
const one = (w) => w.replace(/ies$/, "y").replace(/(ch|sh|x)es$/, "$1").replace(/([^s])s$/, "$1");
const split = (s) => String(s).toLowerCase().replace(/\barm chair/g, "armchair").replace(/\bcandle holder/g, "candleholder").replace(/\bstreet lantern|\blamp ?post/g, "street lamp").replace(/([a-z])(\d)/g, "$1 $2").split(/[^a-z0-9]+/).filter((w) => w && !/^\d+$/.test(w)).map(one);
const STOP = new Set(["a", "an", "the", "of", "with", "for", "and", "some", "real", "realistic", "3d", "model", "old", "new", "small", "large", "big"]);
// Where a thing stands. A street lamp is never an answer to "floor lamp".
const PLACE = new Set(["floor", "street", "ceiling", "wall", "desk", "table", "hanging", "outdoor", "standing"]);
const like = (w) => new Set([w, ...SAME.filter((g) => g.map(one).includes(w)).flat().map(one)]);

export function index(assets) {
  return Object.entries(assets).map(([id, a]) => ({
    id, name: a.name, triangles: a.polycount || null, size: a.dimensions, thumb: a.thumbnail_url, downloads: a.download_count || 0,
    nameWords: split(a.name), tagWords: new Set([...a.tags, ...a.categories.filter((c) => !c.startsWith("collection"))].flatMap(split)),
  }));
}

export function find(list, text, maxTriangles) {
  const ws = split(text).filter((w) => !STOP.has(w));
  if (!ws.length) return [];
  const head = like(ws[ws.length - 1]);
  const lit = ws[ws.length - 1];
  return list.flatMap((m) => {
    if (maxTriangles && m.triangles > maxTriangles) return [];
    const nameHead = m.nameWords.some((w) => head.has(w));
    // Tags alone are loose ("table" is a tag of a desk lamp), so only the exact word counts there.
    if (!nameHead && !m.tagWords.has(lit)) return [];
    let score = nameHead ? (m.nameWords.includes(lit) ? 10 : 8) : 3;
    if (nameHead && head.has(m.nameWords[m.nameWords.length - 1])) score += 4;
    const missed = ws.slice(0, -1).filter((w) => {
      const l = like(w);
      if (m.nameWords.some((x) => l.has(x))) { score += 5; return false; }
      if ([...m.tagWords].some((x) => l.has(x))) { score += 3; return false; }
      return true;
    });
    score -= missed.reduce((n, w) => n + (PLACE.has(w) ? 9 : 2), 0);
    score -= m.nameWords.filter((w) => !head.has(w) && !ws.some((x) => like(x).has(w))).length * 0.5;
    if (m.triangles > 60000) score -= 1;
    return [{ m, score, missed, exact: nameHead && !missed.length }];
  }).sort((a, b) => b.score - a.score || b.m.downloads - a.m.downloads);
}
