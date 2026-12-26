import { useParams, Link } from 'react-router';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FiAward, FiBell, FiBellOff, FiClock, FiRefreshCw, FiSearch, FiX } from 'react-icons/fi';
import { useNativeDialog } from '../platform/hooks/useNativeDialog';
import { GamepadIcon } from '@/components/icons';
import client from '../api/client';
import type { Match } from './footballTeams';
import FootballScoreboard from './FootballScoreboard';
import PullHandleOrb from './football/PullHandleOrb';
import WinnersModal from './football/WinnersModal';
import {
  localizeMatchTitle,
  normalizeDigitsToAscii,
  resolveFootballLang,
} from './football/localizeMatchTitle';

interface MatchPage {
  items: Match[];
  total: number;
}

const MATCH_PAGE_SIZE = 10;

// A match only moves to the "Finished / Closed" tab once a result is recorded or it is voided.
function isMatchFinished(m: Match): boolean {
  return (
    m.status === 'drawn' || m.status === 'void' || (m.home_goals != null && m.away_goals != null)
  );
}

function MatchCard({ m }: { m: Match }) {
  const { i18n } = useTranslation();
  const lang = resolveFootballLang(i18n.language);
  const isFa = lang === 'fa';
  const textDir = isFa ? 'rtl' : 'ltr';

  const cache = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [choice, setChoice] = useState('');
  const [homeScore, setHomeScore] = useState('');
  const [awayScore, setAwayScore] = useState('');
  const [original, setOriginal] = useState<string | null>(null);
  const [winnersOpen, setWinnersOpen] = useState(false);

  const pick = useMutation({
    mutationFn: ({ value, prevChoice }: { value: string; prevChoice: string | null }) =>
      client.put(`/cabinet/football/matches/${m.id}/prediction`, {
        choice: value,
        previous_choice: prevChoice,
      }),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['football-matches'] });
      setEditing(false);
    },
    onError: () => cache.invalidateQueries({ queryKey: ['football-matches'] }),
  });

  const { confirm } = useNativeDialog();
  const withdraw = useMutation({
    mutationFn: () => client.delete(`/cabinet/football/matches/${m.id}/prediction`),
    onSuccess: () => {
      setEditing(false);
    },
    onSettled: () => cache.invalidateQueries({ queryKey: ['football-matches'] }),
  });

  const teams = [
    { id: 'home', name: m.home_team, badge: m.home_badge },
    { id: 'away', name: m.away_team, badge: m.away_badge },
  ];
  const label = (v: string) =>
    teams.find((t) => t.id === v)?.name ?? (v === 'draw' ? (isFa ? 'مساوی' : 'Draw') : v);
  const can = m.can_predict && Date.now() < Date.parse(m.starts_at) - 300000;
  const isLiveNow =
    m.status !== 'drawn' &&
    m.status !== 'void' &&
    !Number.isNaN(Date.parse(m.starts_at)) &&
    Date.now() >= Date.parse(m.starts_at);
  const isOpenLike = m.status === 'open' || m.status === 'active' || m.status === 'live';
  const localizedTitle = localizeMatchTitle(m.title, lang);

  const syncDraftFromSaved = () => {
    setOriginal(m.choice);
    setChoice(m.choice ?? '');
    if (m.prediction_mode === 'exact' && m.choice) {
      const parts = m.choice.match(/^\s*(\d{1,2})\s*[-:]\s*(\d{1,2})\s*$/);
      setHomeScore(parts?.[1] ?? '');
      setAwayScore(parts?.[2] ?? '');
    } else {
      setHomeScore('');
      setAwayScore('');
    }
  };

  const openDrawer = () => {
    if (!can) return;
    pick.reset();
    syncDraftFromSaved();
    setEditing(true);
  };

  const closeDrawer = () => {
    if (pick.isPending || withdraw.isPending) return;
    setEditing(false);
  };

  const toggleDrawer = () => {
    if (editing) closeDrawer();
    else openDrawer();
  };

  const handleScoreChange = (raw: string, setter: (v: string) => void) => {
    const ascii = normalizeDigitsToAscii(raw);
    if (/^\d{0,2}$/.test(ascii)) setter(ascii);
  };

  const handleOutcomePick = (value: string) => {
    if (pick.isPending || withdraw.isPending) return;
    pick.reset();
    const prev = editing ? original : m.choice;
    setOriginal(prev);
    setChoice(value);
    pick.mutate({ value, prevChoice: prev });
  };

  const formattedSavedChoice = m.choice
    ? m.prediction_mode === 'exact'
      ? m.choice
      : label(m.choice)
    : null;

  const canSubmitExact = homeScore.trim() !== '' && awayScore.trim() !== '' && !pick.isPending;

  return (
    <article
      data-testid={`football-match-card-${m.id}`}
      className={`fb-match-item ${can ? 'has-pull-orb' : ''}`}
      dir={textDir}
    >
      <div className="fb-card-stage">
        <FootballScoreboard
          match={m}
          variant="broadcast"
          prediction={m.choice}
          predictionLabel={m.choice && m.prediction_mode !== 'exact' ? label(m.choice) : null}
          onToggleDrawer={can ? toggleDrawer : undefined}
          drawerOpen={editing}
          isInteractive={can}
          onOpenWinners={() => setWinnersOpen(true)}
        />

        {can && (
          <PullHandleOrb
            matchId={m.id}
            expanded={editing}
            hasSavedPick={Boolean(m.choice)}
            onToggle={toggleDrawer}
            onOpen={openDrawer}
            onClose={closeDrawer}
            labelExpand={isFa ? 'باز کردن پیش‌بینی' : 'Expand prediction'}
            labelCollapse={isFa ? 'بستن پیش‌بینی' : 'Collapse prediction'}
          />
        )}
      </div>

      {/* Sliding Prediction Drawer (directly beneath card) */}
      {can && (
        <div
          id={`football-drawer-${m.id}`}
          className={`fb-drawer-collapse ${editing ? 'is-open' : ''}`}
          aria-hidden={!editing}
        >
          <div className="fb-drawer-inner">
            <div className="fb-drawer">
              <div className="fb-drawer-header">
                <h4 className="fb-drawer-title">
                  {m.choice
                    ? isFa
                      ? 'ویرایش پیش‌بینی شما'
                      : 'Update your prediction'
                    : isFa
                      ? 'ثبت پیش‌بینی شما'
                      : 'Submit your prediction'}
                </h4>
                <span className="fb-drawer-mode-tag">
                  {m.prediction_mode === 'exact'
                    ? isFa
                      ? 'نتیجه دقیق'
                      : 'Exact Score'
                    : isFa
                      ? 'برد / مساوی / باخت'
                      : 'Outcome'}
                </span>
              </div>

              {m.prediction_mode === 'exact' ? (
                <form
                  id={`football-pick-${m.id}`}
                  className="fb-exact-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!canSubmitExact) return;
                    pick.mutate({
                      value: `${homeScore.trim()}-${awayScore.trim()}`,
                      prevChoice: original,
                    });
                  }}
                >
                  {/* Strictly LTR row so inputs match Home-left / Away-right crests */}
                  <div className="fb-exact-inputs" dir="ltr">
                    <label className="fb-exact-field">
                      <span className="fb-exact-team" dir={textDir}>
                        {m.home_team}
                      </span>
                      <input
                        dir="ltr"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]{1,2}"
                        maxLength={2}
                        placeholder="0"
                        className="fb-exact-input"
                        aria-label={isFa ? `تعداد گل ${m.home_team}` : `${m.home_team} goals`}
                        value={homeScore}
                        disabled={pick.isPending || withdraw.isPending}
                        onChange={(e) => handleScoreChange(e.target.value, setHomeScore)}
                      />
                    </label>
                    <span className="fb-exact-sep" aria-hidden="true">
                      -
                    </span>
                    <label className="fb-exact-field">
                      <span className="fb-exact-team" dir={textDir}>
                        {m.away_team}
                      </span>
                      <input
                        dir="ltr"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]{1,2}"
                        maxLength={2}
                        placeholder="0"
                        className="fb-exact-input"
                        aria-label={isFa ? `تعداد گل ${m.away_team}` : `${m.away_team} goals`}
                        value={awayScore}
                        disabled={pick.isPending || withdraw.isPending}
                        onChange={(e) => handleScoreChange(e.target.value, setAwayScore)}
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    data-testid={`football-submit-${m.id}`}
                    className="fb-submit-btn"
                    disabled={!canSubmitExact || withdraw.isPending}
                  >
                    {pick.isPending && <span className="fb-inline-spinner" aria-hidden="true" />}
                    <span>
                      {m.choice
                        ? isFa
                          ? 'به‌روزرسانی پیش‌بینی'
                          : 'Update Prediction'
                        : isFa
                          ? 'ثبت پیش‌بینی'
                          : 'Submit Prediction'}
                    </span>
                  </button>
                </form>
              ) : (
                <div className="fb-outcome-grid" dir="ltr">
                  {[
                    { id: 'home', text: m.home_team },
                    { id: 'draw', text: isFa ? 'مساوی' : 'Draw' },
                    { id: 'away', text: m.away_team },
                  ].map((opt) => {
                    const isSelected = choice === opt.id;
                    const isSubmittingThis = pick.isPending && isSelected;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`football-submit-${m.id}-${opt.id}`}
                        className={`fb-outcome-btn ${isSelected ? 'is-selected' : ''}`}
                        aria-pressed={isSelected}
                        disabled={pick.isPending || withdraw.isPending}
                        onClick={() => handleOutcomePick(opt.id)}
                      >
                        {isSubmittingThis ? (
                          <span className="fb-inline-spinner" aria-hidden="true" />
                        ) : (
                          <span className="fb-outcome-label" dir={textDir}>
                            {opt.text}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {m.choice && formattedSavedChoice && (
                <div className="fb-drawer-footer">
                  <span className="fb-saved-pick">
                    {isFa ? 'پیش‌بینی ثبت‌شده:' : 'Saved pick:'}{' '}
                    <b dir={m.prediction_mode === 'exact' ? 'ltr' : textDir}>
                      {formattedSavedChoice}
                    </b>
                  </span>
                  <button
                    type="button"
                    className="fb-withdraw-btn"
                    disabled={withdraw.isPending || pick.isPending}
                    onClick={async () => {
                      if (
                        await confirm(
                          isFa
                            ? 'از این مسابقه انصراف می‌دهید؟ پیش‌بینی ثبت‌شده حذف می‌شود.'
                            : 'Withdraw from this match? Your saved prediction will be removed.',
                        )
                      ) {
                        withdraw.mutate();
                      }
                    }}
                  >
                    <FiX aria-hidden="true" />
                    <span>{isFa ? 'انصراف' : 'Withdraw'}</span>
                  </button>
                </div>
              )}

              {pick.isError && (
                <p className="fb-inline-alert" role="alert">
                  {isFa
                    ? 'ثبت نشد. پیش‌بینی فعلی و مهلت مسابقه را بررسی کنید.'
                    : 'Could not save prediction. Check the current pick and deadline.'}
                </p>
              )}
              {withdraw.isError && (
                <p className="fb-inline-alert" role="alert">
                  {isFa
                    ? 'انصراف ثبت نشد. مهلت مسابقه را بررسی کنید.'
                    : 'Could not withdraw. Check the match deadline.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Locked notice when match is still open/active/live but prediction window closed */}
      {!can && isOpenLike && (
        <div className="fb-locked-notice">
          <FiClock className="fb-locked-icon" aria-hidden="true" />
          <span>
            {isLiveNow
              ? isFa
                ? 'مسابقه شروع شده — ثبت پیش‌بینی بسته است.'
                : 'Match started — predictions are closed.'
              : isFa
                ? 'ثبت پیش‌بینی برای این مسابقه بسته است.'
                : 'Predictions are closed for this match.'}
          </span>
        </div>
      )}

      {/* Existing reward status banner for drawn matches */}
      {m.status === 'drawn' && m.is_winner ? (
        <div className="fb-reward-banner is-winner">
          <FiAward className="fb-reward-icon" aria-hidden="true" />
          <span>
            {isFa
              ? `برنده شدید${m.reward_status === 'delivered' ? ' · جایزه تحویل شد' : ' · جایزه در انتظار تحویل است'}`
              : `You won${m.reward_status === 'delivered' ? ' · Prize delivered' : ' · Prize pending delivery'}`}
          </span>
        </div>
      ) : m.status === 'drawn' && m.choice ? (
        <p className="fb-reward-banner is-missed">
          {isFa ? 'این بار برنده نشدید.' : 'Not a winner this time.'}
        </p>
      ) : null}

      <WinnersModal
        match={m}
        localizedTitle={localizedTitle}
        lang={lang}
        open={winnersOpen}
        onClose={() => setWinnersOpen(false)}
      />
    </article>
  );
}

export default function FootballMatches({ showEmpty = false }: { showEmpty?: boolean }) {
  const { i18n } = useTranslation();
  const lang = resolveFootballLang(i18n.language);
  const isFa = lang === 'fa';
  const textDir = isFa ? 'rtl' : 'ltr';

  const { matchId } = useParams();
  const [section, setSection] = useState<'available' | 'closed'>('available');
  const [page, setPage] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  const alerts = useQuery({
    queryKey: ['football-alerts'],
    queryFn: async () =>
      (await client.get<{ enabled: boolean; available: boolean }>('/cabinet/football/alerts')).data,
    retry: false,
  });
  const changeAlerts = useMutation({
    mutationFn: (enabled: boolean) => client.put('/cabinet/football/alerts', { enabled }),
    onSuccess: () => alerts.refetch(),
  });
  const q = useQuery({
    queryKey: matchId ? ['football-matches', matchId] : ['football-matches', section, search, page],
    queryFn: async (): Promise<MatchPage> => {
      if (matchId) {
        const items = (
          await client.get<Match[]>('/cabinet/football/matches', { params: { match_id: matchId } })
        ).data;
        return { items, total: items.length };
      }
      try {
        return (
          await client.get<MatchPage>('/cabinet/football/matches/page', {
            params: {
              section,
              q: search || undefined,
              offset: page * MATCH_PAGE_SIZE,
              limit: MATCH_PAGE_SIZE,
            },
          })
        ).data;
      } catch (error) {
        const status = (error as { response?: { status?: number } }).response?.status;
        if (status !== 404 && status !== 405) throw error;
        const legacy = (await client.get<Match[]>('/cabinet/football/matches')).data;
        const term = search.toLocaleLowerCase();
        const filtered = legacy
          .filter((m) => (section === 'available' ? !isMatchFinished(m) : isMatchFinished(m)))
          .filter(
            (m) =>
              !term ||
              `${m.title ?? ''} ${m.home_team} ${m.away_team}`.toLocaleLowerCase().includes(term),
          );
        return {
          items: filtered.slice(page * MATCH_PAGE_SIZE, (page + 1) * MATCH_PAGE_SIZE),
          total: filtered.length,
        };
      }
    },
    retry: false,
    refetchInterval: 30000,
  });

  const pageCount = Math.max(1, Math.ceil((q.data?.total ?? 0) / MATCH_PAGE_SIZE));
  const firstItem = (q.data?.total ?? 0) === 0 ? 0 : page * MATCH_PAGE_SIZE + 1;
  const lastItem = Math.min((page + 1) * MATCH_PAGE_SIZE, q.data?.total ?? 0);
  const numFmt = (n: number) => (isFa ? n.toLocaleString('fa-IR') : String(n));

  useEffect(() => {
    if (page >= pageCount) setPage(Math.max(0, pageCount - 1));
  }, [page, pageCount]);

  if (q.isError && (q.error as { response?: { status: number } }).response?.status === 404) {
    return showEmpty ? (
      <div className="fb-state-card col-span-full" dir={textDir}>
        {isFa ? 'مسابقه‌ای در دسترس نیست.' : 'No matches available.'}
      </div>
    ) : null;
  }

  return (
    <section dir={textDir} className="contents">
      {matchId && (
        <div className="col-span-full">
          <Link className="fb-back-link" to="/contests">
            {isFa ? 'همهٔ مسابقه‌ها' : 'All matches'}
          </Link>
        </div>
      )}

      {/* Section Header */}
      <div className="fb-section-header col-span-full">
        <h2 className="fb-section-title">
          <GamepadIcon className="h-5 w-5 text-[#72FF3A]" />
          <span>{isFa ? 'پیش‌بینی فوتبال' : 'Football Predictions'}</span>
        </h2>
        {alerts.data?.available && (
          <button
            type="button"
            className={`fb-alerts-btn ${alerts.data.enabled ? 'is-enabled' : ''}`}
            disabled={changeAlerts.isPending}
            onClick={() => changeAlerts.mutate(!alerts.data.enabled)}
          >
            {alerts.data.enabled ? (
              <>
                <FiBellOff aria-hidden="true" />
                <span>{isFa ? 'خاموش کردن اعلان مسابقه‌ها' : 'Disable match alerts'}</span>
              </>
            ) : (
              <>
                <FiBell aria-hidden="true" />
                <span>{isFa ? 'اطلاع از مسابقه‌های جدید' : 'Notify new matches'}</span>
              </>
            )}
          </button>
        )}
      </div>

      {changeAlerts.isError && (
        <p className="fb-inline-alert col-span-full" role="alert">
          {isFa ? 'تغییر اعلان ذخیره نشد.' : 'Could not update alert preference.'}
        </p>
      )}

      {/* Segmented Tabs + Search */}
      {!matchId && (
        <div className="fb-controls-wrap col-span-full">
          <div
            className="fb-tabs-bar"
            role="tablist"
            aria-label={isFa ? 'دسته مسابقه‌ها' : 'Match categories'}
          >
            <button
              type="button"
              role="tab"
              aria-selected={section === 'available'}
              className={`fb-tab-btn ${section === 'available' ? 'is-active' : ''}`}
              onClick={() => {
                setSection('available');
                setPage(0);
              }}
            >
              <span>{isFa ? 'قابل پیش‌بینی' : 'Upcoming & Live'}</span>
              {section === 'available' && !q.isLoading && !q.isError && q.data && (
                <span className="fb-tab-count">({numFmt(q.data.total)})</span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === 'closed'}
              className={`fb-tab-btn ${section === 'closed' ? 'is-active' : ''}`}
              onClick={() => {
                setSection('closed');
                setPage(0);
              }}
            >
              <span>{isFa ? 'نتایج و مسابقه‌های بسته' : 'Finished'}</span>
              {section === 'closed' && !q.isLoading && !q.isError && q.data && (
                <span className="fb-tab-count">({numFmt(q.data.total)})</span>
              )}
            </button>
          </div>

          <form
            role="search"
            className="fb-search-row"
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(searchInput.trim());
              setPage(0);
            }}
          >
            <div className="fb-search-input-wrap">
              <FiSearch className="fb-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="fb-search-input"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={isFa ? 'جست‌وجوی نام مسابقه یا تیم' : 'Search match or team'}
                aria-label={isFa ? 'جست‌وجوی مسابقه‌ها' : 'Search matches'}
              />
            </div>
            <button type="submit" className="fb-search-btn">
              {isFa ? 'جست‌وجو' : 'Search'}
            </button>
            {search && (
              <button
                type="button"
                className="fb-search-clear"
                onClick={() => {
                  setSearchInput('');
                  setSearch('');
                  setPage(0);
                }}
              >
                {isFa ? 'پاک‌کردن' : 'Clear'}
              </button>
            )}
          </form>
        </div>
      )}

      {/* States: Loading / Error / Empty / Match Cards */}
      {q.isLoading ? (
        <div className="fb-state-card col-span-full" role="status">
          <span className="fb-inline-spinner" aria-hidden="true" />
          <span>{isFa ? 'در حال دریافت مسابقه‌ها…' : 'Loading matches…'}</span>
        </div>
      ) : q.isError ? (
        <div className="fb-state-card is-error col-span-full" role="alert">
          <span>{isFa ? 'دریافت مسابقه‌ها ناموفق بود.' : 'Failed to load football matches.'}</span>
          <button type="button" className="fb-retry-btn" onClick={() => void q.refetch()}>
            <FiRefreshCw aria-hidden="true" />
            <span>{isFa ? 'تلاش دوباره' : 'Retry'}</span>
          </button>
        </div>
      ) : !q.data?.items.length ? (
        matchId ? (
          showEmpty ? (
            <div className="fb-state-card col-span-full">
              {isFa ? 'این مسابقه در دسترس نیست.' : 'This match is not available.'}
            </div>
          ) : null
        ) : (
          <div className="fb-state-card col-span-full">
            {search
              ? isFa
                ? 'مسابقه‌ای با این جست‌وجو پیدا نشد.'
                : 'No matches found for this search.'
              : section === 'available'
                ? isFa
                  ? 'فعلاً مسابقهٔ قابل پیش‌بینی وجود ندارد.'
                  : 'No upcoming or live matches right now.'
                : isFa
                  ? 'نتیجه یا مسابقهٔ بسته‌ای برای نمایش نیست.'
                  : 'No finished matches to display.'}
          </div>
        )
      ) : (
        q.data.items.map((m) => <MatchCard key={m.id} m={m} />)
      )}

      {/* Pagination Bar */}
      {!matchId && !q.isLoading && !q.isError && (q.data?.total ?? 0) > 0 && (
        <div className="fb-pagination col-span-full">
          <span className="fb-pagination-info">
            {isFa
              ? `نمایش ${numFmt(firstItem)} تا ${numFmt(lastItem)} از ${numFmt(q.data?.total ?? 0)} مسابقه`
              : `Showing ${numFmt(firstItem)}–${numFmt(lastItem)} of ${numFmt(q.data?.total ?? 0)}`}
          </span>
          <div className="fb-pagination-actions">
            <button
              type="button"
              className="fb-page-btn"
              disabled={page === 0}
              onClick={() => setPage((value) => Math.max(0, value - 1))}
            >
              {isFa ? 'قبلی' : 'Prev'}
            </button>
            <span className="fb-pagination-info">
              {isFa
                ? `صفحه ${numFmt(page + 1)} از ${numFmt(pageCount)}`
                : `Page ${numFmt(page + 1)} of ${numFmt(pageCount)}`}
            </span>
            <button
              type="button"
              className="fb-page-btn"
              disabled={page + 1 >= pageCount}
              onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}
            >
              {isFa ? 'بعدی' : 'Next'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function FootballMatchPage() {
  return <FootballMatches showEmpty />;
}
