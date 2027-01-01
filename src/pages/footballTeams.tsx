import { useState } from 'react';
import { FiShield } from 'react-icons/fi';
export interface Match {
  id: number;
  title: string | null;
  home_team: string;
  away_team: string;
  home_badge: string | null;
  away_badge: string | null;
  starts_at: string;
  status: string;
  participant_count?: number;
  winner_count?: number;
  archived: boolean;
  entries_closed: boolean;
  can_predict: boolean;
  choice: string | null;
  prediction_mode: string;
  gift_tariff_id: number | null;
  prize_type: string;
  prize_value: number;
  max_winners: number;
  home_goals: number | null;
  away_goals: number | null;
  is_winner: boolean | null;
  reward_status: string | null;
}
export interface Catalog {
  paths: string[];
  revision: string;
}
const revision = '5ab11fed47427b3003f4b276554491fe683387b1';
export function Badge({ badge }: { badge: string | null }) {
  const [failed, setFailed] = useState('');
  if (!badge || failed === badge) return <FiShield aria-hidden className="h-7 w-7 text-dark-400" />;
  const src = badge.startsWith('flag:')
    ? `https://flagcdn.com/w80/${badge.slice(5)}.png`
    : `https://raw.githubusercontent.com/JoseArroyave/football-logos/${revision}/logos/${badge.split('/').map(encodeURIComponent).join('/')}`;
  return (
    <img
      alt=""
      loading="lazy"
      src={src}
      onError={() => setFailed(badge)}
      className="h-9 w-9 shrink-0 object-contain"
    />
  );
}
const regions =
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'.split(
    ' ',
  );
const names = new Intl.DisplayNames(['fa'], { type: 'region' });
const countries = regions
  .map((code) => ({
    name: names.of(code) ?? code,
    badge: `flag:${code.toLowerCase()}`,
    search: code,
  }))
  .concat([
    { name: 'انگلستان', badge: 'flag:gb-eng', search: 'England' },
    { name: 'اسکاتلند', badge: 'flag:gb-sct', search: 'Scotland' },
    { name: 'ولز', badge: 'flag:gb-wls', search: 'Wales' },
  ]);
export function TeamPicker({
  side,
  label,
  catalog,
  initialName = '',
  initialBadge = '',
}: {
  side: string;
  label: string;
  catalog?: Catalog;
  initialName?: string;
  initialBadge?: string;
}) {
  const [name, setName] = useState(initialName),
    [badge, setBadge] = useState(initialBadge),
    [query, setQuery] = useState(''),
    [kind, setKind] = useState(initialBadge.startsWith('flag:') ? 'country' : 'club');
  const options =
    kind === 'country'
      ? countries
      : (catalog?.paths ?? []).map((path) => ({
          name: path
            .split('/')[1]
            .replace(/\.svg$/i, '')
            .replace(/_/g, ' '),
          badge: path,
          search: path.split('/')[0],
        }));
  const matches = options
    .filter((t) => `${t.name} ${t.search}`.toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, 30);
  return (
    <fieldset className={`fba-team-picker ${side === 'home' ? 'is-home' : 'is-away'}`}>
      <legend className="fba-team-legend">{label}</legend>
      <div className="fba-team-row-top">
        <select
          aria-label={`نوع ${label}`}
          className="fba-input fba-team-kind"
          value={kind}
          onChange={(e) => {
            setKind(e.target.value);
            setQuery('');
            setName('');
            setBadge('');
          }}
        >
          <option value="club">باشگاه</option>
          <option value="country">تیم ملی</option>
        </select>
        <input
          className="fba-input fba-team-search"
          placeholder={kind === 'club' ? 'جست‌وجوی لاتین باشگاه…' : 'جست‌وجوی کشور…'}
          aria-label={`جست‌وجوی ${label}`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <select
        aria-label={`انتخاب نشان ${label}`}
        className="fba-input"
        value={badge}
        onChange={(e) => {
          const t = options.find((t) => t.badge === e.target.value);
          setBadge(t?.badge ?? '');
          setName(t?.name ?? '');
        }}
      >
        <option value="">انتخاب نشان از فهرست…</option>
        {options
          .filter((t) => t.badge === badge && !matches.includes(t))
          .concat(matches)
          .map((t) => (
            <option key={t.badge} value={t.badge}>
              {t.name} · {t.search}
            </option>
          ))}
      </select>
      <label className="fba-team-preview-row">
        <span className="fba-team-badge-box">
          <Badge badge={badge} />
        </span>
        <input
          className="fba-input min-w-0 flex-1"
          aria-label={`نام نمایشی ${label}`}
          placeholder="نام نمایشی تیم"
          required
          maxLength={100}
          name={side}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <input type="hidden" name={`${side}_badge`} value={badge} />
    </fieldset>
  );
}
