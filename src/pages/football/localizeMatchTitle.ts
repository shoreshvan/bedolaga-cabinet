export type FootballUiLang = 'fa' | 'en';

export function resolveFootballLang(language?: string | null): FootballUiLang {
  return (language || 'fa').toLowerCase().startsWith('en') ? 'en' : 'fa';
}

export function normalizeDigitsToAscii(value: string): string {
  return value
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632));
}

function normalizeMatchText(raw: string): string {
  return normalizeDigitsToAscii(raw)
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/أ|إ/g, 'ا')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface TitleMapping {
  fa: string;
  en: string;
  ru?: string[];
  aliases?: string[];
}

const TITLE_MAPPINGS: TitleMapping[] = [
  // Major European / Global club competitions
  {
    en: 'UEFA Champions League',
    fa: 'لیگ قهرمانان اروپا',
    ru: ['лига чемпионов уефа', 'лига чемпионов'],
    aliases: ['champions league', 'ucl', 'لیگ قهرمانان'],
  },
  {
    en: 'UEFA Europa League',
    fa: 'لیگ اروپا',
    ru: ['лига европы уефа', 'лига европы'],
    aliases: ['europa league', 'uel'],
  },
  {
    en: 'UEFA Conference League',
    fa: 'لیگ کنفرانس اروپا',
    ru: ['лига конференций уефа', 'лига конференций'],
    aliases: ['europa conference league', 'conference league', 'uecl', 'لیگ کنفرانس'],
  },
  {
    en: 'UEFA Nations League',
    fa: 'لیگ ملت‌های اروپا',
    ru: ['лига наций уефа', 'лига наций'],
    aliases: ['nations league', 'لیگ ملت ها', 'لیگ ملتهای اروپا'],
  },
  {
    en: 'UEFA Super Cup',
    fa: 'سوپرجام اروپا',
    ru: ['суперкубок уефа', 'суперкубок европы'],
    aliases: ['super cup'],
  },
  {
    en: 'FIFA Club World Cup',
    fa: 'جام باشگاه‌های جهان',
    ru: ['клубный чемпионат мира'],
    aliases: ['club world cup', 'جام باشگاه های جهان'],
  },
  {
    en: 'FIFA World Cup',
    fa: 'جام جهانی',
    ru: ['чемпионат мира'],
    aliases: ['world cup', 'جام جهانی فوتبال'],
  },
  {
    en: 'UEFA European Championship',
    fa: 'جام ملت‌های اروپا',
    ru: ['чемпионат европы', 'евро'],
    aliases: ['euro 2024', 'euro 2028', 'euro', 'یورو', 'جام ملت های اروپا'],
  },
  {
    en: 'Copa América',
    fa: 'کوپا آمریکا',
    ru: ['кубок америки', 'копа америка'],
    aliases: ['copa america', 'کوپا امریکا'],
  },
  {
    en: 'AFC Asian Cup',
    fa: 'جام ملت‌های آسیا',
    ru: ['кубок азии'],
    aliases: ['asian cup', 'جام ملت های آسیا'],
  },
  {
    en: 'AFC Champions League Elite',
    fa: 'لیگ نخبگان آسیا',
    ru: ['элитная лига чемпионов афк'],
    aliases: ['afc champions league', 'لیگ قهرمانان آسیا'],
  },
  // Domestic leagues
  {
    en: 'Premier League',
    fa: 'لیگ برتر انگلیس',
    ru: ['английская премьер-лига', 'премьер-лига англии', 'апл'],
    aliases: ['english premier league', 'epl', 'لیگ برتر انگلیسی'],
  },
  {
    en: 'La Liga',
    fa: 'لالیگا',
    ru: ['ла лига', 'примера', 'чемпионат испании'],
    aliases: ['laliga', 'spanish la liga', 'لیگ اسپانیا'],
  },
  {
    en: 'Serie A',
    fa: 'سری آ',
    ru: ['серия а', 'чемпионат италии'],
    aliases: ['italian serie a', 'سری آ ایتالیا'],
  },
  {
    en: 'Bundesliga',
    fa: 'بوندس‌لیگا',
    ru: ['бундеслига', 'чемпионат германии'],
    aliases: ['بوندسلیگا', 'بوندس لیگا'],
  },
  {
    en: 'Ligue 1',
    fa: 'لیگ ۱ فرانسه',
    ru: ['лига 1', 'чемпионат франции'],
    aliases: ['french ligue 1', 'لیگ 1 فرانسه', 'لیگ یک فرانسه'],
  },
  {
    en: 'Eredivisie',
    fa: 'اردیویسه هلند',
    ru: ['эредивизи', 'чемпионат нидерландов'],
    aliases: ['لیگ هلند'],
  },
  {
    en: 'Primeira Liga',
    fa: 'لیگ برتر پرتغال',
    ru: ['примейра лига', 'чемпионат португалии'],
    aliases: ['liga portugal', 'لیگ پرتغال'],
  },
  {
    en: 'Saudi Pro League',
    fa: 'لیگ حرفه‌ای عربستان',
    ru: ['саудовская про-лига', 'чемпионат саудовской аравии'],
    aliases: ['spl', 'لیگ عربستان', 'لیگ حرفه ای عربستان'],
  },
  {
    en: 'Persian Gulf Pro League',
    fa: 'لیگ برتر خلیج فارس',
    ru: ['про-лига персидского залива', 'чемпионат ирана'],
    aliases: ['iran pro league', 'لیگ برتر ایران'],
  },
  {
    en: 'MLS',
    fa: 'لیگ حرفه‌ای آمریکا',
    ru: ['млс'],
    aliases: ['major league soccer'],
  },
  // Domestic cups & derbies
  {
    en: 'FA Cup',
    fa: 'جام حذفی انگلیس',
    ru: ['кубок англии'],
  },
  {
    en: 'EFL Cup',
    fa: 'جام اتحادیه انگلیس',
    ru: ['кубок лиги англии', 'кубок карабао'],
    aliases: ['carabao cup'],
  },
  {
    en: 'Copa del Rey',
    fa: 'کوپا دل ری',
    ru: ['кубок испании'],
    aliases: ['جام حذفی اسپانیا'],
  },
  {
    en: 'Coppa Italia',
    fa: 'کوپا ایتالیا',
    ru: ['кубок италии'],
    aliases: ['جام حذفی ایتالیا'],
  },
  {
    en: 'DFB-Pokal',
    fa: 'جام حذفی آلمان',
    ru: ['кубок германии'],
  },
  {
    en: 'Hazfi Cup',
    fa: 'جام حذفی ایران',
    ru: ['кубок ирана'],
  },
  {
    en: 'El Clásico',
    fa: 'ال‌کلاسیکو',
    ru: ['эль классико', 'эль класико'],
    aliases: ['el clasico', 'ال کلاسیکو', 'الکلاسیکو'],
  },
  {
    en: 'Tehran Derby',
    fa: 'دربی تهران',
    ru: ['тегеранское дерби'],
    aliases: ['شهرآورد تهران', 'شهر آورد تهران'],
  },
  {
    en: 'Derby',
    fa: 'دربی',
    ru: ['дерби'],
  },
  // Stages, legs, qualifiers, friendlies
  {
    en: 'World Cup Qualifiers',
    fa: 'مقدماتی جام جهانی',
    ru: ['отбор на чм', 'квалификация чм'],
  },
  {
    en: 'Qualifiers',
    fa: 'مقدماتی',
    ru: ['квалификация', 'отборочный турнир', 'отбор'],
    aliases: ['qualifying', 'qualification'],
  },
  {
    en: 'Friendly Match',
    fa: 'بازی دوستانه',
    ru: ['товарищеский матч', 'товарищеская игра'],
    aliases: ['friendly', 'دوستانه'],
  },
  {
    en: 'Round of 16',
    fa: 'یک‌هشتم نهایی',
    ru: ['1/8 финала'],
    aliases: ['last 16', 'یک هشتم نهایی'],
  },
  {
    en: 'Quarter-Final',
    fa: 'یک‌چهارم نهایی',
    ru: ['четвертьфинал', '1/4 финала'],
    aliases: ['quarter final', 'quarterfinals', 'یک چهارم نهایی'],
  },
  {
    en: 'Semi-Final',
    fa: 'نیمه‌نهایی',
    ru: ['полуфинал', '1/2 финала'],
    aliases: ['semi final', 'semifinals', 'نیمه نهایی'],
  },
  {
    en: 'Third Place',
    fa: 'رده‌بندی',
    ru: ['матч за третье место', 'за 3-е место'],
    aliases: ['3rd place', 'رده بندی'],
  },
  {
    en: 'Group Stage',
    fa: 'مرحله گروهی',
    ru: ['групповой этап'],
  },
  {
    en: 'League Phase',
    fa: 'فاز لیگی',
    ru: ['общий этап', 'этап лиги'],
  },
  {
    en: 'Play-Off',
    fa: 'پلی‌آف',
    ru: ['плей-офф'],
    aliases: ['playoff', 'playoffs', 'پلی آف'],
  },
  {
    en: 'First Leg',
    fa: 'دور رفت',
    ru: ['первый матч'],
    aliases: ['1st leg', 'بازی رفت'],
  },
  {
    en: 'Second Leg',
    fa: 'دور برگشت',
    ru: ['ответный матч'],
    aliases: ['2nd leg', 'بازی برگشت'],
  },
  {
    en: 'Final',
    fa: 'فینال',
    ru: ['финал'],
    aliases: ['نهایی'],
  },
  {
    en: 'Matchweek',
    fa: 'هفته',
    ru: ['тур', 'матчдей'],
    aliases: ['matchday', 'gameweek', 'round'],
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildPattern(term: string): RegExp {
  const escaped = escapeRegex(normalizeMatchText(term));
  // Use Unicode-aware boundaries so Persian/Cyrillic words aren't mangled mid-word.
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'giu');
}

interface CompiledRule {
  pattern: RegExp;
  replacement: Record<FootballUiLang, string>;
  length: number;
}

const COMPILED_RULES: CompiledRule[] = TITLE_MAPPINGS.flatMap((entry) => {
  const sources = new Set<string>([
    entry.en,
    entry.fa,
    ...(entry.ru ?? []),
    ...(entry.aliases ?? []),
  ]);
  return Array.from(sources)
    .filter((s) => s.trim().length > 0)
    .map((source) => ({
      pattern: buildPattern(source),
      replacement: { fa: entry.fa, en: entry.en },
      length: source.length,
    }));
}).sort((a, b) => b.length - a.length);

export function localizeMatchTitle(
  rawTitle: string | null | undefined,
  targetLang: FootballUiLang,
): string {
  const fallback = targetLang === 'fa' ? 'مسابقه پیش‌بینی فوتبال' : 'Football Match';
  if (!rawTitle) return fallback;
  let text = normalizeMatchText(rawTitle);
  if (!text) return fallback;

  for (const rule of COMPILED_RULES) {
    text = text.replace(rule.pattern, rule.replacement[targetLang]);
  }

  // Collapse duplicate separators or whitespace left after translation.
  return text.replace(/\s+/g, ' ').trim() || fallback;
}
