import { useMemo, useState } from 'react';
import { differenceInYears, format, parseISO } from 'date-fns';
import { IconAlertTriangle, IconMoodKid, IconPlus, IconSearch, IconSwimming, IconUsers } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { extractRecordId } from '@/services/livingAppsService';
import { appLabel, dateFnsLocale, tx } from '@/i18n';
import { countOf } from '@/config/plan';
import { gruss, namen, useClock } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChartWidget, type ChartRow, type ChartSegment } from '@/components/widgets/ChartWidget';
import type { EnrichedKinder } from '@/types/enriched';

type KidFilter = 'all' | 'health' | 'nonswimmer' | 'nogroup';
const FLOW_HREF = '#/intents/familie-anmelden';

// Layout: variant="split" — the Kinder list is the work surface (primary), the aside
// carries the two chart slices (group axis as the ONE group control, T-shirt sizes) and
// the newest registrations. No hero: nothing is urgent unless there are no records yet.
// Widget rejected: KanbanWidget — assigning groups is not a write this page may do and
// the group axis is already the chart filter; a plain record list needs no widget.
export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { anmeldungen, kinder } = data;
  const crud = useEntityCrud(data);
  const enrichedKinder = crud.enriched.kinder;
  const clock = useClock();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<KidFilter>('all');
  const [groupSel, setGroupSel] = useState<ChartSegment<EnrichedKinder> | null>(null);

  const hasHealth = (k: EnrichedKinder) => !!k.fields.allergien_medikamente?.trim();
  const isNonSwimmer = (k: EnrichedKinder) => k.fields.schwimmer !== true;
  const noGroup = (k: EnrichedKinder) => !k.fields.wunschgruppe;

  const health = enrichedKinder.filter(hasHealth);
  const nonSwimmers = enrichedKinder.filter(isNonSwimmer);
  const withoutGroup = enrichedKinder.filter(noGroup);

  const rows = useMemo<ChartRow<EnrichedKinder>[]>(
    () => enrichedKinder.map(k => ({ id: `kind:${k.record_id}`, data: k })),
    [enrichedKinder],
  );

  const q = query.trim().toLowerCase();
  const visible = enrichedKinder
    .filter(k => filter === 'all'
      || (filter === 'health' && hasHealth(k))
      || (filter === 'nonswimmer' && isNonSwimmer(k))
      || (filter === 'nogroup' && noGroup(k)))
    .filter(k => !groupSel || groupSel.test({ id: `kind:${k.record_id}`, data: k }))
    .filter(k => !q || `${k.fields.kind_vorname ?? ''} ${k.fields.kind_nachname ?? ''} ${k.anmeldungName} ${k.wunschgruppeName}`.toLowerCase().includes(q))
    .sort((a, b) => `${a.fields.kind_nachname ?? ''} ${a.fields.kind_vorname ?? ''}`.localeCompare(`${b.fields.kind_nachname ?? ''} ${b.fields.kind_vorname ?? ''}`));

  const toggle = (f: KidFilter) => setFilter(cur => (cur === f ? 'all' : f));
  const kidName = (k: EnrichedKinder) => `${k.fields.kind_vorname ?? ''} ${k.fields.kind_nachname ?? ''}`.trim() || tx('Ohne Namen');
  const ageOf = (k: EnrichedKinder) => {
    const g = k.fields.geburtsdatum;
    if (!g) return null;
    const d = parseISO(g.slice(0, 10));
    return Number.isNaN(d.getTime()) ? null : differenceInYears(clock, d);
  };

  const newest = [...anmeldungen].sort((a, b) => String(b.createdat ?? '').localeCompare(String(a.createdat ?? '')));
  const kidsOf = (anmeldungId: string) => kinder.filter(k => extractRecordId(k.fields.anmeldung) === anmeldungId);

  // context line — names in every branch
  const lastKids = [...enrichedKinder].sort((a, b) => String(b.createdat ?? '').localeCompare(String(a.createdat ?? ''))).slice(0, 3)
    .map(k => k.fields.kind_vorname ?? '').filter(Boolean);
  const healthNames = namen(health.map(k => k.fields.kind_vorname ?? '').filter(Boolean), 3);
  let context: string;
  if (kinder.length === 0) {
    context = tx('Noch keine Anmeldungen — teile den Link zur Anmeldung mit den Eltern.');
  } else if (health.length > 0) {
    context = tx`Zuletzt angemeldet: ${namen(lastKids, 3)}. Besondere Hinweise bei ${healthNames}.`;
  } else {
    context = tx`Zuletzt angemeldet: ${namen(lastKids, 3)}.`;
  }

  const emptyApp = kinder.length === 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {context}{' '}
            {kinder.length > 0 && (
              <span>
                {countOf('anmeldungen', anmeldungen.length, appLabel('anmeldungen'))} · {countOf('kinder', kinder.length, appLabel('kinder'))}
              </span>
            )}
          </p>
        </div>
        <Button asChild className="w-full sm:w-auto">
          <a href={FLOW_HREF}><IconPlus size={16} className="shrink-0" />{tx('Familie anmelden')}</a>
        </Button>
      </div>

      <DashboardGrid
        variant="split"
        hero={emptyApp && (
          <HeroBanner
            icon={<IconUsers size={48} />}
            action={{ label: tx('Erste Familie anmelden'), onClick: () => { window.location.hash = FLOW_HREF.slice(1); } }}
          >
            {tx('Noch ist niemand angemeldet. Starte mit der ersten Familie oder teile den Anmeldelink.')}
          </HeroBanner>
        )}
        kpis={!emptyApp && (
          <StatStrip>
            <StatStripItem
              title={tx('Kinder angemeldet')}
              value={kinder.length}
              icon={<IconMoodKid size={18} className="text-muted-foreground" />}
              onClick={() => setFilter('all')}
              active={filter === 'all'}
            />
            <StatStripItem
              title={tx('Allergien / Medikamente')}
              value={health.length}
              icon={<IconAlertTriangle size={18} className="text-muted-foreground" />}
              tone={health.length > 0 ? 'warning' : 'default'}
              onClick={() => toggle('health')}
              active={filter === 'health'}
            />
            <StatStripItem
              title={tx('Nichtschwimmer')}
              value={nonSwimmers.length}
              icon={<IconSwimming size={18} className="text-muted-foreground" />}
              onClick={() => toggle('nonswimmer')}
              active={filter === 'nonswimmer'}
            />
            <StatStripItem
              title={tx('Ohne Wunschgruppe')}
              value={withoutGroup.length}
              icon={<IconUsers size={18} className="text-muted-foreground" />}
              onClick={() => toggle('nogroup')}
              active={filter === 'nogroup'}
            />
          </StatStrip>
        )}
        aside={
          <>
            <ChartWidget<EnrichedKinder>
              title={tx('Wunsch-Zeltgruppen')}
              rows={rows}
              dimension={{ kind: 'category', accessor: r => r.data.wunschgruppeName || null, label: tx('Zeltgruppe'), mark: 'donut' }}
              measure={{ label: tx('Kinder') }}
              interaction={{ mode: 'filter', selectedKey: groupSel?.key ?? null, onSelect: setGroupSel }}
            />
            <ChartWidget<EnrichedKinder>
              title={tx('T-Shirt-Größen zum Bestellen')}
              rows={rows}
              dimension={{ kind: 'category', accessor: r => r.data.fields.tshirt_groesse, label: tx('Größe') }}
              measure={{ label: tx('Shirts') }}
            />
            <WorkList
              title={tx('Neueste Anmeldungen')}
              icon={<IconUsers size={16} />}
              max={4}
              items={newest.map(a => {
                const kids = kidsOf(a.record_id);
                return {
                  id: a.record_id,
                  title: `${a.fields.eltern_vorname ?? ''} ${a.fields.eltern_nachname ?? ''}`.trim() || tx('Ohne Namen'),
                  secondLine: (
                    <>
                      <span className="font-medium">{kids.length > 0 ? namen(kids.map(k => k.fields.kind_vorname ?? ''), 3) : tx('Noch keine Kinder')}</span>
                      <span className="text-muted-foreground"> · {a.createdat ? format(parseISO(a.createdat), 'P', { locale: dateFnsLocale() }) : ''}</span>
                    </>
                  ),
                };
              })}
              onItemClick={id => { const a = anmeldungen.find(x => x.record_id === id); if (a) crud.anmeldungen.openDetail(a); }}
              empty={{ text: tx('Sobald sich Eltern anmelden, erscheinen sie hier.') }}
            />
          </>
        }
        primary={
          <div className="rounded-[27px] bg-card shadow-lg overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                {tx('Angemeldete Kinder')} · {visible.length}
              </h2>
              <div className="relative w-full sm:w-64">
                <IconSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder={tx('Kind, Eltern oder Gruppe suchen')}
                  className="pl-9"
                />
              </div>
            </div>
            <ul className="mt-3 divide-y divide-border">
              {visible.length === 0 && (
                <li className="px-5 py-8 text-sm text-muted-foreground">
                  {tx('Keine Kinder für diese Auswahl.')}
                </li>
              )}
              {visible.map(k => {
                const age = ageOf(k);
                return (
                  <li key={k.record_id}>
                    <button
                      type="button"
                      onClick={() => crud.kinder.openDetail(k)}
                      className="w-full text-left px-5 py-3 hover:bg-muted/50 transition-colors min-w-0"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className="font-medium truncate min-w-0">{kidName(k)}</span>
                        <span className="text-sm text-muted-foreground shrink-0">
                          {k.wunschgruppeName || tx('Ohne Wunschgruppe')}
                        </span>
                      </div>
                      <div className="text-sm text-muted-foreground flex flex-wrap gap-x-2">
                        {age !== null && <span>{tx`${age} Jahre`}</span>}
                        {k.fields.tshirt_groesse && <span>· {tx('Shirt')} {k.fields.tshirt_groesse.label}</span>}
                        {k.anmeldungName && <span className="truncate">· {k.anmeldungName}</span>}
                        {isNonSwimmer(k) && <span className="font-medium text-amber-600">· {tx('Nichtschwimmer')}</span>}
                      </div>
                      {hasHealth(k) && (
                        <div className="text-sm text-amber-600 line-clamp-2">
                          {k.fields.allergien_medikamente}
                        </div>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        }
      />
      {crud.surfaces}
    </div>
  );
}
