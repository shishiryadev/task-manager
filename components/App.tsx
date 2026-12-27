'use client';
import { useState } from 'react';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import { App, Shell, Tools } from './shell';
import { Samples, Empty, download, csvCell } from './extras';
import LatticeLoader from './bits/LatticeLoader';
import RubberSegment from './bits/RubberSegment';
import ClickSpark from './bits/ClickSpark';
import Counter from './bits/Counter';
import { SAMPLES } from './samples';
import './app.css';

type Story = { id: string; src: string; title: string; points: number; vague?: string; question?: string; state: 'review' | 'planned' | 'done'; priority: string; criteria: string };
type Project = { id: string; name: string; text: string; speed: string; stories: Story[] };
type Data = { projects: Project[]; cur: string; exported: boolean };
const COLS = [['review', 'To review'], ['planned', 'In the plan'], ['done', 'Done']] as const;
const addWeeks = (w: number) => { const d = new Date(); d.setDate(d.getDate() + w * 7); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }); };

const shell: Shell<Data> = {
  id: 'planline', name: 'Planline', color: '#06705c', soft: '#e9f5f1', aurora: '#8fe3cd',
  promise: 'Turn what the client said into a plan you can defend.', steps: ['Paste requirements', 'Review each story', 'Get a finish date'],
  tabs: ['Intake', 'Board'],
  tour: [{ tab: 'Intake', title: 'Paste your requirements', text: 'Name a project, then add meeting notes with one point on each line, or try a sample.' },
    { tab: 'Board', title: 'Review, then plan', text: 'Accept or reject each story. Accepted stories set the finish date.' },
    { tab: '', title: 'Need this again?', text: 'Press the question mark at any time to replay the tour.' }],
  initial: { projects: [], cur: '', exported: false },
  checklist: d => [['Start a project', d.projects.length > 0], ['Draft stories', d.projects.some(p => p.stories.length)], ['Accept a story', d.projects.some(p => p.stories.some(s => s.state !== 'review'))], ['Export for Jira', d.exported]],
};
export default function Root(p: { url: string; dbKey: string }) {
  return <App s={shell} {...p}>{t => <Screens {...t} />}</App>;
}

