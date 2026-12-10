// Extra words a wall's search box matches, beyond what a card says out loud.
//
// A card already carries its question, answer, title, upstream factor, takeaway, topic and direction, and site.js
// matches every query word as a substring of all of that. What it misses is the word a reader actually types: the
// colloquial name (跑步 for vigorous activity), the older everyday word (维他命 for vitamins), the brand on the box
// (Ozempic), the food instead of the nutrient (培根 for processed meat), and any English word at all on a page that
// is not in English (coffee, sleep, steps).
//
// The table below is keyed by what the reader is looking for, not by study, because a concept usually belongs to
// several studies (tea to two, metformin to four, losing weight to three) while a word list for eight languages is
// long. Keyed by study, those eight lists would be copied once per study; keyed by concept, each is written once and
// adding a word for "running" is one edit in one place. Studies whose own text already carries every word a reader
// would type (coffee, eggs, chili, aspirin, covid) are absent on purpose: padding here costs bytes on every page.
// A locale is left out of a concept for the same reason, when that language's cards already say the word.
//
// Nothing here is a spelling fix. The search box is a substring match, so a word that contains another one covers it
// (轻断食 covers 断食), and searchHaystack() drops the covered word rather than ship both.
import type { LocaleCode } from './locales.ts';
import type { Study } from './model.ts';

export type SearchConcept = {
  // Upstream record ids this concept belongs to.
  studies: readonly string[];
  // Words readers type for it, per language. Lowercase: site.js lowercases the query and the haystack.
  terms: Partial<Record<LocaleCode, readonly string[]>>;
};

