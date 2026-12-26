'use client';
import { useEffect, useMemo, useState } from 'react';
import '@fontsource-variable/bricolage-grotesque';
import { About, Note, Skip, useView } from './shared';
import RubberSegment from './bits/RubberSegment';
import SquishSwitch from './bits/SquishSwitch';
import ElasticSlider from './bits/ElasticSlider';
import LatticeLoader from './bits/LatticeLoader';
import SplitFlapText from './bits/SplitFlapText';
import DecryptedText from './bits/DecryptedText';
import ClickSpark from './bits/ClickSpark';
import StarBorder from './bits/StarBorder';
import Magnet from './bits/Magnet';
import Counter from './bits/Counter';
import './planline.css';

const START = ['Customers keep calling support to ask where their order is. They want to track it themselves.',
  'Finance needs invoices downloadable as PDF for the last two years.',
  'People want to sign in with a one-time code on their phone.',
  'The dashboard should feel faster.'];
const VAGUE = /\b(fast|faster|easy|easier|better|nice|simple|soon|improve|intuitive|seamless|etc)\b/i;

type Story = { id: number; src: string; title: string; points: number; vague?: string; question?: string; criteria: string[]; state: 'draft' | 'in' | 'out' };
// Monte Carlo forecast: each run varies velocity and story size, then counts working days to finish.
function simulate(points: number, people: number, blocked: boolean) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 2000 }, () => {
    let left = points * (0.85 + rnd() * 0.5), day = blocked ? Math.round(2 + rnd() * 5) : 0;
    while (left > 0 && day < 120) { left -= people * (0.5 + rnd() * 1.1); day++; }
    return day;
  }).sort((a, b) => a - b);
}
const dateAfter = (n: number) => { const d = new Date(2027, 0, 4); while (n > 1) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) n--; } return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };

// the drafted title resolves out of scrambled letters, then becomes editable
function Title({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 1300); return () => clearTimeout(t); }, []);
  return ready ? <input value={value} aria-label="Story title" onChange={e => onChange(e.target.value)} />
    : <div className="decode"><DecryptedText text={value} animateOn="view" sequential speed={18} characters="abcdefghijklmnopqrstuvwxyz" encryptedClassName="enc" /></div>;
}

const VIEWS = ['Intake', 'Release plan', 'What changes'];