function Screens({ tab, go, data, update, log, api }: Tools<Data>) {
  const [name, setName] = useState(''); const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false); const [note, setNote] = useState('');
  const project = data.projects.find(p => p.id === data.cur) ?? data.projects[0];
  const change = (id: string, f: (p: Project) => Project) => update(d => ({ ...d, projects: d.projects.map(p => p.id === id ? f(p) : p) }));
  const create = (n: string, text = '') => {
    if (data.projects.length >= 10) return setNote('You can keep up to 10 projects. Delete one first.');
    const id = crypto.randomUUID();
    update(d => ({ ...d, projects: [...d.projects, { id, name: n, text, speed: '20', stories: [] }], cur: id }));
    setName(''); setAdding(false); setNote(''); go('Intake'); log('Started a project');
  };
  const use = (i: number) => { create(SAMPLES[i].project, SAMPLES[i].text); log('Used a sample'); };
  const start = <>
    <h1 className="page">Start a project</h1><p className="sub">Each project keeps its own requirements, stories and dates.</p>
    <form className="row newp" onSubmit={e => { e.preventDefault(); if (name.trim()) create(name.trim()); }}><input value={name} maxLength={60} onChange={e => setName(e.target.value)} placeholder="Project name" aria-label="Project name" /><button className="primary">Create project</button>{adding && <button type="button" onClick={() => setAdding(false)}>Cancel</button>}</form>
    {note && <p className="error" role="alert">{note}</p>}<Samples items={SAMPLES} pick={use} /></>;
  if (!project || adding) return start;
  const { stories, text, speed } = project;
  const planned = stories.filter(s => s.state === 'planned').reduce((a, s) => a + s.points, 0);
  const done = stories.filter(s => s.state === 'done').reduce((a, s) => a + s.points, 0);
  const set = (id: string, p: Partial<Story>) => change(project.id, x => ({ ...x, stories: x.stories.map(s => s.id === id ? { ...s, ...p } : s) }));
  const draft = async () => {
    const lines = text.split(/\n+/).map(x => x.trim()).filter(Boolean);
    if (stories.length + lines.length > 100) return setNote('A project holds up to 100 stories.');
    const todo = lines.slice(0, 20);
    setBusy(true); setNote('');
    try {
      const r = await api<{ stories: Omit<Story, 'id' | 'src' | 'state'>[]; mode: string; model?: string }>('/api/draft', { points: todo });
      change(project.id, x => ({ ...x, text: lines.slice(20).join('\n'), stories: [...x.stories, ...r.stories.map((s, i) => ({ ...s, id: crypto.randomUUID(), src: todo[i], state: 'review' as const }))] }));
      setNote((r.mode === 'ai' ? `Drafted by ${r.model}. Review each story before accepting.` : 'AI is unavailable right now, so these are basic drafts.') + (lines.length > 20 ? ' The first 20 points were drafted; draft again for the rest.' : ''));
      log('Drafted stories'); go('Board');
    } catch (e) { setNote((e as Error).message); }
    setBusy(false);
  };
  const csv = () => {
    download('stories.csv', [['Summary', 'Story points', 'Priority', 'Status', 'Acceptance criteria', 'Source'], ...stories.map(s => [s.title, s.points, s.priority, s.state, s.criteria, s.src])].map(r => r.map(csvCell).join(',')).join('\n'));
    update(d => ({ ...d, exported: true })); log('Exported stories');
  };
  const picker = <div className="row projects"><select aria-label="Project" value={project.id} onChange={e => { update(d => ({ ...d, cur: e.target.value })); setNote(''); }}>{data.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
    <button onClick={() => setAdding(true)}>New project</button><button onClick={() => { if (confirm(`Delete ${project.name} and its stories?`)) update(d => ({ ...d, projects: d.projects.filter(p => p.id !== project.id) })); }}>Delete project</button></div>;

  return <>{picker}
    {tab === 'Intake' && <><h1 className="page">{project.name}</h1><p className="sub">Paste meeting notes or requirements, one point on each line.</p>
      <div className="stack intake"><textarea rows={9} value={text} maxLength={5000} onChange={e => change(project.id, x => ({ ...x, text: e.target.value }))} aria-label="Requirements" placeholder="What did the client ask for?" />
        <div className="row"><button className="primary" disabled={busy || !text.trim()} onClick={draft}>Draft stories</button>{busy && <LatticeLoader status="working" label="Drafting" color="#06705c" />}</div></div></>}
    {note && <p className="sub" role="status">{note}</p>}
    {tab === 'Board' && (!stories.length ? <><h1 className="page">{project.name}</h1><Empty title="No stories yet" text="Draft some from your requirements and they will appear here for review."><button className="primary" onClick={() => go('Intake')}>Add requirements</button></Empty></> : <>
        <div className="head"><div><h1 className="page">{planned ? `Finishes around ${addWeeks(Math.ceil(planned / +speed))}` : 'Accept a story to get a date'}</h1>
          <p className="sub"><Counter value={planned} fontSize={18} fontWeight={700} textColor="#06705c" /> points left, <Counter value={done} fontSize={18} fontWeight={700} textColor="#06705c" /> done</p></div>
          <div className="speed"><span>Points your team finishes each week</span><RubberSegment items={['10', '20', '30', '40']} value={speed} onChange={(v: any) => change(project.id, x => ({ ...x, speed: String(v) }))} size="md" trackColor="#e9f5f1" thumbColor="#06705c" textColor="#12352d" activeTextColor="#fff" aria-label="Points per week" /></div></div>
        <div className="row tools"><button onClick={csv}>Export CSV for Jira</button></div>
        <div className="meter" role="img" aria-label={`${done} of ${done + planned} points done`}><i style={{ width: `${done + planned ? done / (done + planned) * 100 : 0}%` }} /></div>
        <div className="board">{COLS.map(([k, label]) => <section key={k}><h2>{label}</h2>{stories.filter(s => s.state === k).map(s => <div className="card" key={s.id}>
          <textarea className="title" rows={2} value={s.title} aria-label="Story title" onChange={e => set(s.id, { title: e.target.value })} />
          <p className="src">From: {s.src}</p>
          {s.vague && <p className="warn">“{s.vague}” has no target. {s.question || 'Ask what number would count as done.'}</p>}
          <details><summary>Acceptance criteria</summary><textarea rows={4} aria-label="Acceptance criteria" value={s.criteria} onChange={e => set(s.id, { criteria: e.target.value })} /></details>
          <label className="pts">Priority <select value={s.priority} onChange={e => set(s.id, { priority: e.target.value })}>{['Must', 'Should', 'Could'].map(n => <option key={n}>{n}</option>)}</select></label>
          <div className="row"><label className="pts">Points <select value={s.points} onChange={e => set(s.id, { points: +e.target.value })}>{[1, 2, 3, 5, 8, 13].map(n => <option key={n}>{n}</option>)}</select></label>
            {k === 'review' && <><ClickSpark sparkColor="#06705c" ring><button className="primary" onClick={() => set(s.id, { state: 'planned' })}>Accept</button></ClickSpark><button onClick={() => change(project.id, x => ({ ...x, stories: x.stories.filter(y => y.id !== s.id) }))}>Reject</button></>}
            {k === 'planned' && <><button onClick={() => set(s.id, { state: 'done' })}>Mark done</button><button onClick={() => set(s.id, { state: 'review' })}>Back</button></>}
            {k === 'done' && <button onClick={() => set(s.id, { state: 'planned' })}>Reopen</button>}</div></div>)}</section>)}</div></>)}
  </>;
}
