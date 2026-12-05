import { ChangeEvent, FC, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { formatDistanceToNowStrict } from 'date-fns';
import { ExternalLinkIcon, SearchIcon, XIcon } from 'lucide-react';

import Container from '../../components/v2/ui/Container';
import Flag from '../../components/v2/ui/Flag';
import Notice from '../../components/v2/ui/Notice';
import SectionHeader from '../../components/v2/ui/SectionHeader';
import StatusFlag from '../../components/v2/ui/StatusFlag';
import PageMasthead from '../../components/v2/layout/PageMasthead';
import { services } from '../../data/cms';
import { SITE_URL } from '../../lib/brand';
import { cn } from '../../lib/utils';
import {
  displayStateFor,
  SERVICE_STATES,
  STATE_DESCRIPTIONS,
  STATE_LABELS,
  useServiceStatus,
  type DisplayState,
  type ServiceStatusResult,
  type ServiceState,
} from '../../lib/serviceStatus';

const FILTERS: DisplayState[] = [...SERVICE_STATES, 'pending'];

/** Problems first, so the list answers "what's broken?" at a glance. */
const SORT_ORDER: Record<DisplayState, number> = {
  down: 0,
  maintenance: 1,
  degraded: 2,
  unsupported: 3,
  pending: 4,
  operational: 5,
};

const HISTORY_COLORS: Record<ServiceState, string> = {
  operational: 'bg-success-500',
  maintenance: 'bg-warning-500',
  degraded: 'bg-ed-gold',
  down: 'bg-ed-red',
  unsupported: 'bg-ed-rule-strong',
};

const hostOf = (url: string) => {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return url;
  }
};

const ago = (iso: string) =>
  formatDistanceToNowStrict(new Date(iso), { addSuffix: true });

/** One service URL, with every service that links to it. */
interface Row {
  url: string;
  name: string;
  agency: string | null;
  category: string;
  state: DisplayState;
  result: ServiceStatusResult | undefined;
}

const HistoryStrip: FC<{ history: ServiceStatusResult['history'] }> = ({
  history,
}) => {
  const counts = history.reduce<Partial<Record<ServiceState, number>>>(
    (acc, entry) => ({ ...acc, [entry.s]: (acc[entry.s] ?? 0) + 1 }),
    {}
  );
  const summary = (Object.entries(counts) as [ServiceState, number][])
    .map(([state, count]) => `${count} ${STATE_LABELS[state].toLowerCase()}`)
    .join(', ');
  return (
    <div
      role='img'
      aria-label={`Last ${history.length} checks: ${summary}`}
      className='flex h-4 items-end gap-[2px]'
    >
      {history.map(entry => (
        <span
          key={entry.t}
          title={`${STATE_LABELS[entry.s]} · ${new Date(entry.t).toLocaleString()}`}
          className={cn('h-full w-[5px]', HISTORY_COLORS[entry.s])}
        />
      ))}
    </div>
  );
};

