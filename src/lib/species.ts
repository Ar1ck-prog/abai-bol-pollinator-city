// Справочники: деревья, которые встречаются на карте, и медоносы для посадки.
// Месяцы цветения и ценность для пчёл перенесены из прототипа Сункара.

export type Month = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export const ALL_MONTHS: Month[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
/** Сезон лёта пчёл в Алматы. */
export const SEASON: Month[] = [3, 4, 5, 6, 7, 8, 9, 10];

export const MONTH_SHORT = ["", "янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
export const MONTH_FULL = ["", "январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
export const MONTH_IN = ["", "январе", "феврале", "марте", "апреле", "мае", "июне", "июле", "августе", "сентябре", "октябре", "ноябре", "декабре"];

export type SeasonName = "winter" | "spring" | "summer" | "autumn";
export const seasonOf = (m: number): SeasonName =>
  m === 12 || m <= 2 ? "winter" : m <= 5 ? "spring" : m <= 8 ? "summer" : "autumn";
export const SEASON_RU: Record<SeasonName, string> = { winter: "зима", spring: "весна", summer: "лето", autumn: "осень" };

export type Value = 0 | 1 | 2 | 3;
export const VALUE_LABEL = ["нет пользы", "низкая", "средняя", "высокая"] as const;

export interface TreeSpecies {
  name: string;
  value: Value;
  bloom: Month[];
  height: number; // м, для 3D
  conifer?: boolean;
  /** вид не определён: дерево есть, но кормит ли оно пчёл, неизвестно — в расчёт корма не идёт */
  unknown?: boolean;
}

/** Ключ дерева, у которого вид ещё никто не подтвердил. */
export const UNKNOWN_SPECIES = "nv";

export const TREE_SPECIES: Record<string, TreeSpecies> = {
  topol: { name: "Тополь", value: 0, bloom: [4], height: 24 },
  karagach: { name: "Карагач", value: 0, bloom: [3, 4], height: 14 },
  bereza: { name: "Берёза", value: 0, bloom: [4, 5], height: 14 },
  el: { name: "Ель тянь-шаньская", value: 0, bloom: [], height: 16, conifer: true },
  sosna: { name: "Сосна", value: 0, bloom: [], height: 16, conifer: true },
  yasen: { name: "Ясень", value: 0, bloom: [4], height: 16 },
  dub: { name: "Дуб", value: 1, bloom: [5], height: 16 },
  klen: { name: "Клён", value: 1, bloom: [4, 5], height: 12 },
  iva: { name: "Ива", value: 2, bloom: [3, 4], height: 8 },
  abrikos: { name: "Урюк (абрикос)", value: 2, bloom: [3, 4], height: 6 },
  yablonya: { name: "Яблоня", value: 2, bloom: [4, 5], height: 6 },
  kashtan: { name: "Каштан", value: 2, bloom: [5], height: 13 },
  akaciya: { name: "Акация белая", value: 3, bloom: [5, 6], height: 12 },
  lipa: { name: "Липа", value: 3, bloom: [6, 7], height: 15 },
  sofora: { name: "Софора японская", value: 3, bloom: [7, 8], height: 12 },
  nv: { name: "Вид не определён", value: 0, bloom: [], height: 11, unknown: true },
};
export const SPECIES_KEYS = Object.keys(TREE_SPECIES);

export type PlantKind = "tree" | "bed" | "lawn";
export const KIND_LABEL: Record<PlantKind, string> = { tree: "дерево", bed: "клумба", lawn: "газон" };
export type Drought = "high" | "medium" | "low";
export const DROUGHT_LABEL: Record<Drought, string> = { high: "высокая", medium: "средняя", low: "низкая" };

export interface Plant {
  id: string; // совпадает с именем фото в /public/plants
  name: string;
  latin: string;
  kind: PlantKind;
  form: string; // как в прототипе: «луковичные», «бордюр»…
  bloom: Month[];
  value: Value;
  drought: Drought;
  sun: "full" | "partial";
  origin: string; // честно: местный или интродуцент, проверенный в городе
  short: string;
  where: string;
  care: string;
}

export const PLANTS: Plant[] = [
  {
    id: "krokus", name: "Крокус", latin: "Crocus spp.", kind: "lawn", form: "луковичные", bloom: [3], value: 2,
    drought: "medium", sun: "full", origin: "декоративный, давно растёт в городских газонах",
    short: "первый корм после зимы, цветёт прямо в газоне",
    where: "Газоны в скверах и во дворах, приствольные круги лип. Луковицы сажают в сентябре, косить газон можно после того, как листья пожелтеют (май).",
    care: "Без полива весной, не боится морозов. Подсаживать раз в 4–5 лет.",
  },
  {
    id: "iva_koz", name: "Ива козья", latin: "Salix caprea", kind: "tree", form: "дерево", bloom: [3, 4], value: 3,
    drought: "low", sun: "partial", origin: "местный вид",
    short: "пыльца ранней весной, когда больше ничего не цветёт",
    where: "Берега арыков и рек (Малая Алматинка, Есентай), влажные низины в парках.",
    care: "Любит влагу, у арыка поливать не нужно. Быстро растёт, даёт корм уже на 3-й год.",
  },
  {
    id: "akaciya", name: "Акация белая", latin: "Robinia pseudoacacia", kind: "tree", form: "дерево", bloom: [5, 6], value: 3,
    drought: "high", sun: "full", origin: "интродуцент, десятилетиями растёт в Алматы",
    short: "медонос, переносит жару и сухость",
    where: "Улицы с плохим поливом и сухие дворы, где не выживают липы.",
    care: "Засухоустойчива, но даёт корневую поросль: сажать не у газонов с плиткой.",
  },
  {
    id: "esparcet", name: "Эспарцет", latin: "Onobrychis viciifolia", kind: "lawn", form: "газон", bloom: [5, 6, 7], value: 3,
    drought: "high", sun: "full", origin: "кормовая культура Казахстана",
    short: "цветущий газон вместо стриженого",
    where: "Разделительные полосы, откосы, пустыри и широкие газоны вдоль проспектов.",
    care: "Скашивать 1–2 раза за лето после цветения. Полив почти не нужен.",
  },
  {
    id: "lipa", name: "Липа мелколистная", latin: "Tilia cordata", kind: "tree", form: "дерево", bloom: [6, 7], value: 3,
    drought: "medium", sun: "partial", origin: "проверена в городе, главная аллейная порода центра",
    short: "главный городской медонос, даёт тень",
    where: "Аллеи вдоль улиц с арыком, замена сухих карагачей и тополей при плановой замене.",
    care: "Нужен полив в первые 3 года. Хорошо переносит обрезку.",
  },
  {
    id: "shalfey", name: "Шалфей дубравный", latin: "Salvia nemorosa", kind: "bed", form: "клумба", bloom: [6, 7, 8], value: 3,
    drought: "high", sun: "full", origin: "многолетник, растёт в степной зоне",
    short: "неприхотлив, цветёт всё лето",
    where: "Клумбы у подъездов, вдоль тротуаров, в цветниках парков.",
    care: "Обрезать после первой волны цветения, тогда зацветёт снова в августе.",
  },
  {
    id: "chabrec", name: "Чабрец", latin: "Thymus serpyllum", kind: "bed", form: "бордюр", bloom: [6, 7, 8], value: 3,
    drought: "high", sun: "full", origin: "род Thymus дико растёт в предгорьях Заилийского Алатау",
    short: "низкий бордюр вдоль тротуаров и арыков",
    where: "Бордюры, каменистые откосы, края клумб. Выдерживает вытаптывание лучше газона.",
    care: "Почти не требует ухода, полив только в жару.",
  },
  {
    id: "facelia", name: "Фацелия", latin: "Phacelia tanacetifolia", kind: "lawn", form: "газон", bloom: [6, 7, 8, 9], value: 3,
    drought: "medium", sun: "full", origin: "однолетний медонос-сидерат",
    short: "один из лучших медоносов, быстро растёт",
    where: "Временные газоны, пустыри перед застройкой, разделительные полосы.",
    care: "Однолетник: подсев каждый год, зацветает через 6 недель после посева.",
  },
  {
    id: "sofora", name: "Софора японская", latin: "Styphnolobium japonicum", kind: "tree", form: "дерево", bloom: [7, 8], value: 3,
    drought: "high", sun: "full", origin: "интродуцент, растёт на улицах Алматы",
    short: "цветёт в июле–августе, когда липа отцвела",
    where: "Улицы и дворы на смену сухим карагачам: закрывает конец лета.",
    care: "Жаро- и газоустойчива. Первые годы укрывать штамб на зиму.",
  },
  {
    id: "issop", name: "Иссоп", latin: "Hyssopus officinalis", kind: "bed", form: "клумба", bloom: [7, 8, 9], value: 3,
    drought: "high", sun: "full", origin: "многолетник, проверен в сухом климате",
    short: "закрывает конец лета, засухоустойчив",
    where: "Клумбы вдоль арыков и солнечные газоны у школ и поликлиник.",
    care: "Обрезка весной, полив только в первый год.",
  },
  {
    id: "ehinaceya", name: "Эхинацея", latin: "Echinacea purpurea", kind: "bed", form: "клумба", bloom: [7, 8, 9], value: 2,
    drought: "medium", sun: "full", origin: "декоративный многолетник",
    short: "яркая многолетняя клумба до сентября",
    where: "Парадные клумбы в скверах: красиво и полезно для пчёл.",
    care: "Полив раз в неделю в жару, деление куста раз в 4 года.",
  },
  {
    id: "astra", name: "Астра кустарниковая", latin: "Symphyotrichum dumosum", kind: "bed", form: "клумба", bloom: [9, 10], value: 3,
    drought: "medium", sun: "full", origin: "декоративный многолетник, зимует без укрытия",
    short: "последний корм перед зимовкой",
    where: "Клумбы и бордюры: единственный массовый корм в октябре.",
    care: "Неприхотлива, разрастается. Обрезать после цветения.",
  },
];
export const PLANT_BY_ID: Record<string, Plant> = Object.fromEntries(PLANTS.map((p) => [p.id, p]));

/** Умный подбор: какие растения закрывают пустые месяцы сезона (март–октябрь) в этом месте.
 *  foodMask — биты месяцев, где корм уже есть (бит 0 — январь). Сначала закрываем голодную осень (авг–окт),
 *  потом остальное; берём не больше трёх растений, каждое должно добавить хотя бы один новый месяц. */
export function smartPick(foodMask: number, max = 3): Plant[] {
  const weight = (m: number) => (m >= 8 ? 3 : 1);
  let covered = foodMask;
  const out: Plant[] = [];
  while (out.length < max) {
    let best: Plant | null = null, bestScore = 0;
    for (const p of PLANTS) {
      if (p.value < 2 || out.includes(p)) continue;
      let s = 0;
      for (const m of p.bloom) if (m >= 3 && m <= 10 && !(covered & (1 << (m - 1)))) s += weight(m);
      // при равной пользе — более ценное для пчёл и не дерево (клумба зацветёт в первый же год)
      s += s ? p.value * 0.1 + (p.kind === "tree" ? 0 : 0.05) : 0;
      if (s > bestScore) { best = p; bestScore = s; }
    }
    if (!best) break;
    out.push(best);
    for (const m of best.bloom) covered |= 1 << (m - 1);
  }
  return out;
}

/** Маска месяцев цветения. */
export const bloomMask = (months: readonly number[]) => months.reduce((a, m) => a | (1 << (m - 1)), 0);

/** Фото: Wikimedia Commons — [автор, лицензия, страница файла]. */
export const CREDITS: Record<string, [string, string, string]> = {"topol":["Kenraiz","CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Populus_nigra_kz1.jpg"],"karagach":["Tiarescott","CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Image-Ulmus_pumila_(Ulmus_gobicus)_in_Gobi_Desert.jpg"],"bereza":["Percita at Flickr","CC BY-SA 2.0","https://commons.wikimedia.org/wiki/File:Betula_pendula_Finland.jpg"],"el":["Ivar Leidus","CC BY-SA 3.0 ee","https://commons.wikimedia.org/wiki/File:Kuusk_Keila-Paldiski_rdt_%C3%A4%C3%A4res.jpg"],"sosna":["Mickaël Delcey (Silverkey)","CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Skuleskogen_pine.jpg"],"yasen":["Wikimedia Commons","CC BY 2.5","https://commons.wikimedia.org/wiki/File:Fraxinus_excelsior.jpg"],"dub":["Wikimedia Commons","CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Quercus_robur.jpg"],"klen":["Martin Bobka (= Martin120)","CC BY-SA 2.5","https://commons.wikimedia.org/wiki/File:Spitz-Ahorn(mbo).jpg"],"iva":["MPF","CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Salix_alba_leaves.jpg"],"abrikos":["Fir0002","CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Apricots.jpg"],"yablonya":["Łukasz Szczurowski","CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Malus_sieversii.jpg"],"kashtan":["Ввласенко","CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Chestnut_inflorescence_(A%C3%A9sculus_hippoc%C3%A1stanum).jpg"],"akaciya":["Pollinator at English Wikipedia","CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Robina9146.JPG"],"lipa":["Wikimedia Commons","CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Tilia-cordata2.JPG"],"sofora":["Jean-Pol GRANDMONT","CC BY 3.0","https://commons.wikimedia.org/wiki/File:Sophora_japonica_JPG2Aa.jpg"],"krokus":["Generalrelative","CC BY-SA 4.0","https://commons.wikimedia.org/wiki/File:Crocus_vernus_with_bee.jpg"],"iva_koz":["Trougnouf (Benoit Brummer)","CC BY 4.0","https://commons.wikimedia.org/wiki/File:Waterwilg_(DSC_2539).jpg"],"esparcet":["javier martin","Public domain","https://commons.wikimedia.org/wiki/File:Onobrychis_viciifolia_Inflorescence_11April2009_CampoCalatrava.jpg"],"shalfey":["C T Johansson","CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Salvia_nemorosa-IMG_3624.jpg"],"chabrec":["Wikimedia Commons","CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Thymus_serpyllum1.jpg"],"facelia":["Hayden Soloviev","CC BY 4.0","https://commons.wikimedia.org/wiki/File:Phacelia_tanacetifolia_in_bloom,_Souris,_PEI,_July_2025.jpg"],"issop":["Robert Flogaus-Faust","CC BY 4.0","https://commons.wikimedia.org/wiki/File:Hyssopus_officinalis_2_RF.jpg"],"ehinaceya":["Eric Hunt","CC BY-SA 4.0","https://commons.wikimedia.org/wiki/File:Echinacea_purpurea_Grandview_Prairie.jpg"],"astra":["Pete Grannis","CC BY 4.0","https://commons.wikimedia.org/wiki/File:Symphyotrichum_dumosum_105952922.jpg"]};

export const photoOf = (id: string) => `/plants/${id}.jpg`;

/** «мар–май, сен» */
export function monthsText(ms: readonly number[]): string {
  if (!ms.length) return "—";
  const s = [...ms].sort((a, b) => a - b);
  const out: string[] = [];
  let a = s[0], p = s[0];
  for (let i = 1; i <= s.length; i++) {
    if (s[i] === p + 1) { p = s[i]; continue; }
    out.push(a === p ? MONTH_SHORT[a] : `${MONTH_SHORT[a]}–${MONTH_SHORT[p]}`);
    a = p = s[i];
  }
  return out.join(", ");
}

/** «в сентябре и октябре», «с июля по октябрь» — для текста. */
export function monthsInText(ms: readonly number[]): string {
  const a = [...ms].sort((x, y) => x - y);
  if (!a.length) return "";
  if (a.length === 1) return `в ${MONTH_IN[a[0]]}`;
  const cont = a.every((m, i) => i === 0 || m === a[i - 1] + 1);
  if (cont && a.length > 2) return `с ${MONTH_FULL[a[0]].replace(/ь$/, "я").replace(/й$/, "я").replace(/т$/, "та")} по ${MONTH_FULL[a[a.length - 1]]}`;
  return "в " + a.map((m) => MONTH_IN[m]).join(", ").replace(/, ([^,]+)$/, " и $1");
}

/** 1 месяц, 2 месяца, 5 месяцев */
export function plural(n: number, [one, few, many]: [string, string, string]) {
  const a = Math.abs(n) % 100, b = a % 10;
  return a > 10 && a < 20 ? many : b > 1 && b < 5 ? few : b === 1 ? one : many;
}
