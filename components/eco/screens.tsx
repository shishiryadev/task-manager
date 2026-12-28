'use client';
import { useState } from 'react';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import { Shell, useStore, useCloud, URLS, useRoute, useWork, Busy, Sim, Empty, Modal, download, csv, date, toast } from './ui';
import { Project, Story, Status, State, Update, uid, note } from './store';
import { analyse, toStory, overlap, VAGUE } from './ai';
import './planline.css';

const STATUS: Status[] = ['Backlog', 'To do', 'In progress', 'Done'];
const SAMPLE = 'Customers want to book a delivery slot.\nStore managers need to see bookings for the day.\nThe booking page should be simple.\nAssumption: every store has a fixed number of slots.\nSlots depend on the warehouse sharing its capacity.\nRisk: popular slots may be double booked.\nCan a customer change a slot after paying?';
export const rice = (s: Story) => Math.round(s.reach * s.impact * (s.confidence / 100) / Math.max(1, s.points));
const why = (a: Story, b: Story) => {
  const parts = [a.reach > b.reach && `reaches more people (${a.reach} against ${b.reach})`, a.impact > b.impact && `matters more to each of them (${a.impact} against ${b.impact})`, a.confidence > b.confidence && `rests on firmer evidence (${a.confidence}% against ${b.confidence}%)`, a.points < b.points && `costs less (${a.points} points against ${b.points})`].filter(Boolean);
  const against = [a.reach < b.reach && 'smaller reach', a.impact < b.impact && 'lower impact', a.confidence < b.confidence && 'weaker evidence', a.points > b.points && 'higher effort'].filter(Boolean);
  return `“${a.title}” ranks above “${b.title}” because it ${parts.join(', and ') || 'ties on every input'}${against.length ? `, which outweighs its ${against.join(' and ')}` : ''}.`;
};