export const SEARCH_ALIASES: Record<string, SearchConcept> = {
  running: {
    studies: ['vigorous-activity', 'cardiorespiratory-fitness'],
    terms: {
      zh: ['跑步', '慢跑'],
      en: ['running', 'jogging'],
      es: ['correr', 'trotar'],
      fr: ['courir', 'jogging'],
      de: ['laufen', 'joggen'],
      pt: ['correr', 'corrida'],
      ja: ['ランニング', 'ジョギング', '走る'],
      ar: ['الجري', 'ركض'],
    },
  },
  gym: {
    studies: ['resistance-training'],
    terms: {
      zh: ['健身', '举铁'],
      en: ['gym', 'weights', 'workout'],
      es: ['gimnasio', 'pesas'],
      fr: ['musculation', 'haltères'],
      de: ['fitnessstudio', 'gewichte'],
      pt: ['academia', 'musculação'],
      ja: ['筋トレ', 'ジム'],
      ar: ['الجيم', 'الأوزان'],
    },
  },
  // English already says walking and steps on both cards.
  walking: {
    studies: ['walking-steps', 'walking-steps-2025'],
    terms: {
      zh: ['走路', '散步'],
      es: ['caminar', 'andar'],
      fr: ['marcher'],
      de: ['spazieren'],
      pt: ['caminhar'],
      ja: ['ウォーキング', '散歩'],
      ar: ['المشي'],
    },
  },
  endurance: {
    studies: ['cardiorespiratory-fitness'],
    terms: {
      zh: ['有氧', '耐力'],
      en: ['endurance', 'vo2max'],
      es: ['resistencia'],
      fr: ['endurance'],
      de: ['ausdauer'],
      pt: ['resistência'],
      ja: ['有酸素', '持久力'],
      ar: ['التحمل', 'الهوائية'],
    },
  },
  // German and Portuguese cards already say it (spät ins Bett, dormir tarde).
  'late nights': {
    studies: ['bedtime'],
    terms: { zh: ['熬夜'], en: ['staying up late', 'night owl'], ja: ['夜更かし'] },
  },
  insomnia: {
    studies: ['sleep-duration', 'bedtime'],
    terms: {
      zh: ['失眠', '睡不着'],
      en: ['insomnia'],
      es: ['insomnio'],
      fr: ['insomnie'],
      de: ['schlaflosigkeit'],
      pt: ['insônia'],
      ja: ['不眠'],
      ar: ['الأرق'],
    },
  },
  snoring: {
    studies: ['obstructive-sleep-apnoea'],
    terms: { zh: ['打呼噜'], en: ['cpap'] },
  },
  cigarettes: {
    studies: ['smoking'],
    terms: {
      zh: ['抽烟', '香烟', '烟草'],
      en: ['tobacco'],
      fr: ['tabac'],
      de: ['tabak'],
      pt: ['tabaco'],
      ja: ['タバコ'],
      ar: ['السجائر', 'التبغ'],
    },
  },
  'tea leaves': {
    studies: ['tea-china-par', 'tea-ckb'],
    terms: {
      zh: ['绿茶', '红茶'],
      en: ['green tea', 'black tea'],
      es: ['té verde'],
      fr: ['thé vert'],
      de: ['grüner tee'],
      pt: ['chá verde'],
      ja: ['緑茶', '紅茶'],
      ar: ['الشاي الأخضر'],
    },
  },
  'beer and wine': {
    studies: ['alcohol'],
    terms: {
      zh: ['啤酒', '白酒', '红酒', '葡萄酒'],
      en: ['beer', 'wine', 'liquor'],
      es: ['cerveza', 'vino'],
      fr: ['bière', 'vin'],
      de: ['bier', 'wein', 'schnaps'],
      pt: ['cerveja', 'vinho'],
      ja: ['ビール', 'ワイン', '日本酒'],
      ar: ['البيرة', 'النبيذ'],
    },
  },
  'diet soda': {
    studies: ['artificially-sweetened-drinks'],
    terms: {
      zh: ['阿斯巴甜', '无糖可乐'],
      en: ['aspartame', 'diet coke'],
      es: ['aspartamo'],
      fr: ['aspartame'],
      de: ['aspartam'],
      pt: ['aspartame'],
      ja: ['アスパルテーム', 'ゼロカロリー'],
      ar: ['الأسبارتام'],
    },
  },
  soda: {
    studies: ['sugar-sweetened-drinks'],
    terms: {
      zh: ['汽水', '雪碧'],
      en: ['coke'],
      es: ['gaseosa'],
      fr: ['coca'],
      de: ['softdrink'],
      pt: ['coca'],
      ja: ['ソーダ'],
    },
  },
  'orange juice': {
    studies: ['fruit-juice'],
    terms: {
      zh: ['橙汁'],
      en: ['orange juice'],
      es: ['naranja'],
      fr: ['orange'],
      de: ['orangensaft'],
      pt: ['laranja'],
      ja: ['オレンジ'],
      ar: ['البرتقال'],
    },
  },
  cheese: {
    studies: ['dairy'],
    terms: {
      zh: ['奶酪', '芝士'],
      en: ['cheese'],
      es: ['queso'],
      fr: ['fromage'],
      de: ['käse'],
      pt: ['queijo'],
      ja: ['チーズ'],
      ar: ['الجبن'],
    },
  },
  // The card names the categories (red meat, processed meat); readers name dinner.
  'processed meat': {
    studies: ['poultry-fish'],
    terms: {
      zh: ['猪肉', '牛肉', '香肠', '培根', '火腿'],
      en: ['pork', 'beef', 'bacon', 'sausage', 'ham'],
      es: ['cerdo', 'ternera', 'tocino', 'salchicha', 'jamón'],
      fr: ['porc', 'bœuf', 'lard', 'saucisse', 'jambon'],
      de: ['schweinefleisch', 'rindfleisch', 'speck', 'wurst', 'schinken'],
      pt: ['porco', 'bacon', 'salsicha', 'presunto'],
      ja: ['豚肉', '牛肉', 'ベーコン', 'ソーセージ', 'ハム'],
      ar: ['لحم الخنزير', 'لحم البقر', 'النقانق', 'اللحم المقدد'],
    },
  },
  oats: {
    studies: ['whole-grains', 'dietary-fiber'],
    terms: {
      zh: ['燕麦', '糙米', '粗粮'],
      en: ['oats', 'brown rice', 'bran'],
      es: ['avena', 'arroz integral'],
      fr: ['avoine', 'riz complet'],
      de: ['haferflocken'],
      pt: ['aveia', 'arroz integral'],
      ja: ['オートミール', '玄米'],
      ar: ['الشوفان', 'الأرز الأسمر'],
    },
  },
  peanuts: {
    studies: ['nuts-general'],
    terms: {
      zh: ['花生', '杏仁'],
      en: ['peanuts', 'almonds'],
      es: ['cacahuetes', 'almendras'],
      fr: ['cacahuètes', 'amandes'],
      de: ['erdnüsse', 'mandeln'],
      pt: ['amendoim', 'amêndoas'],
      ja: ['ピーナッツ', 'アーモンド'],
      ar: ['الفول السوداني', 'اللوز'],
    },
  },
  'junk food': {
    studies: ['ultraprocessed-acm', 'ultraprocessed-cvd'],
    terms: {
      zh: ['垃圾食品', '方便面', '泡面', '外卖'],
      en: ['junk food', 'fast food', 'instant noodles'],
      es: ['comida basura', 'comida rápida'],
      fr: ['malbouffe', 'fast food'],
      de: ['junkfood', 'fastfood', 'instantnudeln'],
      pt: ['fast food', 'salgadinhos'],
      ja: ['ジャンクフード', 'ファストフード', 'カップ麺'],
      ar: ['الوجبات السريعة', 'النودلز'],
    },
  },
  'low carb': {
    studies: ['carbohydrate-share'],
    terms: {
      zh: ['米饭', '面条', '馒头', '生酮'],
      en: ['keto', 'rice', 'noodles'],
      es: ['arroz', 'cetogénica'],
      fr: ['riz', 'cétogène'],
      de: ['reis', 'nudeln', 'keto'],
      pt: ['arroz', 'macarrão', 'cetogênica'],
      ja: ['ご飯', '麺', '糖質', 'ケトン'],
      ar: ['الأرز', 'المعكرونة', 'الكيتو'],
    },
  },
  fasting: {
    studies: ['calorie-restriction'],
    terms: {
      zh: ['断食', '轻断食'],
      en: ['fasting', 'intermittent'],
      es: ['ayuno'],
      fr: ['jeûne'],
      de: ['fasten'],
      pt: ['jejum'],
      ja: ['断食', 'ファスティング'],
      ar: ['الصيام'],
    },
  },
  'losing weight': {
    studies: ['weight-change', 'waist-circumference', 'semaglutide-select'],
    terms: {
      zh: ['减肥', '减重', '瘦身'],
      en: ['weight loss', 'slimming'],
      es: ['adelgazar', 'perder peso'],
      fr: ['maigrir', 'perdre du poids'],
      de: ['abnehmen'],
      pt: ['emagrecer', 'perder peso'],
      ja: ['ダイエット', '減量'],
      ar: ['فقدان الوزن', 'التنحيف'],
    },
  },
  bmi: {
    studies: ['weight-change', 'waist-circumference'],
    terms: { zh: ['bmi'], en: ['bmi'], es: ['imc'], fr: ['imc'], de: ['bmi'], pt: ['imc'], ja: ['bmi'], ar: ['مؤشر كتلة الجسم'] },
  },
  // Japanese cards already say ビタミン on both.
  vitamins: {
    studies: ['multivitamins', 'vitamin-d-general-population'],
    terms: {
      zh: ['维他命'],
      en: ['vitamins'],
      es: ['vitaminas'],
      fr: ['vitamines'],
      de: ['vitamine'],
      pt: ['vitaminas'],
      ar: ['الفيتامينات'],
    },
  },
  // The shelf a reader buys them off, not the trial they come from. Japanese cards already say サプリメント.
  supplements: {
    studies: ['multivitamins', 'vitamin-d-general-population', 'nmn', 'spermidine-diet', 'glucosamine-chondroitin'],
    terms: { zh: ['保健品'] },
  },
  'joint supplement': {
    studies: ['glucosamine-chondroitin'],
    terms: { zh: ['维骨力'], en: ['joints'], ar: ['الجلوكوزامين'] },
  },
  // Dapagliflozin belongs here too: readers meet it as a diabetes pill, and its card is about kidney disease.
  'diabetes pills': {
    studies: ['metformin-diabetes', 'metformin-longevity', 'metformin-adverse-events', 'dapagliflozin-ckd'],
    terms: { zh: ['降糖药', '格华止'], en: ['glucophage'] },
  },
  'statin brands': {
    studies: ['statins-indicated-patients'],
    terms: {
      zh: ['立普妥', '阿托伐他汀'],
      en: ['lipitor', 'atorvastatin'],
      es: ['atorvastatina'],
      fr: ['atorvastatine'],
      de: ['atorvastatin'],
      pt: ['atorvastatina'],
      ja: ['リピトール', 'アトルバスタチン'],
      ar: ['أتورفاستاتين'],
    },
  },
  'blood pressure pills': {
    studies: ['intensive-bp-control'],
    terms: { zh: ['高血压'], en: ['hypertension'], es: ['hipertensión'], pt: ['hipertensão'] },
  },
  ozempic: {
    studies: ['semaglutide-select'],
    terms: {
      zh: ['减肥针', '诺和泰', 'ozempic'],
      en: ['ozempic', 'wegovy'],
      es: ['ozempic', 'wegovy'],
      fr: ['ozempic', 'wegovy'],
      de: ['ozempic', 'wegovy'],
      pt: ['ozempic', 'wegovy'],
      ja: ['オゼンピック', 'ウゴービ'],
      // Arabic cards transliterate the generic with غ; readers also type it with ج.
      ar: ['أوزيمبيك', 'ويجوفي', 'سيماجلوتيد'],
    },
  },
  farxiga: {
    studies: ['dapagliflozin-ckd'],
    terms: {
      zh: ['安达唐'],
      en: ['farxiga', 'forxiga'],
      es: ['forxiga'],
      fr: ['forxiga'],
      de: ['forxiga'],
      pt: ['forxiga'],
      ja: ['フォシーガ'],
      ar: ['داباجليفلوزين'],
    },
  },
  'anti-aging drugs': {
    studies: ['anti-aging-drugs-review'],
    terms: {
      zh: ['白藜芦醇', '雷帕霉素'],
      en: ['resveratrol', 'rapamycin'],
      es: ['resveratrol', 'rapamicina'],
      fr: ['resvératrol', 'rapamycine'],
      de: ['resveratrol', 'rapamycin'],
      pt: ['resveratrol', 'rapamicina'],
      ja: ['レスベラトロール', 'ラパマイシン'],
      ar: ['ريسفيراترول', 'رابامايسين'],
    },
  },
  hepatitis: {
    studies: ['hepatitis-c-treatment'],
    terms: { zh: ['丙型肝炎'], ar: ['الكبد الوبائي'] },
  },
  smog: {
    studies: ['ambient-air-pollution'],
    terms: { zh: ['雾霾'], en: ['smog'], es: ['esmog'], fr: ['smog'], de: ['smog'], pt: ['smog'], ja: ['スモッグ'], ar: ['الضباب الدخاني'] },
  },
  sunbathing: {
    studies: ['sun-exposure'],
    terms: {
      zh: ['防晒', '日光浴'],
      en: ['sunbathing', 'sunscreen', 'tanning'],
      es: ['bronceado', 'protector solar'],
      fr: ['bronzer', 'crème solaire'],
      de: ['sonnenbad', 'sonnencreme'],
      pt: ['bronzear', 'protetor solar'],
      ja: ['日光浴', '日焼け止め'],
      ar: ['التشمس', 'واقي الشمس'],
    },
  },
  floss: {
    studies: ['toothbrushing'],
    terms: {
      zh: ['牙线', '牙齿'],
      en: ['floss'],
      es: ['hilo dental'],
      fr: ['fil dentaire'],
      de: ['zahnseide'],
      pt: ['fio dental'],
      ja: ['フロス'],
      ar: ['خيط الأسنان'],
    },
  },
  'hot bath': {
    studies: ['tub-bathing'],
    terms: { zh: ['洗澡', '温泉'], de: ['badewanne'], ja: ['風呂', '温泉'], ar: ['المغطس'] },
  },
  cleaning: {
    studies: ['heavy-housework'],
    terms: {
      zh: ['打扫'],
      en: ['cleaning'],
      es: ['limpiar'],
      fr: ['nettoyage'],
      de: ['putzen'],
      pt: ['limpeza'],
      ja: ['掃除'],
      ar: ['التنظيف'],
    },
  },
  friends: {
    studies: ['social-isolation'],
    terms: {
      zh: ['社交', '朋友'],
      en: ['friends'],
      es: ['amigos'],
      fr: ['amis'],
      de: ['freunde'],
      pt: ['amigos'],
      ja: ['友人', '友達'],
      ar: ['الأصدقاء'],
    },
  },
  mindset: {
    studies: ['pessimism'],
    terms: {
      zh: ['心态'],
      en: ['mindset'],
      es: ['mentalidad'],
      fr: ['mentalité'],
      de: ['einstellung'],
      pt: ['mentalidade'],
      ja: ['考え方'],
      ar: ['العقلية'],
    },
  },
  income: {
    studies: ['wealth'],
    terms: {
      zh: ['收入', '财富', '贫穷'],
      en: ['income', 'poverty'],
      es: ['ingresos', 'pobreza'],
      fr: ['revenus', 'pauvreté'],
      de: ['einkommen', 'armut'],
      pt: ['renda', 'pobreza'],
      ja: ['収入', '貧困'],
      ar: ['الدخل', 'الفقر'],
    },
  },
};

