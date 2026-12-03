import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { hubsOf, type Catalog, type Hub, type HubKind } from '../lib/catalog';
import { theCountry } from '../lib/seoHubs';
import { CONTINENT_LIST, getContinent } from '../utils/geo';

// The widget builder of /widget: a modal that narrows the choice one step at
// a time (what, then where: continent, country, city), so every hub with a
// show coming up is reachable, not only the indexable ones a <select> could
// hold. The last step (options, preview, code) comes from the page.

export type WidgetChoice = { kind: HubKind; slug: string };

type Step =
  | { id: 'what' }
  | { id: 'artist' }
  | { id: 'festival' }
  | { id: 'genre' }
  | { id: 'continent' }
  | { id: 'country'; continent: string }
  | { id: 'city'; country: Hub }
  | { id: 'done' };

interface Frame { step: Step; crumb: string }
interface Row { key: string; label: string; desc?: string; note?: string }

const ELSEWHERE = 'Elsewhere';
const LIST_MAX = 80;
const EVERYWHERE = '*';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const shows = (n: number) => `${n} show${n === 1 ? '' : 's'}`;
const day = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
const live = (c: Catalog, kind: HubKind) => [...hubsOf(c, kind).values()].filter((h) => h.upcoming.length > 0);
const busiest = (a: Hub, b: Hub) => b.upcoming.length - a.upcoming.length || a.name.localeCompare(b.name);
const total = (hs: Hub[]) => hs.reduce((n, h) => n + h.upcoming.length, 0);
const continentOf = (country: string) => {
  const k = getContinent(country);
  return CONTINENT_LIST.includes(k) ? k : ELSEWHERE;
};