export default function App() {
  const [note, setNote] = useState('');
  const [view, setView] = useView(VIEWS);
  const [lines, setLines] = useState(START);
  const [stories, setStories] = useState<(Story | undefined)[]>([]);
  const [busy, setBusy] = useState(false);
  const [people, setPeople] = useState(3);
  const [blocked, setBlocked] = useState(false);
  const [cut, setCut] = useState<number[]>([]);
  const base = [{ id: 101, title: 'Payment retry after failure', points: 13 }, { id: 102, title: 'Address book redesign', points: 8 }, { id: 103, title: 'Export orders as CSV', points: 5 }];
  const scope = [...base, ...(stories.filter(s => s?.state === 'in') as Story[])];
  const total = scope.filter(s => !cut.includes(s.id)).reduce((a, s) => a + s.points, 0);
  const runs = useMemo(() => simulate(total, people, blocked), [total, people, blocked]);
  const p50 = runs[1000], p85 = runs[1700];
  const DAYS = 30, at = (d: number) => `${Math.min(100, (d - .5) / DAYS * 100)}%`;
  const patch = (i: number, p: Partial<Story>) => setStories(a => a.map((x, j) => j === i && x ? { ...x, ...p } : x));
  const edit = (i: number, v: string) => { setLines(a => a.map((x, j) => j === i ? v : x)); setStories(a => a.map((x, j) => j === i ? undefined : x)); };
  // only points without a story are sent, so reviewed stories stay as they are
  const draft = async () => {
    const todo = lines.map((l, i) => ({ l: l.trim(), i })).filter(x => x.l && !stories[x.i]).slice(0, 12);
    if (!todo.length) return setNote('Every point already has a story. Edit a point to redraft it.');
    setBusy(true); setNote('');
    try {
      const res = await fetch('/api/draft', { method: 'POST', body: JSON.stringify({ points: todo.map(x => x.l) }) });
      if (!res.ok) throw new Error();
      const { stories: got, mode, model } = await res.json();
      todo.forEach(({ l, i }, k) => setTimeout(() => {
        setStories(a => { const n = [...a]; n[i] = { ...got[k], id: i, src: l, state: 'draft' }; return n; });
        if (k === todo.length - 1) setBusy(false);
      }, k * 350));
      setNote(mode === 'ai' ? `Drafted by ${model}. Review each story before accepting.` : 'AI is unavailable right now, so these are basic drafts from a wording check.');
    } catch { setBusy(false); setNote('Drafting failed. Try again in a moment.'); }
  };
  return <>
    <Skip /><header>
      <div className="top"><strong translate="no">planline</strong>
        <RubberSegment items={VIEWS} value={view} onChange={(v: any) => setView(String(v))} size="sm" equalSlots={false} trackColor="#ffffff" thumbColor="#06705c" textColor="#12352d" activeTextColor="#ffffff" aria-label="Sections" /></div>
      <div className="forecast" aria-live="polite"><h1 aria-label={`Ships ${dateAfter(p50)}`}><span aria-hidden="true">Ships</span>
        <span aria-hidden="true" className="board"><SplitFlapText text={dateAfter(p50).toUpperCase()} padTo={6} loop={false} fontSize="clamp(38px, 8.4vw, 92px)" gap={5} tileColor="#ffffff" textColor="#12352d" tileRadius={8} flipDuration={0.07} stagger={0.07} flipsPerChar={6} /></span></h1>
        <p>85% sure by {dateAfter(p85)}. <Counter value={total} fontSize={20} textColor="#06705c" fontWeight={700} /> points, {people} developer{people > 1 ? 's' : ''}{blocked ? ', vendor delayed' : ''}.</p></div>
      <div className="line" role="img" aria-label={`Release calendar from 4 January. Likely ${dateAfter(p50)}, safe ${dateAfter(p85)}.`}>
        {Array.from({ length: DAYS }, (_, i) => <i key={i} className={i + 1 <= p50 ? 'sure' : i + 1 <= p85 ? 'maybe' : ''}>{i % 5 === 0 && <span>{dateAfter(i + 1)}</span>}</i>)}
        <b style={{ left: at(p50) }} />
      </div>
    </header>
    <main id="main" tabIndex={-1}>
      <section hidden={view !== 'Intake'}>
        <div className="pair headings"><h2>What the client said</h2><h2>What the team builds</h2></div>
        {lines.map((l, i) => { const s = stories[i]; return <div className={'pair row ' + (s?.state ?? '')} key={i}>
          <textarea maxLength={300} value={l} rows={3} onChange={e => edit(i, e.target.value)} aria-label={`Client point ${i + 1}`} name={`point-${i}`} autoComplete="off" placeholder="e.g. we need to export orders…" />
          {!s ? <div className="empty">{busy ? <LatticeLoader status="working" label="Drafting…" color="#06705c" /> : 'Not drafted yet'}</div> : <div className="story">
            <Title value={s.title} onChange={v => patch(i, { title: v })} />
            {s.criteria?.length > 0 && <ul className="criteria">{s.criteria.map(c => <li key={c}>{c}</li>)}</ul>}
            {s.vague ? <p className="ask">“{s.vague}” has no target. {s.question ?? 'Ask the client which number would count as done.'}</p>
              : <ClickSpark sparkColor={['#06705c', '#f0a500']} sparkCount={16} sparkRadius={56} ring disabled={s.state !== 'draft'}><div className="acts"><span>{s.points} points suggested</span>{s.state === 'draft' ? <><button className="yes" onClick={() => patch(i, { state: 'in' })}>Accept</button><button onClick={() => patch(i, { state: 'out' })}>Reject</button></>
                : <button onClick={() => patch(i, { state: 'draft' })}>{s.state === 'in' ? 'In the release. Undo' : 'Rejected. Undo'}</button>}</div></ClickSpark>}
          </div>}
        </div>; })}
        <div className="bar"><Magnet padding={50} magnetStrength={6}><StarBorder as="button" type="button" theme="light" backgroundColor="#06705c" textColor="#ffffff" borderColor="#06705c" color="#f0a500" radius={12} thickness={2} disabled={busy} onClick={draft}>Draft stories</StarBorder></Magnet><button onClick={() => setLines(a => [...a, ''])}>Add a point</button><p aria-live="polite">{note || 'Accepted stories move the date above.'}</p></div>
      </section>
      <section hidden={view !== 'Release plan'} className="plan">
        <div><h2>In this release</h2>{scope.map(s => <label key={s.id}><input type="checkbox" checked={!cut.includes(s.id)} onChange={() => setCut(c => c.includes(s.id) ? c.filter(x => x !== s.id) : [...c, s.id])} /><span>{s.title}</span><b>{s.points}</b></label>)}</div>
        <div><h2>Developers: {people}</h2><div className="slider"><ElasticSlider thumb leftIcon={null} rightIcon={null} className="wide" startingValue={1} maxValue={8} value={people} isStepped stepSize={1} valuePosition="none" onChange={(v: number) => setPeople(Math.round(v))} trackColor="#d5e8e2" rangeColor="#06705c" /></div>
          <SquishSwitch checked={blocked} onChange={setBlocked} label="Payment vendor is delayed" trackColor="#d9e0de" trackOnColor="#f0a500" thumbColor="#fff" thumbOnColor="#fff" width={54} height={28} radius={14} />
          <p className="fine">Dates come from 2,000 simulated runs with varying team speed and story size.</p></div>
      </section>
      <section hidden={view !== 'What changes'}><About users="Users: business analysts and product managers who turn client conversations into delivery plans."
      rows={[['Product', 'To-do list with title and description', 'Requirement intake, review and release forecasting'], ['Stand-out', 'None', 'Ship date simulator for scope and capacity trade-offs'], ['Control', 'No review step', 'Nothing enters the plan until a person accepts it'], ['Code', 'Debug mode on, request protection off', 'Server-side key, validated input, rate limits'], ['Traceability', 'None', 'Each story keeps its source point']]}
      flow={[['Web app', 'Next.js on Vercel'], ['Drafting', 'Model returns structured stories'], ['Model', 'OpenRouter'], ['Forecast', 'Simulation in the browser, no AI guesswork'], ['Next', 'Sign-in and saved plans']]} /></section>
      <Note>Demo with a sample backlog. Client points go to a third-party AI model, so do not paste anything confidential. The plan resets when you reload.</Note>
    </main>
  </>;
}