// Dropped from the English keys below: words that only join other words, and upstream's academic phrasing. Nobody
// searches for either, and the second kind holds the longest words on the card, which is what the home page pays for.
const NOT_SEARCHED = new Set([
  'and', 'the', 'for', 'with', 'per', 'its', 'from', 'into', 'than', 'that', 'not',
  'according', 'adulthood', 'association', 'candidates', 'checking', 'claims', 'consumption', 'containing',
  'country', 'cross', 'definitions', 'denominators', 'diagnosed', 'early', 'ecological', 'eligible', 'endpoint',
  'entries', 'events', 'finding', 'general', 'indications', 'liquid', 'limits', 'merged', 'newly', 'nonhuman',
  'original', 'overall', 'people', 'person', 'primates', 'proportions', 'reactions', 'resources', 'select',
  'specific', 'substitution', 'supplementation', 'treating', 'unselected', 'update', 'viewing',
]);

const WORD = /[\p{L}\p{N}]+/gu;

// The id and the English factor, as words: a reader on any page can then search in English (coffee, sleep, steps,
// walking, smoking). Both say roughly the same thing, so they are deduplicated together.
function englishKeys(study: Study): string[] {
  const words = `${study.id.replaceAll('-', ' ')} ${study.text.en.factor}`.toLowerCase().match(WORD) ?? [];
  return words.filter((w) => w.length > 2 && !NOT_SEARCHED.has(w));
}

