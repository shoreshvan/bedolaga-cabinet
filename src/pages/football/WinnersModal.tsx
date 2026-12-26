import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { FiAward, FiRefreshCw, FiX } from 'react-icons/fi';
import client from '../../api/client';
import type { Match } from '../footballTeams';
import type { FootballUiLang } from './localizeMatchTitle';

export interface PublicWinnerList {
  items: { display_name: string }[];
  total: number;
}

interface WinnersModalProps {
  match: Match;
  localizedTitle: string;
  lang: FootballUiLang;
  open: boolean;
  onClose: () => void;
}

export default function WinnersModal({
  match,
  localizedTitle,
  lang,
  open,
  onClose,
}: WinnersModalProps) {
  const isFa = lang === 'fa';
  const winners = useQuery({
    queryKey: ['football-public-winners', match.id],
    queryFn: async () =>
      (await client.get<PublicWinnerList>(`/cabinet/football/matches/${match.id}/winners`)).data,
    enabled: open && match.status === 'drawn',
    retry: false,
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const items = winners.data?.items ?? [];
  const totalCount = winners.data?.total ?? match.winner_count ?? items.length;
  const formattedCount = isFa ? totalCount.toLocaleString('fa-IR') : String(totalCount);

  return createPortal(
    <div
      className="fb-winners-backdrop"
      dir={isFa ? 'rtl' : 'ltr'}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`fb-winners-title-${match.id}`}
      onClick={onClose}
    >
      <div className="fb-winners-modal" onClick={(e) => e.stopPropagation()}>
        <header className="fb-winners-header">
          <div className="fb-winners-title-wrap">
            <span className="fb-winners-trophy" aria-hidden="true">
              <FiAward />
            </span>
            <div className="min-w-0">
              <h3 id={`fb-winners-title-${match.id}`} className="fb-winners-title">
                {isFa ? `برندگان مسابقه (${formattedCount})` : `Match Winners (${formattedCount})`}
              </h3>
              <p className="fb-winners-subtitle">{localizedTitle}</p>
            </div>
          </div>
          <button
            type="button"
            className="fb-winners-close"
            onClick={onClose}
            aria-label={isFa ? 'بستن پنجره برندگان' : 'Close winners dialog'}
          >
            <FiX aria-hidden="true" />
          </button>
        </header>

        <div className="fb-winners-body">
          {winners.isPending ? (
            <div className="fb-winners-state">
              <span className="fb-inline-spinner" aria-hidden="true" />
              <span>{isFa ? 'در حال دریافت فهرست برندگان…' : 'Loading winners…'}</span>
            </div>
          ) : winners.isError ? (
            <div className="fb-winners-state is-error" role="alert">
              <span>{isFa ? 'دریافت فهرست برندگان ناموفق بود.' : 'Could not load winners.'}</span>
              <button
                type="button"
                className="fb-winners-retry"
                onClick={() => void winners.refetch()}
              >
                <FiRefreshCw aria-hidden="true" />
                {isFa ? 'تلاش دوباره' : 'Retry'}
              </button>
            </div>
          ) : items.length === 0 ? (
            <p className="fb-winners-state">
              {isFa
                ? 'برای این مسابقه برنده‌ای ثبت نشده است.'
                : 'No winners recorded for this match.'}
            </p>
          ) : (
            <ol className="fb-winners-rows">
              {items.map((winner, index) => (
                <li key={`${winner.display_name}-${index}`} className="fb-winners-row">
                  <span className="fb-winners-rank" aria-hidden="true">
                    {isFa ? (index + 1).toLocaleString('fa-IR') : index + 1}
                  </span>
                  <span className="fb-winners-name">{winner.display_name}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
