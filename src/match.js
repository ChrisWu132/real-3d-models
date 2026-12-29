// Finds the best model for plain words like "floor lamp". The last word is the
// thing itself and must match; earlier words (floor, wooden, potted) refine.
const SAME = [
  ["sofa", "couch", "settee"], ["lamp", "light", "lighting"], ["plant", "houseplant"], ["trash", "bin", "garbage"], ["tv", "television"],
  ["rug", "carpet"], ["cupboard", "cabinet"], ["bookshelf", "bookcase", "shelf", "shelves"], ["laptop", "computer", "notebook"], ["phone", "telephone", "payphone", "smartphone"],
  ["crate", "box"], ["rock", "stone", "boulder"], ["gun", "pistol", "rifle"], ["knife", "dagger"], ["picture", "painting"], ["frame", "painting"],
  ["wooden", "wood"], ["fridge", "refrigerator"], ["stove", "oven", "cooker"], ["ball", "football", "baseball"], ["pillow", "cushion"], ["bush", "shrub"],
  ["street", "road"], ["controller", "gamepad"], ["ship", "boat"], ["barrel", "keg"], ["nightstand", "bedside"], ["potted", "pot", "houseplant"], ["mug", "cup"],
  ["sword", "estoc", "katana", "saber", "sabre"], ["candlestick", "candleholder"], ["bicycle", "bike"], ["motorcycle", "motorbike"],
  ["gravestone", "tombstone", "headstone"], ["headphone", "headset"], ["airplane", "aircraft", "aeroplane"], ["tire", "tyre"],
];
const one = (w) => w.replace(/ies$/, "y").replace(/(ch|sh|x)es$/, "$1").replace(/([^s])s$/, "$1");
const split = (s) => String(s).toLowerCase().replace(/\barm chair/g, "armchair").replace(/\bcandle holder/g, "candleholder").replace(/\bstreet lantern|\blamp ?post/g, "street lamp").replace(/\b(street )?light pole/g, "street lamp").replace(/\b(flower|plant) ?pot/g, "planter pot").replace(/([a-z])(\d)/g, "$1 $2").split(/[^a-z0-9]+/).filter((w) => w && !/^\d+$/.test(w)).map(one);
const STOP = new Set(["a", "an", "the", "of", "with", "for", "and", "some", "real", "realistic", "3d", "model", "old", "new", "small", "large", "big"]);
// Where a thing stands. A street lamp is never an answer to "floor lamp".
const PLACE = new Set(["floor", "street", "ceiling", "wall", "desk", "table", "hanging", "outdoor", "standing"]);
// What a model is, is the last word of its name: "Hand Truck" is no truck you can drive, and a "Fire Hydrant" is no fire.
// These words may follow it, and what comes after "in" or "with" is not the thing either.
const AFTER = new Set("round large medium small tall dirty rusted worn mounted wall enamel clay metal plastic green circular rectangular gallon litre mm v no led wood walking sectioned asian arm aquatica".split(" "));
// Names whose thing is another word, or two things at once.
const ALSO = Object.entries({
  book: "stack of books|encyclopedia", grass: "grass", flower: "^flower|dandelion", castle: "^castle", campfire: "^campfire", sandbag: "^sandbag", cheese: "^cheese wheel", ship: "^ship pinnace|^dutch ship", train: "train coach|locomotive",
  duck: "duck toy", hose: "garden hose", radio: "radio transceiver", projector: "filmstrip projector", hospital: "^hospital", supermarket: "^supermarket", shop: "^supermarket|storefront", store: "^supermarket|storefront", warehouse: "^warehouse building",
  pine: "^pine tree", fir: "^pine tree", spruce: "^pine tree", conifer: "^pine tree", orange: "^orange", scooter: "^scooter", mortar: "^mortar", man: "\\bman\\b", woman: "\\bwoman\\b", person: "\\b(wo)?man\\b", warrior: "warrior", worker: "worker", suit: "in suit", walking: "walking", pedestrian: "walking", standing: "standing", armor: "armor", stack: "^stack|stack$", sedan: "^sedan", server: "^server", trophy: "^trophy", pickup: "^pickup", palm: "palm", fedora: "^fedora", ivy: "^ivy", bread: "bread", tree: "tree trunk", banknote: "^banknote", money: "^banknote|coin", chess: "chess set", tea: "^tea set",
  moss: "moss", manhole: "manhole", aircon: "aircon", sand: "^sand rocks", hydrant: "hydrant", plant: "plant|botany|succulent|calathea|pachira|celandine|iceplant|fern|bamboo", wheel: "wheel rim", tire: "tyre", hat: "hard hat", ruin: "ruins", pepper: "pepper", stop: "bus stop", bench: "street seating", jeep: "4x4", paper: "^toilet paper",
}).map(([w, re]) => [w, new RegExp(re)]);
// A statue or a mounted head can stand in for the animal, but it is not the animal.
const STAND_IN = new Set(["statue", "head"]);
// Two words that are one thing. The last word alone does not find it, and it is not an answer to the last word alone.
const ONE = ("hand truck,fire truck,dump truck,garbage truck,fuel truck,hand plane,hot dog,bird house,dog house,toilet bowl,fish bowl,dog bowl,cat tree,steering wheel,ferris wheel,ship wheel,spinning wheel,cheese wheel,bread roll,paper roll,tape roll,paint roller,road roller,pool table,pong table,tennis table,power plant,gas station,train station," +
  "gun barrel,machine gun,nail gun,tank gun,car door,car wheel,car seat,train engine,jet engine,water tower,watch tower,control tower,radar tower,wine glass,magnifying glass,glass cup,light bulb,traffic light,stage light,stop light,solar panel,screen panel,vending machine,sewing machine,coffee machine,washing machine,shopping cart,coffee cart,baggage cart," +
  "wine rack,coat rack,bike rack,spice rack,dish rack,tool rack,server rack,circuit board,chess board,sungka board,cutting board,graphics card,playing card,cigarette case,phone case,hard case,piano keyboard,robot arm,sea horse,rocking horse,hobby horse,sleeping bag,shopping bag,paper bag,smoking pipe,trash can,soda can,oil can,watering can,cleaner can,food can," +
  "table cloth,lamp shade,toy car,cow bell,desk bell,leather belt,conveyor belt,boxing glove,bowling ball,tennis ball,ski pole,flag pole,tire stack,tyre stack,banknote stack,shipping container,bullet shell,egg carton,milk carton,thread spool,vacuum cleaner,drain cleaner,record player,cassette player," +
  "gas tank,propane tank,lpg tank,water tank,fish tank,army tank,tire pump,water pump,katana stand,cake stand,tv stand,door handle,cone ice,cream cone,traffic cone,power box,ammo box,gift box,music box,utility box,medical box,planter box,license plate,world cup,trophy cup,toothbrush cup,animal bat,baseball bat,bird crane,mushroom stool,straw hat,clothes iron,folded towel,towel radiator,car radiator,brick wall,sandbag wall," +
  "medical tape,measuring tape,fire pit,fire alarm,alarm clock,fire escape,drill press,video camera,camera drone,oil drum,steel drum,cable drum,living room,lion head,bull head,horse head,stop sign,floor sign,exit sign,neon sign,street clock,security light,flood light,wall unit,life jacket,wheel rim,first kit,warehouse worker,remote control");