// Longest first, keeping only words no kept word already contains. Search is a substring match, so a dropped word is
// still found ("tea" through "green tea", "processed" through "ultraprocessed"), and the page carries fewer bytes.
function prune(terms: readonly string[]): string[] {
  const kept: string[] = [];
  for (const term of [...new Set(terms)].sort((a, b) => b.length - a.length)) {
    if (!kept.some((other) => other.includes(term))) kept.push(term);
  }
  return kept;
}

// What to append to a card's data-search: this language's aliases for the study, plus its English keys. Pure, so the
// same study renders the same words on every build.
export function searchHaystack(locale: LocaleCode, study: Study): string {
  const aliases = Object.values(SEARCH_ALIASES).flatMap((concept) =>
    concept.studies.includes(study.id) ? (concept.terms[locale] ?? []) : [],
  );
  return prune([...aliases, ...englishKeys(study)]).join(' ');
}

// What the search box must find, per language: the words readers typed and got nothing (跑步, 维他命, coffee, sleep),
// plain English on pages that are not in English, and words that already work, so a change to upstream text or to the
// table above cannot quietly take them away.
export type SearchProbe = { locale: LocaleCode; query: string; expect: string };

export const SEARCH_PROBES: readonly SearchProbe[] = [
  { locale: 'zh', query: '跑步', expect: 'vigorous-activity' },
  { locale: 'zh', query: '维他命', expect: 'multivitamins' },
  { locale: 'zh', query: 'coffee', expect: 'coffee' },
  { locale: 'zh', query: 'sleep', expect: 'sleep-duration' },
  { locale: 'zh', query: 'steps', expect: 'walking-steps' },
  { locale: 'zh', query: '走路', expect: 'walking-steps-2025' },
  { locale: 'zh', query: '熬夜', expect: 'bedtime' },
  { locale: 'zh', query: '减肥', expect: 'semaglutide-select' },
  { locale: 'zh', query: '抽烟', expect: 'smoking' },
  { locale: 'zh', query: '培根', expect: 'poultry-fish' },
  { locale: 'zh', query: '雾霾', expect: 'ambient-air-pollution' },
  { locale: 'zh', query: '降糖药', expect: 'metformin-diabetes' },
  { locale: 'zh', query: '咖啡', expect: 'coffee' },
  { locale: 'zh', query: '鸡蛋', expect: 'eggs' },
  { locale: 'zh', query: '睡眠 时长', expect: 'sleep-duration' },

  { locale: 'en', query: 'jogging', expect: 'vigorous-activity' },
  { locale: 'en', query: 'bacon', expect: 'poultry-fish' },
  { locale: 'en', query: 'junk food', expect: 'ultraprocessed-acm' },
  { locale: 'en', query: 'ozempic', expect: 'semaglutide-select' },
  { locale: 'en', query: 'vitamins', expect: 'vitamin-d-general-population' },
  { locale: 'en', query: 'insomnia', expect: 'bedtime' },
  { locale: 'en', query: 'green tea', expect: 'tea-ckb' },
  { locale: 'en', query: 'coffee', expect: 'coffee' },
  { locale: 'en', query: 'daily steps', expect: 'walking-steps' },

  { locale: 'es', query: 'correr', expect: 'vigorous-activity' },
  { locale: 'es', query: 'coffee', expect: 'coffee' },
  { locale: 'es', query: 'sleep', expect: 'sleep-duration' },
  { locale: 'es', query: 'tocino', expect: 'poultry-fish' },
  { locale: 'es', query: 'vitaminas', expect: 'vitamin-d-general-population' },
  { locale: 'es', query: 'adelgazar', expect: 'semaglutide-select' },
  { locale: 'es', query: 'ozempic', expect: 'semaglutide-select' },
  { locale: 'es', query: 'café', expect: 'coffee' },

  { locale: 'fr', query: 'courir', expect: 'vigorous-activity' },
  { locale: 'fr', query: 'coffee', expect: 'coffee' },
  { locale: 'fr', query: 'sleep', expect: 'sleep-duration' },
  { locale: 'fr', query: 'jambon', expect: 'poultry-fish' },
  { locale: 'fr', query: 'vitamines', expect: 'vitamin-d-general-population' },
  { locale: 'fr', query: 'maigrir', expect: 'waist-circumference' },
  { locale: 'fr', query: 'malbouffe', expect: 'ultraprocessed-acm' },
  { locale: 'fr', query: 'thé vert', expect: 'tea-china-par' },

  { locale: 'de', query: 'joggen', expect: 'vigorous-activity' },
  { locale: 'de', query: 'coffee', expect: 'coffee' },
  { locale: 'de', query: 'steps', expect: 'walking-steps-2025' },
  { locale: 'de', query: 'speck', expect: 'poultry-fish' },
  { locale: 'de', query: 'vitamine', expect: 'vitamin-d-general-population' },
  { locale: 'de', query: 'abnehmen', expect: 'semaglutide-select' },
  { locale: 'de', query: 'zahnseide', expect: 'toothbrushing' },
  { locale: 'de', query: 'kaffee', expect: 'coffee' },

  { locale: 'pt', query: 'corrida', expect: 'vigorous-activity' },
  { locale: 'pt', query: 'coffee', expect: 'coffee' },
  { locale: 'pt', query: 'sleep', expect: 'sleep-duration' },
  { locale: 'pt', query: 'presunto', expect: 'poultry-fish' },
  { locale: 'pt', query: 'vitaminas', expect: 'vitamin-d-general-population' },
  { locale: 'pt', query: 'emagrecer', expect: 'weight-change' },
  { locale: 'pt', query: 'jejum', expect: 'calorie-restriction' },
  { locale: 'pt', query: 'chá verde', expect: 'tea-ckb' },

  { locale: 'ja', query: 'ランニング', expect: 'vigorous-activity' },
  { locale: 'ja', query: 'coffee', expect: 'coffee' },
  { locale: 'ja', query: 'sleep', expect: 'sleep-duration' },
  { locale: 'ja', query: 'ベーコン', expect: 'poultry-fish' },
  { locale: 'ja', query: 'ピーナッツ', expect: 'nuts-general' },
  { locale: 'ja', query: '夜更かし', expect: 'bedtime' },
  { locale: 'ja', query: 'オゼンピック', expect: 'semaglutide-select' },
  { locale: 'ja', query: '緑茶', expect: 'tea-ckb' },

  { locale: 'ar', query: 'الجري', expect: 'vigorous-activity' },
  { locale: 'ar', query: 'coffee', expect: 'coffee' },
  { locale: 'ar', query: 'sleep', expect: 'sleep-duration' },
  { locale: 'ar', query: 'النقانق', expect: 'poultry-fish' },
  { locale: 'ar', query: 'الفيتامينات', expect: 'vitamin-d-general-population' },
  { locale: 'ar', query: 'التنحيف', expect: 'semaglutide-select' },
  { locale: 'ar', query: 'أوزيمبيك', expect: 'semaglutide-select' },
  { locale: 'ar', query: 'الشاي الأخضر', expect: 'tea-ckb' },
];