export default function WidgetBuilder({ catalog, onChoose, onClose, doneTitle, done }: {
  catalog: Catalog;
  onChoose: (choice: WidgetChoice) => void;
  onClose: () => void;
  doneTitle: string;
  done: ReactNode;
}) {
  const [stack, setStack] = useState<Frame[]>([{ step: { id: 'what' }, crumb: 'Widget' }]);
  const [query, setQuery] = useState('');
  const boxRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const top = stack[stack.length - 1].step;

  const go = (step: Step, crumb: string) => { setStack((s) => [...s, { step, crumb }]); setQuery(''); };
  const back = () => { setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)); setQuery(''); };
  const jump = (i: number) => { setStack((s) => s.slice(0, i + 1)); setQuery(''); };
  const choose = (choice: WidgetChoice, crumb: string) => { onChoose(choice); go({ id: 'done' }, crumb); };

  const data = useMemo(() => {
    const countries = live(catalog, 'country').sort(busiest);
    const cities = live(catalog, 'city').sort(busiest);
    const byContinent = new Map<string, Hub[]>();
    for (const h of countries) {
      const k = continentOf(h.name);
      byContinent.set(k, [...(byContinent.get(k) || []), h]);
    }
    const citiesOf = new Map<string, Hub[]>();
    for (const h of cities) if (h.country) citiesOf.set(h.country, [...(citiesOf.get(h.country) || []), h]);
    return {
      artists: live(catalog, 'artist').sort(busiest),
      festivals: live(catalog, 'festival').sort((a, b) =>
        a.upcoming[0].data_ora.localeCompare(b.upcoming[0].data_ora) || a.name.localeCompare(b.name)),
      genres: live(catalog, 'genre').sort(busiest),
      cities,
      byContinent,
      citiesOf,
    };
  }, [catalog]);

  // Escape closes; the page behind stays still while the modal is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; };
  }, [onClose]);

  let title = '';
  let rows: Row[] = [];
  let onRow: (key: string) => void = () => {};
  let searchable = false;
  let placeholder = '';
  const nameIn = (list: Hub[], slug: string) => list.find((h) => h.slug === slug)?.name || slug;

  switch (top.id) {
    case 'what':
      title = 'What should the widget show?';
      rows = [
        { key: 'artist', label: 'A band', desc: 'The tour dates of one artist', note: `${data.artists.length} on tour` },
        { key: 'festival', label: 'A festival', desc: 'The next edition of one festival', note: `${data.festivals.length} coming up` },
        { key: 'place', label: 'A country or a city', desc: 'Every prog show in one place', note: `${data.cities.length} cities` },
        { key: 'genre', label: 'A genre', desc: 'Prog metal, Canterbury, krautrock and more', note: `${data.genres.length} genres` },
      ];
      onRow = (k) => {
        if (k === 'place') go({ id: 'continent' }, 'Place');
        else if (k === 'artist') go({ id: 'artist' }, 'Band');
        else if (k === 'festival') go({ id: 'festival' }, 'Festival');
        else go({ id: 'genre' }, 'Genre');
      };
      break;
    case 'artist':
      title = 'Which band?';
      searchable = true;
      placeholder = 'Type a band name';
      rows = data.artists.map((h) => ({ key: h.slug, label: h.name, note: shows(h.upcoming.length) }));
      onRow = (k) => choose({ kind: 'artist', slug: k }, nameIn(data.artists, k));
      break;
    case 'festival':
      title = 'Which festival?';
      searchable = data.festivals.length > 12;
      placeholder = 'Type a festival name';
      rows = data.festivals.map((h) => ({ key: h.slug, label: h.name, note: day(h.upcoming[0].data_ora) }));
      onRow = (k) => choose({ kind: 'festival', slug: k }, nameIn(data.festivals, k));
      break;
    case 'genre':
      title = 'Which genre?';
      rows = data.genres.map((h) => ({ key: h.slug, label: h.name, note: shows(h.upcoming.length) }));
      onRow = (k) => choose({ kind: 'genre', slug: k }, nameIn(data.genres, k));
      break;
    case 'continent':
      title = 'Where?';
      rows = [...CONTINENT_LIST, ELSEWHERE]
        .filter((k) => data.byContinent.has(k))
        .map((k) => ({ key: k, label: k, note: shows(total(data.byContinent.get(k) || [])) }));
      onRow = (k) => go({ id: 'country', continent: k }, k);
      break;
    case 'country': {
      const list = data.byContinent.get(top.continent) || [];
      title = 'Which country?';
      searchable = list.length > 12;
      placeholder = 'Type a country';
      rows = list.map((h) => ({ key: h.slug, label: h.name, note: shows(h.upcoming.length) }));
      onRow = (k) => {
        const h = list.find((x) => x.slug === k);
        if (!h) return;
        if ((data.citiesOf.get(h.name) || []).length) go({ id: 'city', country: h }, h.name);
        else choose({ kind: 'country', slug: h.slug }, h.name);
      };
      break;
    }
    case 'city': {
      const country = top.country;
      const list = data.citiesOf.get(country.name) || [];
      title = `All of ${theCountry(country.name)}, or one city?`;
      searchable = list.length > 12;
      placeholder = 'Type a city';
      rows = [
        { key: EVERYWHERE, label: `Everywhere in ${theCountry(country.name)}`, note: shows(country.upcoming.length) },
        ...list.map((h) => ({ key: h.slug, label: h.name, note: shows(h.upcoming.length) })),
      ];
      onRow = (k) => (k === EVERYWHERE
        ? choose({ kind: 'country', slug: country.slug }, 'Everywhere')
        : choose({ kind: 'city', slug: k }, nameIn(list, k)));
      break;
    }
    case 'done':
      title = doneTitle;
      break;
  }

  // Names that start with the letters first, then names that contain them.
  const q = fold(query.trim());
  const found = q
    ? [
      ...rows.filter((r) => r.key === EVERYWHERE || fold(r.label).startsWith(q)),
      ...rows.filter((r) => r.key !== EVERYWHERE && !fold(r.label).startsWith(q) && fold(r.label).includes(q)),
    ]
    : rows;
  const visible = found.slice(0, LIST_MAX);
  const more = found.length - visible.length;
  const matches = visible.filter((r) => r.key !== EVERYWHERE);

  // A new step starts at the top, with the cursor in its search box when a
  // mouse is around (on a phone the keyboard would cover the list).
  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = 0;
    const fine = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;
    if (fine && inputRef.current) inputRef.current.focus();
    else headRef.current?.focus();
  }, [stack.length]);

  return (
    <div className="pd-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={boxRef} className="pd-modal wb" role="dialog" aria-modal="true" aria-labelledby="wb-title">
        <div className="modal-head">
          <nav className="wb-crumbs" aria-label="Your choices">
            {stack.map((f, i) => (i < stack.length - 1
              ? <span key={i}><button type="button" onClick={() => jump(i)}>{f.crumb}</button><span aria-hidden="true">›</span></span>
              : <span key={i} aria-current="step">{f.crumb}</span>))}
          </nav>
          <button className="iconx" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <h2 id="wb-title" ref={headRef} tabIndex={-1}>{title}</h2>

        {top.id === 'done' ? done : (
          <>
            {searchable && (
              <div className="wb-search">
                <input
                  ref={inputRef}
                  className="ainput"
                  type="search"
                  value={query}
                  placeholder={placeholder}
                  aria-label={placeholder}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && matches.length === 1) onRow(matches[0].key); }}
                />
              </div>
            )}
            <ul className="wb-rows">
              {visible.map((r) => (
                <li key={r.key}>
                  <button type="button" onClick={() => onRow(r.key)}>
                    <span className="wb-name">{r.label}{r.desc && <span className="wb-desc">{r.desc}</span>}</span>
                    {r.note && <span className="hr-note">{r.note}</span>}
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            {more > 0 && <p className="wb-more">{more} more: type a few letters to find them.</p>}
            {q && !matches.length && <p className="wb-more">Nothing by that name has a show coming up.</p>}
          </>
        )}

        {stack.length > 1 && (
          <div className="modal-actions">
            <button type="button" className="ghost" onClick={back}>Back</button>
            {top.id === 'done' && <button type="button" className="submit-btn" onClick={onClose}>Done</button>}
          </div>
        )}
      </div>
    </div>
  );
}
