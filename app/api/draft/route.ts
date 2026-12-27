import { askJson, guard } from '@/lib/server';
export const maxDuration = 60;
const VAGUE = /\b(fast|faster|easy|easier|better|nice|simple|soon|improve|intuitive|seamless)\b/i;

export async function POST(req: Request) {
  const g = await guard(req, 'planline', 12000);
  if (g.error) return g.error;
  const points: string[] = (Array.isArray(g.body.points) ? g.body.points : []).slice(0, 20).map((p: any) => String(p).trim().slice(0, 300)).filter(Boolean);
  if (!points.length) return Response.json({ error: 'Add at least one requirement.' }, { status: 400 });
  const ai = g.ai ? await askJson('You are a business analyst. Turn each numbered requirement into one user story. JSON shape: {"stories":[{"title": short story title under 12 words, "points": one of 1,2,3,5,8,13, "priority": "Must"|"Should"|"Could", "criteria": acceptance criteria as Given / When / Then on separate lines, "vague": the unmeasurable word if the requirement has no target else null, "question": the question to ask the client if vague else null}]}. Return exactly one story per requirement, in order. Never invent numeric targets.',
    points.map((p, i) => `${i + 1}. ${p}`).join('\n')) : null;
  const got: any[] = Array.isArray(ai?.data?.stories) ? ai!.data.stories : [];
  let used = false;
  const stories = points.map((p, i) => {
    const s = got[i];
    const t = p.replace(/[.!]+$/, '').replace(/^(customers|users|people|finance|managers|patients|store managers|support agents|doctors|reception) (want|need|should be able)s? (to )?/i, '');
    const title = t[0].toUpperCase() + t.slice(1);
    const vague = p.match(VAGUE)?.[0];
    if (got.length === points.length && typeof s?.title === 'string') {
      used = true;
      return { title: s.title.slice(0, 140), points: [1, 2, 3, 5, 8, 13].includes(s.points) ? s.points : 5, priority: ['Must', 'Should', 'Could'].includes(s.priority) ? s.priority : 'Should',
        criteria: String(Array.isArray(s.criteria) ? s.criteria.join('\n') : s.criteria ?? '').slice(0, 600), vague: s.vague ? String(s.vague).slice(0, 40) : vague, question: s.question ? String(s.question).slice(0, 200) : undefined };
    }
    return { title, points: [3, 5, 8, 13][Math.min(3, Math.floor(p.length / 28))], priority: 'Should', vague,
      criteria: `Given a signed-in user\nWhen they use "${title}"\nThen ${vague ? 'the agreed target is met (number to be confirmed)' : 'the result is saved and confirmed on screen'}` };
  });
  return Response.json({ stories, mode: used ? 'ai' : 'local', model: used ? ai!.model : undefined });
}
