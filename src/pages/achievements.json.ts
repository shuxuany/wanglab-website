// 课题组成果清单（JSON），供课题组门户 VCID-Balynx 的「我的成果奖项」自动归类论文和科研项目。
// 只包含网站上已经公开展示的内容（项目不含经费）；专利以门户台账为准，获奖由同学在门户里自己登记，都不在这里输出。
// owners：按 members.yaml 的中英文名和 aliases 认出的课题组成员中文名（在读成员和毕业校友）。
// first：第一作者是课题组成员时的中文名，否则为空。
import { publications, projects, pi, currentPeople, alumni, splitAuthor, t } from '../lib/site';

const LEVEL: Record<string, string> = { national: '国家级', provincial: '省部级', municipal: '市级', university: '校级', industry: '横向' };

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
      first: nameToZh.get(authors[0]) ?? '',   // 第一作者是课题组成员时的中文名（门户里「一作优先」用）
    };
  });
  // 科研项目都是王老师主持或参与的，归在王老师名下（门户里管理员「全体」和导师能看到）
  const piZh = zhName(pi);
  const projectList = projects.map((p: any) => ({
    title: t(p.title, 'zh'), org: t(p.type, 'zh'),
    level: [LEVEL[p.level] ?? '', p.number ? '编号 ' + p.number : ''].filter(Boolean).join(' · '),
    date: p.start + (p.end && p.end !== p.start ? '–' + p.end : ''),
    members: piZh + (p.role === 'lead' ? '（主持）' : '（参与）'),
    owners: [piZh],
  }));
  const body = { generated: new Date().toISOString().slice(0, 10), papers, projects: projectList };
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