function Root() {
  const [s, update, saved] = useStore();
  const { api, log } = useCloud();
  const [drafting, setDrafting] = useState(false);
  const [r, go] = useRoute('projects');
  const [busy, work] = useWork();
  const [pid, setPid] = useState('');
  const [editing, setEditing] = useState('');
  const p = s.projects.find(x => x.id === (pid || r.id)) ?? s.projects[0];
  const reqs = s.reqs.filter(x => x.projectId === p?.id), stories = s.stories.filter(x => x.projectId === p?.id);
  const patch = (id: string, v: Partial<Story>) => update(d => { const x = d.stories.find(x => x.id === id); if (!x) return; if (v.status && v.status !== x.status) note(d, 'Planline', `“${x.title}” moved to ${v.status}`); Object.assign(x, v); });
  const edit = (v: Partial<Project>) => update(d => { Object.assign(d.projects.find(x => x.id === p!.id)!, v); });
  const create = (name: string, notes = '') => { const id = uid(); update(d => { d.projects.push({ id, name, objective: '', stakeholders: '', milestones: [], notes, docIds: [] }); note(d, 'Planline', `Project created: ${name}`); }); setPid(id); go(notes ? 'notes' : 'overview'); };

  const generate = async () => {
    const project = p!;
    if (project.notes.trim().length < 15) return toast('Add a few lines of notes first.');
    const seen = new Set(s.reqs.filter(x => x.projectId === project.id).map(x => x.source));
    const fresh = analyse(project.notes).filter(x => !seen.has(x.source)).slice(0, 40);
    if (!fresh.length) return toast('Every line in these notes has already been processed.');
    setDrafting(true); log('Drafted stories');
    const wanted = fresh.filter(x => x.kind === 'Requirement').slice(0, 20);
    let drafts: any[] = []; let mode = 'local';
    if (wanted.length) try { const out = await api<{ stories: any[]; mode: string }>('/api/draft', { points: wanted.map(x => x.text) }); drafts = out.stories; mode = out.mode; }
    catch (e) { toast((e as Error).message); }
    update(d => {
      if (!d.projects.some(x => x.id === project.id)) return;
      const have = new Set(d.reqs.filter(x => x.projectId === project.id).map(x => x.source));
      fresh.filter(x => !have.has(x.source)).forEach(x => {
        const id = uid(); d.reqs.push({ id, projectId: project.id, ...x });
        if (x.kind !== 'Requirement') return;
        const base = toStory(x.text), got = mode === 'ai' ? drafts[wanted.indexOf(x)] : undefined;
        d.stories.push({ id: uid(), projectId: project.id, reqId: id, ...base, ...(got ? { title: got.title, criteria: got.criteria || base.criteria, points: got.points, value: got.question ? `Ask the client: ${got.question}` : base.value } : {}), priority: got?.priority ?? 'Should', status: 'Backlog', blocked: '', reach: 100, impact: 2, confidence: VAGUE.test(x.text) ? 50 : 80 });
      });
      note(d, 'Planline', `${fresh.length} statements drafted for ${project.name}`);
    });
    setDrafting(false);
    toast(mode === 'ai' ? `${fresh.length} statements drafted with AI. Review them before you plan.` : `${fresh.length} statements drafted by rules, not AI. Review them before you plan.`);
  };
  const done = stories.filter(x => x.status === 'Done').reduce((a, x) => a + x.points, 0), total = stories.reduce((a, x) => a + x.points, 0);
  const openQ = reqs.filter(x => x.kind === 'Question').length, blocked = stories.filter(x => x.blocked && x.status !== 'Done');
  const ranked = [...stories].sort((a, b) => rice(b) - rice(a));
  const storyBtn = (x: Story) => <button className="link" onClick={() => setEditing(x.id)}>{x.title}</button>;
  const need = (title: string, text: string) => <Empty title={title} text={text}><button className="primary" onClick={() => go('notes')}>Go to notes</button></Empty>;

  return <Shell app="Planline" theme="planline" promise="From what was said to what gets built" view={r.view} go={go} state={s} update={update} saved={saved}
    nav={[['projects', 'Projects'], ['overview', 'Overview'], ['notes', 'Notes'], ['stories', 'Stories'], ['priority', 'Priority'], ['sprint', 'Sprints'], ['trace', 'Trace']]}
    tour={[['projects', 'Start with a project', 'Create one, or load the sample workspace.'], ['notes', 'Turn talk into statements', 'Requirements, assumptions, dependencies, risks and open questions, each with its source.'], ['priority', 'Decide with RICE', 'Change reach, impact, confidence or effort and watch the order move.'], ['sprint', 'Plan the work', 'Assign stories to a sprint and see what is blocked.'], ['trace', 'Defend the plan', 'Follow any story back to the words that asked for it.']]}>
    {p && r.view !== 'projects' && <div className="projectpick"><label>Project<select value={p.id} onChange={e => setPid(e.target.value)}>{s.projects.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>{p.demo && <span className="tag">Demonstration</span>}</div>}
    {(busy || drafting) && <Busy label={busy || 'Drafting stories'} />}

    {(r.view === 'projects' || !p) && <><h1>Projects</h1><p className="sub">A plan is only as good as the understanding behind it. Each project keeps its notes, decisions about priority, and the trail between them.</p>
      <form className="row newp" onSubmit={e => { e.preventDefault(); const f = e.currentTarget, n = (f.elements.namedItem('n') as HTMLInputElement).value.trim(); if (n.length < 3) return toast('Give the project a name of at least three letters.'); create(n); f.reset(); }}><input name="n" placeholder="New project name" aria-label="New project name" maxLength={60} /><button className="primary">Create project</button><button type="button" onClick={() => create('Delivery slots (sample)', SAMPLE)}>Try sample notes</button></form>
      {!s.projects.length ? <Empty title="No projects yet" text="Name one above, try the sample notes, or load the sample workspace." /> : <div className="scroll"><table><thead><tr><th>Project</th><th>Stories</th><th>Done</th><th>Blocked</th><th><span className="sr">Actions</span></th></tr></thead><tbody>{s.projects.map(x => { const st = s.stories.filter(y => y.projectId === x.id); return <tr key={x.id}><td><button className="link" onClick={() => { setPid(x.id); go('overview'); }}>{x.name}</button></td><td>{st.length}</td><td>{st.filter(y => y.status === 'Done').length}</td><td>{st.filter(y => y.blocked && y.status !== 'Done').length}</td><td><button onClick={() => { if (confirm(`Delete ${x.name} and its stories?`)) { update(d => { d.projects = d.projects.filter(y => y.id !== x.id); for (const k of ['reqs', 'stories', 'sprints'] as const) (d[k] as any) = d[k].filter(y => y.projectId !== x.id); d.items.forEach(i => { if (i.projectId === x.id) delete i.projectId; }); }); setPid(''); } }}>Delete</button></td></tr>; })}</tbody></table></div>}</>}

    {p && r.view === 'overview' && <><h1>{p.name}</h1>
      <p className="health">{!stories.length ? 'Not planned yet. Start with the notes.' : blocked.length ? `${blocked.length} blocked stor${blocked.length > 1 ? 'ies' : 'y'} to clear before this moves.` : openQ ? `${openQ} open question${openQ > 1 ? 's' : ''} to answer before you commit.` : `${done} of ${total} points delivered.`}</p>
      <div className="progress" role="img" aria-label={`${done} of ${total} points done`}><i style={{ width: `${total ? done / total * 100 : 0}%` }} /></div>
      <div className="cols"><div className="stack"><label>Objective<textarea rows={3} value={p.objective} onChange={e => edit({ objective: e.target.value })} placeholder="What should be true when this is done?" /></label><label>Stakeholders<input value={p.stakeholders} onChange={e => edit({ stakeholders: e.target.value })} placeholder="Who decides, who is affected" /></label>
        <h2>Milestones</h2>{p.milestones.map((m, i) => <div className="between" key={i}><span>{m.name}, {date(m.date)}</span><button onClick={() => edit({ milestones: p.milestones.filter((_, j) => j !== i) })}>Remove</button></div>)}
        <form className="row mile" onSubmit={e => { e.preventDefault(); const f = e.currentTarget, v = new FormData(f); if (!v.get('m') || !v.get('d')) return toast('A milestone needs a name and a date.'); edit({ milestones: [...p.milestones, { name: String(v.get('m')), date: String(v.get('d')) }] }); f.reset(); }}><input name="m" placeholder="Milestone" aria-label="Milestone name" /><input name="d" type="date" aria-label="Milestone date" /><button>Add</button></form></div>
        <div className="stack">{(['Dependency', 'Risk', 'Question'] as const).map(k => <section key={k} className="panel"><h2>{k === 'Dependency' ? 'Dependencies' : k + 's'}</h2>{reqs.filter(x => x.kind === k).length ? <ul>{reqs.filter(x => x.kind === k).map(x => <li key={x.id}>{x.text}</li>)}</ul> : <p className="small">None recorded.</p>}</section>)}
          <section className="panel soft"><h2>Reference documents</h2>{s.docs.length ? s.docs.map(d => <label className="check" key={d.id}><input type="checkbox" checked={p.docIds.includes(d.id)} onChange={e => edit({ docIds: e.target.checked ? [...p.docIds, d.id] : p.docIds.filter(x => x !== d.id) })} />{d.name}</label>) : <p className="small">Add documents in <a href={URLS.Sourcebook}>Sourcebook</a> to link them here.</p>}</section></div></div></>}

    {p && r.view === 'notes' && <><h1>Notes to statements</h1><p className="sub">Paste meeting notes, one point on each line. Nothing is treated as a requirement until you have seen why.</p>
      <div className="cols"><div className="stack"><textarea rows={12} value={p.notes} onChange={e => edit({ notes: e.target.value })} aria-label="Meeting notes" placeholder="Customers want to…" /><div className="row"><button className="primary" disabled={!!busy || drafting} onClick={generate}>Draft statements</button>{!p.notes && <button onClick={() => edit({ notes: SAMPLE })}>Use sample notes</button>}</div><Sim>AI drafts the stories. Lines are sorted into kinds by their wording, so reclassify anything that is wrong.</Sim></div>
        <div className="stack">{!reqs.length ? <Empty title="Nothing drafted yet" text="Statements appear here, each with the line it came from." /> : reqs.map(x => <div className="stmt" key={x.id}><div className="between"><select aria-label="Kind" value={x.kind} onChange={e => update(d => { const q = d.reqs.find(y => y.id === x.id)!; q.kind = e.target.value as any; const has = d.stories.find(y => y.reqId === x.id); if (q.kind === 'Requirement' && !has) d.stories.push({ id: uid(), projectId: p.id, reqId: x.id, ...toStory(q.text), priority: 'Should', status: 'Backlog', blocked: '', reach: 100, impact: 2, confidence: 50 }); if (q.kind !== 'Requirement') d.stories = d.stories.filter(y => y.reqId !== x.id); })}>{['Requirement', 'Assumption', 'Dependency', 'Question', 'Risk'].map(k => <option key={k}>{k}</option>)}</select><button aria-label={'Remove ' + x.text} onClick={() => update(d => { d.reqs = d.reqs.filter(y => y.id !== x.id); d.stories = d.stories.filter(y => y.reqId !== x.id); })}>Remove</button></div>
          <p>{x.text}</p><p className="small">{x.why}. Source: “{x.source}”</p>{VAGUE.test(x.text) && <p className="tag warn">“{x.text.match(VAGUE)![0]}” has no target. Ask for a number.</p>}</div>)}</div></div></>}

    {p && r.view === 'stories' && (!stories.length ? need('No stories yet', 'Draft statements from your notes. Each requirement becomes a story.') : <><div className="between"><h1>Stories</h1><button onClick={() => download(p.name + ' stories.csv', csv([['Summary', 'Description', 'Priority', 'Story points', 'Status', 'Acceptance criteria', 'Business value', 'Blocked by'], ...stories.map(x => [x.title, x.description, x.priority, x.points, x.status, x.criteria, x.value, x.blocked])]), 'text/csv')}>Export CSV for Jira</button></div>
      <Filtered stories={stories} row={x => <tr key={x.id}><td>{storyBtn(x)}<p className="small">{x.value}</p></td><td><span className="tag">{x.priority}</span></td><td>{x.points}</td><td><select aria-label={'Status of ' + x.title} value={x.status} onChange={e => patch(x.id, { status: e.target.value as Status })}>{STATUS.map(n => <option key={n}>{n}</option>)}</select></td><td>{x.blocked ? <span className="tag bad">{x.blocked}</span> : ''}</td></tr>} /></>)}

    {p && r.view === 'priority' && (!stories.length ? need('Nothing to rank yet', 'Priority needs stories.') : <><h1>Priority</h1><p className="sub">RICE: reach × impact × confidence ÷ effort. The score starts a conversation; it does not end it.</p>
      {ranked.length > 1 && <p className="why">{why(ranked[0], ranked[1])}</p>}
      <p className="small">New stories start with placeholder inputs. Replace them with what you know.</p>
      <div className="scroll"><table className="rice"><thead><tr><th>Rank</th><th>Story</th><th>Reach (people per quarter)</th><th>Impact (1 to 3)</th><th>Confidence %</th><th>Effort (points)</th><th>Score</th></tr></thead><tbody>{ranked.map((x, i) => <tr key={x.id}><td>{i + 1}</td><td>{storyBtn(x)}</td>{([['reach', 0, 1e6], ['impact', 1, 3], ['confidence', 10, 100], ['points', 1, 40]] as const).map(([k, lo, hi]) => <td key={k}><input type="number" aria-label={`${k} of ${x.title}`} min={lo} max={hi} value={x[k]} onChange={e => patch(x.id, { [k]: Math.min(hi, Math.max(lo, +e.target.value || lo)) })} /></td>)}<td><b>{rice(x)}</b></td></tr>)}</tbody></table></div></>)}

    {p && r.view === 'sprint' && (!stories.length ? need('No work to plan yet', 'Sprints are filled from stories.') : <Sprints s={s} p={p} stories={stories} update={update} patch={patch} storyBtn={storyBtn} />)}

    {p && r.view === 'trace' && (!stories.length ? need('Nothing to trace yet', 'The trail starts with notes.') : <><h1>Traceability</h1><p className="sub">From the words in the room to the state of delivery.</p>
      <div className="trace">{stories.map(x => { const q = reqs.find(y => y.id === x.reqId); const refs = s.docs.filter(d => p.docIds.includes(d.id)).flatMap(d => d.lines.map((l, i) => ({ d, l, i, n: overlap(l, q?.source ?? x.title).n }))).filter(h => h.n >= 2).sort((a, b) => b.n - a.n).slice(0, 2);
        return <details key={x.id} className="panel"><summary>{x.title} <span className={'tag ' + (x.status === 'Done' ? 'ok' : x.blocked ? 'bad' : '')}>{x.blocked && x.status !== 'Done' ? 'Blocked' : x.status}</span></summary><ol className="chain">
          {p.themeId && <li><b>Customer evidence</b><p><a href={URLS.Groundswell + '/#trace'}>{s.themes.find(t => t.id === p.themeId)?.name ?? 'Theme removed'}</a></p></li>}
          <li><b>Meeting note</b><p>{q ? `“${q.source}”` : 'Added by hand'}</p></li><li><b>Business requirement</b><p>{q?.text ?? 'Not recorded'}</p></li><li><b>User story</b><p>{x.description}</p></li><li><b>Acceptance criteria</b><pre>{x.criteria}</pre></li><li><b>Delivery</b><p>{x.status}{x.blocked && `, blocked by: ${x.blocked}`}</p></li></ol>
          {refs.length > 0 && <><p><b>Related lines in linked documents (matched by wording)</b></p>{refs.map(h => <p key={h.d.id + h.i} className="small"><a href={`${URLS.Sourcebook}/#ask/${h.d.id}`}>{h.d.name}, line {h.i + 1}</a>: {h.l}</p>)}</>}</details>; })}</div></>)}

    {editing && s.stories.find(x => x.id === editing) && <StoryForm story={s.stories.find(x => x.id === editing)!} save={v => { patch(editing, v); toast('Story saved.'); }} close={() => setEditing('')} />}
  </Shell>;
}

function Filtered({ stories, row }: { stories: Story[]; row: (s: Story) => any }) {
  const [q, setQ] = useState(''); const [f, setF] = useState('All');
  const list = stories.filter(x => (f === 'All' || x.priority === f) && (x.title + x.description).toLowerCase().includes(q.toLowerCase()));
  return <><div className="row filters"><input type="search" placeholder="Search stories" aria-label="Search stories" value={q} onChange={e => setQ(e.target.value)} /><select aria-label="Filter by priority" value={f} onChange={e => setF(e.target.value)}>{['All', 'Must', 'Should', 'Could'].map(x => <option key={x}>{x}</option>)}</select></div>
    {list.length ? <div className="scroll"><table><thead><tr><th>Story</th><th>Priority</th><th>Points</th><th>Status</th><th>Blocker</th></tr></thead><tbody>{list.map(row)}</tbody></table></div> : <p className="small">No story matches.</p>}</>;
}

function Sprints({ s, p, stories, update, patch, storyBtn }: { s: State; p: Project; stories: Story[]; update: Update; patch: (id: string, v: Partial<Story>) => void; storyBtn: (x: Story) => any }) {
  const sprints = s.sprints.filter(x => x.projectId === p.id);
  const [sid, setSid] = useState('');
  const sp = sprints.find(x => x.id === sid) ?? sprints[0];
  const inside = stories.filter(x => sp && x.sprintId === sp.id), outside = stories.filter(x => !sp || x.sprintId !== sp.id);
  const sum = (l: Story[]) => l.reduce((a, x) => a + x.points, 0);
  return <><h1>Sprints</h1>
    <form className="row newp" onSubmit={e => { e.preventDefault(); const f = e.currentTarget, v = new FormData(f), cap = Number(v.get('c')); if (!(cap >= 1 && cap <= 200)) return toast('Capacity must be between 1 and 200 points.'); const id = uid(); update(d => { d.sprints.push({ id, projectId: p.id, name: `Sprint ${sprints.length + 1}`, capacity: cap }); note(d, 'Planline', `Sprint ${sprints.length + 1} created`); }); setSid(id); }}>
      {sp && <select aria-label="Sprint" value={sp.id} onChange={e => setSid(e.target.value)}>{sprints.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}<input name="c" type="number" defaultValue={20} aria-label="Capacity in points" /><button className={sp ? '' : 'primary'}>Create sprint</button></form>
    {!sp ? <Empty title="No sprint yet" text="Set a capacity and create the first one." /> : <>
      <p className={'health ' + (sum(inside) > sp.capacity ? 'over' : '')}>{sum(inside)} of {sp.capacity} points planned, {sum(inside.filter(x => x.status === 'Done'))} done{sum(inside) > sp.capacity && '. Over capacity: move something out'}.</p>
      <div className="progress" role="img" aria-label="Sprint load"><i style={{ width: `${Math.min(100, sum(inside) / sp.capacity * 100)}%` }} /></div>
      <div className="board">{STATUS.map(k => <section key={k} onDragOver={e => e.preventDefault()} onDrop={e => patch(e.dataTransfer.getData('text'), { status: k })}><h2>{k} <span className="tag">{inside.filter(x => x.status === k).length}</span></h2>
        {inside.filter(x => x.status === k).map(x => <div className="card" key={x.id} draggable onDragStart={e => e.dataTransfer.setData('text', x.id)}>{storyBtn(x)}<span className="small">{x.points} points, {x.priority}</span>{x.blocked && <span className="tag bad">Blocked: {x.blocked}</span>}
          <select aria-label={'Move ' + x.title} value={x.status} onChange={e => patch(x.id, { status: e.target.value as Status })}>{STATUS.map(n => <option key={n}>{n}</option>)}</select><button onClick={() => patch(x.id, { sprintId: undefined })}>Take out of sprint</button></div>)}</section>)}</div>
      <h2>Not in this sprint</h2>{outside.length ? <table><tbody>{[...outside].sort((a, b) => rice(b) - rice(a)).map(x => <tr key={x.id}><td>{storyBtn(x)}</td><td>{x.points} points, score {rice(x)}</td><td><button onClick={() => patch(x.id, { sprintId: sp.id })}>Add to {sp.name}</button></td></tr>)}</tbody></table> : <p className="small">Everything is in this sprint.</p>}</>}</>;
}

function StoryForm({ story, save, close }: { story: Story; save: (v: Partial<Story>) => void; close: () => void }) {
  const [v, set] = useState(story); const [err, setErr] = useState('');
  const field = (k: 'title' | 'description' | 'value' | 'criteria' | 'blocked', label: string, rows = 0) => <label>{label}{rows ? <textarea rows={rows} value={v[k]} onChange={e => set({ ...v, [k]: e.target.value })} /> : <input value={v[k]} onChange={e => set({ ...v, [k]: e.target.value })} />}</label>;
  return <Modal title="Edit story" onClose={close}><form className="stack" onSubmit={e => { e.preventDefault(); if (!v.title.trim() || !v.criteria.trim()) return setErr('A story needs a title and acceptance criteria.'); const { title, description, value, criteria, blocked, priority, points, status } = v; save({ title, description, value, criteria, blocked, priority, points, status }); close(); }}>
    {field('title', 'Title')}{field('description', 'User story', 3)}{field('value', 'Business value', 2)}{field('criteria', 'Acceptance criteria', 4)}
    <div className="row">{<label>Priority<select value={v.priority} onChange={e => set({ ...v, priority: e.target.value as any })}>{['Must', 'Should', 'Could'].map(x => <option key={x}>{x}</option>)}</select></label>}
      <label>Status<select value={v.status} onChange={e => set({ ...v, status: e.target.value as Status })}>{STATUS.map(x => <option key={x}>{x}</option>)}</select></label>
      <label>Effort (points)<select value={v.points} onChange={e => set({ ...v, points: +e.target.value })}>{[...new Set([1, 2, 3, 5, 8, 13, v.points])].sort((a, b) => a - b).map(x => <option key={x}>{x}</option>)}</select></label></div>
    {field('blocked', 'Depends on or blocked by (leave empty if free)')}{err && <p className="tag bad" role="alert">{err}</p>}<div className="row"><button className="primary">Save story</button></div></form></Modal>;
}
export default Root;
