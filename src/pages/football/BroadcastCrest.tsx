import { useMemo, useState } from 'react';
import { FiShield } from 'react-icons/fi';

const LOGO_REVISION = '5ab11fed47427b3003f4b276554491fe683387b1';

// Module-level cache of winning URLs per badge key so re-renders stay instant.
const winningUrlCache = new Map<string, string>();

const SPECIAL_FLAG_EMOJI: Record<string, string> = {
  'gb-eng': '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  'gb-sct': '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
  'gb-wls': '🏴󠁧󠁢󠁷󠁬󠁳󠁿',
};

function codeToFlagEmoji(rawCode: string): string {
  const code = rawCode.trim().toLowerCase();
  if (SPECIAL_FLAG_EMOJI[code]) return SPECIAL_FLAG_EMOJI[code];
  if (!/^[a-z]{2}$/.test(code)) return '🏳️';
  const base = 0x1f1e6;
  return String.fromCodePoint(base + (code.charCodeAt(0) - 97), base + (code.charCodeAt(1) - 97));
}

function isEmojiBadge(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 16 || trimmed.includes('/') || trimmed.includes(':')) {
    return false;
  }
  return /\p{Extended_Pictographic}/u.test(trimmed);
}

function toSafeInlineDataUri(value: string): string | null {
  const trimmed = value.trim();
  if (
    /^data:image\/(png|jpe?g|gif|webp|avif|svg\+xml|x-icon|vnd\.microsoft\.icon)[;,]/i.test(trimmed)
  ) {
    return trimmed;
  }
  if (/^(<\?xml[\s\S]*?)?<svg[\s>]/i.test(trimmed)) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(trimmed)}`;
  }
  return null;
}

function getTeamMonogram(teamName: string): string {
  const cleaned = teamName.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim();
  if (!cleaned) return 'FC';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function encodePathSegments(path: string): string {
  return path
    .replace(/^\/+/, '')
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(decodeURIComponentSafe(segment)))
    .join('/');
}

function decodeURIComponentSafe(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function buildCandidates(badge: string): { isFlag: boolean; candidates: string[] } {
  const trimmed = badge.trim();
  if (trimmed.startsWith('flag:')) {
    const code = trimmed.slice(5).trim().toLowerCase();
    if (!/^[a-z0-9-]{2,10}$/.test(code)) return { isFlag: true, candidates: [] };
    return {
      isFlag: true,
      candidates: [`https://flagcdn.com/w80/${code}.png`, `https://flagcdn.com/${code}.svg`],
    };
  }

  // Absolute URL: enforce HTTPS only.
  if (/^[a-z]+:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') return { isFlag: false, candidates: [] };
      const safePath = encodePathSegments(parsed.pathname);
      return {
        isFlag: false,
        candidates: [`https://${parsed.host}/${safePath}${parsed.search}`],
      };
    } catch {
      return { isFlag: false, candidates: [] };
    }
  }

  // Relative club logo path.
  const encoded = encodePathSegments(trimmed);
  if (!encoded) return { isFlag: false, candidates: [] };
  const primary = `https://raw.githubusercontent.com/JoseArroyave/football-logos/${LOGO_REVISION}/logos/${encoded}`;
  const cdn = `https://cdn.jsdelivr.net/gh/JoseArroyave/football-logos@${LOGO_REVISION}/logos/${encoded}`;
  return { isFlag: false, candidates: [primary, cdn] };
}

interface BroadcastCrestProps {
  badge: string | null;
  teamName: string;
  side: 'home' | 'away';
}

export default function BroadcastCrest(props: BroadcastCrestProps) {
  const key = props.badge?.trim() ?? '';
  return <BroadcastCrestInner key={key} {...props} trimmed={key} />;
}

function BroadcastCrestInner({
  badge: _badge,
  teamName,
  side,
  trimmed,
}: BroadcastCrestProps & { trimmed: string }) {
  const accentColor = side === 'home' ? '#1F9BFF' : '#FF2E6A';
  const inlineUri = useMemo(() => (trimmed ? toSafeInlineDataUri(trimmed) : null), [trimmed]);
  const emoji = useMemo(
    () => (trimmed && !inlineUri && isEmojiBadge(trimmed) ? trimmed : null),
    [trimmed, inlineUri],
  );
  const resolved = useMemo(() => {
    if (!trimmed || inlineUri || emoji) return { isFlag: false, candidates: [] as string[] };
    return buildCandidates(trimmed);
  }, [trimmed, inlineUri, emoji]);

  const orderedCandidates = useMemo(() => {
    if (!trimmed || resolved.candidates.length === 0) return [];
    const cached = winningUrlCache.get(trimmed);
    if (cached && resolved.candidates.includes(cached)) {
      return [cached, ...resolved.candidates.filter((c) => c !== cached)];
    }
    return resolved.candidates;
  }, [trimmed, resolved.candidates]);

  const [candidateIdx, setCandidateIdx] = useState(0);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [inlineFailed, setInlineFailed] = useState(false);

  // 1) Emoji badge
  if (emoji) {
    return (
      <span className="fb-crest-emoji" role="img" aria-label={teamName}>
        {emoji}
      </span>
    );
  }

  // 2) Inline SVG / XML / data:image URI
  if (inlineUri && !inlineFailed) {
    return (
      <img
        src={inlineUri}
        alt={teamName}
        className="fb-crest-img fb-crest-img-club"
        onError={() => setInlineFailed(true)}
      />
    );
  }

  const activeUrl = orderedCandidates[candidateIdx] ?? null;

  // 3) Flag fallback emoji when all CDN URLs fail
  if (resolved.isFlag && !activeUrl) {
    const code = trimmed.slice(5).trim().toLowerCase();
    return (
      <span className="fb-crest-flag-emoji" role="img" aria-label={teamName}>
        {codeToFlagEmoji(code)}
      </span>
    );
  }

  // 4) Network image (flag or club logo) with candidate probing & cache
  if (activeUrl) {
    const isReady = loadedSrc === activeUrl;
    return (
      <span className="fb-crest-media">
        {!isReady && (
          <span
            className="fb-crest-spinner"
            style={{ borderTopColor: accentColor }}
            aria-hidden="true"
          />
        )}
        <img
          key={activeUrl}
          src={activeUrl}
          alt={teamName}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className={`fb-crest-img ${resolved.isFlag ? 'fb-crest-img-flag' : 'fb-crest-img-club'} ${isReady ? 'is-loaded' : 'is-loading'}`}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth > 0) {
              winningUrlCache.set(trimmed, activeUrl);
              setLoadedSrc(activeUrl);
            } else {
              if (winningUrlCache.get(trimmed) === activeUrl) {
                winningUrlCache.delete(trimmed);
              }
              setCandidateIdx((prev) => prev + 1);
            }
          }}
          onError={() => {
            if (winningUrlCache.get(trimmed) === activeUrl) {
              winningUrlCache.delete(trimmed);
            }
            setCandidateIdx((prev) => prev + 1);
          }}
        />
      </span>
    );
  }

  // 5) Final fallback: tinted shield icon + 2-letter monogram
  return (
    <span
      className="fb-crest-fallback"
      style={{ color: accentColor }}
      role="img"
      aria-label={teamName}
    >
      <FiShield className="fb-crest-fallback-shield" aria-hidden="true" />
      <span className="fb-crest-fallback-monogram" aria-hidden="true">
        {getTeamMonogram(teamName)}
      </span>
    </span>
  );
}