const ServiceStatusPage: FC = () => {
  const { t } = useTranslation('common');
  const { status, error, loading } = useServiceStatus();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<DisplayState | ''>('');

  const rows = useMemo<Row[]>(() => {
    const byUrl = new Map<string, Row>();
    for (const service of Object.values(services).flat()) {
      if (service.published === false || byUrl.has(service.url)) continue;
      byUrl.set(service.url, {
        url: service.url,
        name: service.service,
        agency: service.agency ?? null,
        category: service.category.name,
        state: displayStateFor(status, service.url),
        result: status?.results[service.url],
      });
    }
    return [...byUrl.values()].sort(
      (a, b) =>
        SORT_ORDER[a.state] - SORT_ORDER[b.state] ||
        a.name.localeCompare(b.name)
    );
  }, [status]);

  const counts = useMemo(() => {
    const map = Object.fromEntries(FILTERS.map(state => [state, 0])) as Record<
      DisplayState,
      number
    >;
    rows.forEach(row => (map[row.state] += 1));
    return map;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(
      row =>
        (!filter || row.state === filter) &&
        (!q ||
          [row.name, row.agency, row.category, row.url].some(value =>
            value?.toLowerCase().includes(q)
          ))
    );
  }, [rows, search, filter]);

  const problems = counts.down + counts.maintenance + counts.degraded;
  const title = t('serviceStatus.title', 'Service status');
  const lede = t(
    'serviceStatus.lede',
    'Is the online government service you need working right now? We check every service listed on BetterGov.ph on a schedule and show whether it is live, under maintenance or down.'
  );

  return (
    <main className='min-h-screen bg-white font-sans-ed text-ed-ink antialiased'>
      <Helmet>
        <title>{title} | BetterGov.ph</title>
        <meta name='description' content={lede} />
        <link rel='canonical' href={`${SITE_URL}/services/status`} />
      </Helmet>

      <PageMasthead variant='hero' title={title} lede={lede}>
        {status?.updatedAt && (
          <p className='mt-5 font-mono-ed text-[11px] uppercase tracking-[0.12em] text-white/80'>
            {t('serviceStatus.lastChecked', 'Last checked')}{' '}
            {ago(status.updatedAt)} ·{' '}
            {t('serviceStatus.cadence', 'each service about every {{n}} min', {
              n: status.checkEveryMinutes,
            })}
          </p>
        )}
      </PageMasthead>

      <section className='py-14 max-md:py-6'>
        <Container>
          {error && (
            <Notice
              role='status'
              tag={t('serviceStatus.unavailableTag', 'Status unavailable')}
              title={t(
                'serviceStatus.unavailableTitle',
                'We can’t load the latest status right now.'
              )}
              className='mb-10'
            >
              <p className='mt-2 text-sm text-ed-ink-2'>
                {t(
                  'serviceStatus.unavailableBody',
                  'The services below may still be working. Try again in a few minutes.'
                )}
              </p>
            </Notice>
          )}

          {!loading && !error && (
            <p
              role='status'
              className='mb-10 font-serif-ed text-[22px] font-semibold leading-snug text-ed-ink max-md:text-lg'
            >
              {status?.updatedAt === null
                ? t(
                    'serviceStatus.noChecksYet',
                    'The first checks are still running. Status will appear here shortly.'
                  )
                : problems === 0
                  ? t(
                      'serviceStatus.allClear',
                      'No reported problems: every service we could check is live.'
                    )
                  : t(
                      'serviceStatus.problems',
                      '{{down}} down, {{maintenance}} under maintenance and {{degraded}} having issues.',
                      {
                        down: counts.down,
                        maintenance: counts.maintenance,
                        degraded: counts.degraded,
                      }
                    )}
            </p>
          )}

          <div className='grid grid-cols-[220px_1fr] gap-10 max-lg:grid-cols-1'>
            <aside className='max-lg:order-first'>
              <div className='sticky top-6'>
                <SectionHeader
                  label={t('serviceStatus.filterLabel', 'Filter by status')}
                />
                <div className='space-y-0.5 max-lg:flex max-lg:flex-wrap max-lg:gap-1 max-lg:space-y-0'>
                  {(['', ...FILTERS] as const).map(state => {
                    const active = filter === state;
                    return (
                      <button
                        key={state || 'all'}
                        type='button'
                        aria-pressed={active}
                        onClick={() => setFilter(state)}
                        title={state ? STATE_DESCRIPTIONS[state] : undefined}
                        className={cn(
                          'flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition-colors max-lg:w-auto',
                          active
                            ? 'bg-ed-navy text-white'
                            : 'text-ed-ink hover:bg-ed-paper-2'
                        )}
                      >
                        <span>
                          {state
                            ? t(
                                `serviceStatus.state.${state}`,
                                STATE_LABELS[state]
                              )
                            : t('serviceStatus.all', 'All services')}
                        </span>
                        <span
                          className={cn(
                            'font-mono-ed text-[10px]',
                            active ? 'text-white/70' : 'text-ed-ink-3'
                          )}
                        >
                          {state ? counts[state] : rows.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>

            <div>
              <div className='mb-6 flex items-center justify-between gap-4 max-sm:flex-col max-sm:items-start'>
                <div className='relative max-w-md flex-1 max-sm:w-full'>
                  <SearchIcon
                    size={14}
                    aria-hidden='true'
                    className='absolute left-3 top-1/2 -translate-y-1/2 text-ed-ink-3'
                  />
                  <input
                    type='search'
                    aria-label={t(
                      'serviceStatus.searchLabel',
                      'Search services or agencies'
                    )}
                    placeholder={t(
                      'serviceStatus.searchPlaceholder',
                      'Search services or agencies…'
                    )}
                    value={search}
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      setSearch(e.target.value)
                    }
                    className='w-full border border-ed-rule bg-white py-2.5 pl-8 pr-8 font-sans-ed text-sm text-ed-ink placeholder:text-ed-ink-4 focus:border-ed-ink focus:outline-none'
                  />
                  {search && (
                    <button
                      type='button'
                      aria-label={t(
                        'serviceStatus.clearSearch',
                        'Clear search'
                      )}
                      onClick={() => setSearch('')}
                      className='absolute right-3 top-1/2 -translate-y-1/2 text-ed-ink-3 hover:text-ed-ink'
                    >
                      <XIcon size={13} />
                    </button>
                  )}
                </div>
                <div className='font-mono-ed text-[11px] uppercase tracking-[0.12em] text-ed-ink-3'>
                  {loading
                    ? t('serviceStatus.loading', 'Loading status…')
                    : `${filtered.length} ${filtered.length === 1 ? 'service' : 'services'}`}
                </div>
              </div>

              {filtered.length === 0 ? (
                <div className='py-16 text-center'>
                  <p className='text-sm text-ed-ink-3'>
                    {t(
                      'serviceStatus.noMatches',
                      'No services match this filter.'
                    )}
                  </p>
                  <button
                    type='button'
                    onClick={() => {
                      setSearch('');
                      setFilter('');
                    }}
                    className='mt-3 text-[13px] font-medium text-ed-navy hover:underline'
                  >
                    {t('serviceStatus.clearFilters', 'Clear filters')}
                  </button>
                </div>
              ) : (
                <ul className='divide-y divide-ed-rule border-t border-ed-rule'>
                  {filtered.map(row => (
                    <li
                      key={row.url}
                      className='grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 py-4 max-md:grid-cols-1'
                    >
                      <div className='min-w-0'>
                        <div className='flex flex-wrap items-center gap-2'>
                          <StatusFlag state={row.state} />
                          <Flag variant='outline'>{row.category}</Flag>
                        </div>
                        <a
                          href={row.url}
                          target='_blank'
                          rel='noopener noreferrer'
                          className='mt-2 inline-flex items-start gap-1 text-[15px] font-medium leading-snug text-ed-ink hover:text-ed-navy hover:underline'
                        >
                          {row.name}
                          <ExternalLinkIcon
                            size={12}
                            aria-hidden='true'
                            className='mt-1 shrink-0'
                          />
                          <span className='sr-only'>
                            {t(
                              'serviceStatus.opensNewTab',
                              '(opens in a new tab)'
                            )}
                          </span>
                        </a>
                        <div className='mt-0.5 font-mono-ed text-[11px] text-ed-ink-3'>
                          {row.agency ? `${row.agency} · ` : ''}
                          {hostOf(row.url)}
                        </div>
                        {row.result && (
                          <p className='mt-1.5 text-[13px] leading-snug text-ed-ink-2'>
                            {row.result.reason}
                          </p>
                        )}
                      </div>

                      <div className='flex flex-col items-end gap-1.5 text-right max-md:items-start max-md:text-left'>
                        {row.result ? (
                          <>
                            <HistoryStrip history={row.result.history} />
                            <div className='font-mono-ed text-[10px] uppercase tracking-[0.1em] text-ed-ink-3'>
                              {t('serviceStatus.checked', 'Checked')}{' '}
                              {ago(row.result.checkedAt)}
                              {row.result.httpStatus !== null &&
                                ` · ${(row.result.responseMs / 1000).toFixed(1)} s`}
                            </div>
                          </>
                        ) : (
                          <div className='font-mono-ed text-[10px] uppercase tracking-[0.1em] text-ed-ink-4'>
                            {t('serviceStatus.notChecked', 'Not checked yet')}
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className='mt-14'>
                <SectionHeader
                  label={t('serviceStatus.howLabel', 'How we check')}
                />
                <div className='max-w-[68ch] space-y-3 text-[15px] leading-relaxed text-ed-ink-2'>
                  <p>
                    {t(
                      'serviceStatus.how1',
                      'A BetterGov.ph checker visits each service’s link on a schedule. Many government sites show a maintenance page while still answering normally, so we also read the page’s title and headings for notices such as “Under maintenance” or “Pansamantalang hindi available”.'
                    )}
                  </p>
                  <p>
                    {t(
                      'serviceStatus.how2',
                      'A service is marked down only after it fails two checks in a row. Some sites block automated visitors, or use a security certificate our checker can’t verify; we mark those “Unsupported”. That says nothing about whether the site works: it may open fine in your browser.'
                    )}
                  </p>
                  <p>
                    {t(
                      'serviceStatus.how3',
                      'This page is unofficial and may lag behind the real status by up to an hour. For announcements, check the agency’s own website or social media.'
                    )}
                  </p>
                </div>
                <dl className='mt-6 grid gap-3 sm:grid-cols-2'>
                  {FILTERS.map(state => (
                    <div key={state} className='flex items-start gap-3'>
                      <dt className='shrink-0'>
                        <StatusFlag state={state} />
                      </dt>
                      <dd className='text-[13px] leading-snug text-ed-ink-2'>
                        {t(
                          `serviceStatus.meaning.${state}`,
                          STATE_DESCRIPTIONS[state]
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </main>
  );
};

export default ServiceStatusPage;
