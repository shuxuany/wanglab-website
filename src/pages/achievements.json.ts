// 课题组论文清单（JSON），供课题组门户 VCID-Balynx 的「我的成果奖项」按人自动归类论文。
// 只包含网站上已经公开展示的论文；专利以门户台账为准，获奖由同学在门户里自己登记，都不在这里输出。
// owners：按 members.yaml 的中英文名和 aliases 认出的课题组成员中文名（在读成员和毕业校友）。
import { publications, pi, currentPeople, alumni, splitAuthor, t } from '../lib/site';

function zhName(p: any): string {
  const n = p?.name;
  return typeof n === 'string' ? n : n?.zh ?? '';
}
// 作者写法（英文名、中文名、aliases）→ 成员中文名
const nameToZh = new Map<string, string>();
for (const p of [pi, ...currentPeople(), ...alumni] as any[]) {
  const zh = zhName(p);
  if (!zh) continue;
  const n = p.name;
  for (const k of [typeof n === 'string' ? n : n?.en, zh, ...(p.aliases ?? [])]) if (k) nameToZh.set(String(k), zh);
}

export function GET() {
  const papers = publications.map((p: any) => {
    const authors = (p.authors ?? []).map((a: string) => splitAuthor(a).name);
    const owners = [...new Set(authors.map((a: string) => nameToZh.get(a)).filter(Boolean))];
    const tags = [p.short, p.ccf ? 'CCF-' + p.ccf : '', p.impact ? 'IF ' + p.impact : '', p.badge ? t(p.badge, 'zh') : ''].filter(Boolean);
    return {
      title: p.title, org: p.venue ?? '', level: tags.join(' · '), date: String(p.year ?? ''),
      members: (p.authors ?? []).join(', '), owners, doi: p.doi ?? '',
    };
  });
  const body = { generated: new Date().toISOString().slice(0, 10), papers };
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