const like = (w) => new Set([w, ...SAME.filter((g) => g.map(one).includes(w)).flat().map(one)]);

const JOINED = new Set(ONE.split(",").map((p) => split(p).join(" ")));
const pair = (ws) => (ws.length > 1 && JOINED.has(ws.slice(-2).join(" ")) ? ws.slice(-2) : null);
function thing(name) {
  const plain = split(name.replace(/^(.+?)\b(in|with|under)\b.*$/i, "$1")).filter((w) => w !== "of");
  while (plain.length > 1 && AFTER.has(plain.at(-1))) plain.pop();
  const lower = name.toLowerCase(), last = plain.at(-1), is = new Set([last, ...ALSO.filter(([, re]) => re.test(lower)).map(([w]) => w)]);
  return { is, one: pair(plain), standIn: STAND_IN.has(last) || lower.startsWith("carved") ? plain.at(-2) || null : null };
}

export function index(assets) {
  return Object.entries(assets).map(([id, a]) => ({
    id, name: a.name, triangles: a.polycount || null, size: a.dimensions, thumb: a.thumbnail_url, downloads: a.download_count || 0,
    nameWords: split(a.name), ...thing(a.name), tagWords: new Set([...a.tags, ...a.categories.filter((c) => !c.startsWith("collection"))].flatMap(split)),
  }));
}

export function find(list, text, maxTriangles) {
  // "bookshelf with books" is a bookshelf: what follows goes in front, as something that refines.
  const [, first, after] = String(text).match(/^(.+?)\s(?:with|in|on|under)\s(.+)$/i) || [];
  const ws = (first ? [...split(after), ...split(first)] : split(text)).filter((w) => !STOP.has(w));
  if (!ws.length) return [];
  const whole = String(text).trim().toLowerCase();
  const head = like(ws[ws.length - 1]);
  const lit = ws[ws.length - 1];
  const asked = pair(ws);
  return list.flatMap((m) => {
    if (maxTriangles && m.triangles > maxTriangles) return [];
    if (whole === m.name.toLowerCase() || whole === m.id.toLowerCase()) return [{ m, score: 99, missed: [], exact: true }];
    const isIt = [...m.is].some((w) => head.has(w)), nameHead = isIt || m.nameWords.some((w) => head.has(w));
    // Tags alone are loose ("table" is a tag of a desk lamp), so only the exact word counts there.
    if (!nameHead && !m.tagWords.has(lit)) return [];
    let score = nameHead ? (m.nameWords.includes(lit) || m.is.has(lit) ? 10 : 8) : 3;
    if (isIt) score += 4;
    // The word is in the name, but the model is something else: worth naming as related, not as an answer.
    const has = (w) => m.nameWords.some((x) => like(w).has(x)), all = (p) => p.every(has), wants = (w) => ws.some((x) => like(w).has(x));
    const instead = !!m.standIn && head.has(m.standIn);
    const other = (nameHead && !instead && !isIt) || (asked && !all(asked)) || (m.one && !m.one.every(wants) && ![...m.is].slice(1).some((w) => head.has(w)));
    const missed = ws.slice(0, -1).filter((w) => {
      const l = like(w);
      if (m.nameWords.some((x) => l.has(x))) { score += 5; return false; }
      if ([...m.tagWords].some((x) => l.has(x))) { score += 3; return false; }
      return true;
    });
    score -= missed.reduce((n, w) => n + (PLACE.has(w) ? 9 : 2), 0);
    score -= m.nameWords.filter((w) => !head.has(w) && !ws.some((x) => like(x).has(w))).length * 0.5;
    if (m.triangles > 60000) score -= 1;
    if (other) score = Math.min(score, 5);
    return [{ m, score, missed, exact: nameHead && !missed.length && !other && !instead }];
  }).sort((a, b) => b.score - a.score || b.m.downloads - a.m.downloads);
}
