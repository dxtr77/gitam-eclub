import fields from './fields.json' with { type: 'json' };
import seed from './seed.json' with { type: 'json' };
import { sql } from './database.mjs';
export const json = (data, status = 200)=>Response.json(data, {
        status,
        headers: {
            'Cache-Control': 'no-store, private'
        }
    });
export const localTime = (s)=>Date.parse(s + ':00+05:30');
export function allowed(v, type) {
    if (!v) return true;
    if (/^[\u0000-\u0020]|[\\\u0000-\u001f]/.test(v)) return false;
    if (type === 'image') return /^\/(assets\/(stage|club[0-3])\.webp|media\/[a-f0-9-]{36})$/.test(v);
    if (type === 'link' && /^(#[a-z-]+|\/links|\/events\/[a-z0-9-]+)$/.test(v)) return true;
    try {
        const u = new URL(v);
        return u.protocol === 'https:' && !u.username && !u.password;
    } catch  {
        return false;
    }
}
function withTeams(input) {
    if (input.members !== undefined || !Array.isArray(input.team)) return input;
    const team = [], members = [];
    const groups = new Map();
    const examples = new Set([
        "Leadership|Coordinate departments and plan the semester.",
        "Events|Organise workshops and pitch nights, book venues and coordinate volunteers.",
        "Technology|Maintain the club website and help teams build prototypes.",
        "Design & media|Design posters and capture moments at club events.",
        "Partnerships|Invite speakers and connect with sponsors.",
        "Content|Write announcements, prepare interviews and plan social posts."
    ]);
    for (const r of input.team){
        if (!r || typeof r.title !== 'string') throw Error('Check the team name.');
        const key = JSON.stringify([
            r.year,
            r.title.trim().toLowerCase()
        ]);
        let t = groups.get(key);
        const person = !!(r.name || r.role || r.link);
        if (!person && !r.image && !r.publish && !r.draft && r.year === '2026–27' && examples.has(r.title + '|' + r.text)) continue;
        if (!t) {
            const group = '';
            t = {
                id: 'team-' + (team.length + 1),
                group,
                title: r.title,
                year: r.year,
                text: r.text,
                image: person ? '' : r.image || '',
                draft: r.draft,
                publish: r.publish
            };
            groups.set(key, t);
            team.push(t);
        } else if (!r.draft && (t.draft || String(r.publish || '') < String(t.publish || ''))) {
            t.text = r.text;
            t.image = person ? '' : r.image || '';
            t.draft = false;
            t.publish = r.publish;
        }
        if (person) members.push({
            ...r,
            teamId: t.id,
            name: r.name || r.role || r.title
        });
    }
    return {
        ...input,
        team,
        members
    };
}
export function validate(input) {
    if (!input || typeof input !== 'object') throw Error('Select a club content backup.');
    const raw = withTeams(input);
    const clean = {
        settings: {}
    };
    const slugs = new Set(), teamIds = new Set(), teamNames = new Set();
    for (const [key, [label, ...defs]] of Object.entries(fields)){
        const items = key === 'settings' ? [
            raw.settings
        ] : raw[key];
        if (!Array.isArray(items) || items.length > 500) throw Error('Check ' + label);
        const rows = items.map((item, idx)=>{
            const row = {};
            const prefix = label + ' ' + (idx + 1) + ' · ';
            for (const def of defs){
                const [field, title, type = 'text'] = def.split('|'), name = field.replace('*', '');
                const value = item?.[name];
                if (type === 'check') {
                    row[name] = value === true;
                    continue;
                }
                const trimmed = typeof value === 'string' ? value.trim() : '';
                const v = key === 'team' && name === 'group' && trimmed === 'Front End' ? 'Frontend' : trimmed;
                const bad = ()=>{
                    throw Error(prefix + 'Check ' + title);
                };
                if (!v && field.endsWith('*')) bad();
                if (v.length > (type === 'area' ? 8000 : type === 'url' || type === 'link' ? 1500 : 240)) bad();
                if (v) {
                    if ([
                        'url',
                        'link',
                        'image'
                    ].includes(type) && !allowed(v, type)) bad();
                    if (type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) bad();
                    if (type === 'slug' && (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v) || v.length > 75)) bad();
                    if (type === 'number' && (!/^\d+$/.test(v) || +v < 1 || +v > 10080)) bad();
                    if (type === 'date' && (!/^\d{4}-\d\d-\d\d$/.test(v) || isNaN(Date.parse(v)))) bad();
                    if (type === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) bad();
                    if (type === 'datetime-local' && (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v) || isNaN(localTime(v)))) bad();
                    if (type.includes(',') && !type.split(',').includes(v)) bad();
                }
                row[name] = v;
            }
            if (key === 'team') {
                const name = JSON.stringify([
                    row.year,
                    row.group,
                    String(row.title).toLowerCase()
                ]);
                if (teamIds.has(row.id) || teamNames.has(name)) throw Error(prefix + 'This team already exists in that group and year.');
                teamIds.add(row.id);
                teamNames.add(name);
            }
            if (key === 'members' && !teamIds.has(row.teamId)) throw Error(prefix + 'Select an existing team.');
            if (key === 'events') {
                if (slugs.has(row.slug)) throw Error(prefix + 'Each event needs its own slug.');
                slugs.add(row.slug);
                if (row.deadline && row.deadline > row.date + 'T' + row.time) throw Error(prefix + 'Registration must close by the start time.');
            }
            if (key === 'settings' && row.recruitment === 'Open' && !row.form) throw Error('Add the recruitment form before opening applications.');
            if (key === 'highlights' && row.type === 'Impact' && !row.value) throw Error(prefix + 'Enter a statistic.');
            return row;
        });
        clean[key] = key === 'settings' ? rows[0] : rows;
    }
    return clean;
}
export const initial = ()=>validate(seed);
export async function readClub() {
    const row = sql.prepare('SELECT revision,document FROM club_content WHERE id=1').get();
    return row ? {
        revision: row.revision,
        doc: validate(JSON.parse(row.document))
    } : {
        revision: 0,
        doc: initial()
    };
}
export function visible(doc, now = Date.now()) {
    const publicDoc = {
        settings: {
            ...doc.settings
        }
    };
    if (doc.settings.maintenance) return {
        settings: {
            maintenance: true,
            maintenanceText: doc.settings.maintenanceText
        }
    };
    if (doc.settings.recruitment !== 'Open' || doc.settings.closes && localTime(String(doc.settings.closes)) <= now) {
        publicDoc.settings.form = '';
        if (doc.settings.recruitment === 'Open') publicDoc.settings.recruitment = 'Closed';
    }
    for (const [key, list] of Object.entries(doc)){
        if (!Array.isArray(list)) continue;
        publicDoc[key] = list.filter((r)=>!r.draft && (!r.publish || localTime(String(r.publish)) <= now) && (!r.until || localTime(String(r.until)) > now)).map((r)=>{
            if (key === 'events' && (r.sample || r.closed || localTime(String(r.deadline || r.date + 'T' + r.time)) <= now)) return {
                ...r,
                url: '',
                pay: '',
                closed: !r.sample
            };
            return r;
        });
    }
    publicDoc.team = publicDoc.team.filter((t)=>!!t.group);
    const publishedTeams = new Set(publicDoc.team.map((t)=>t.id));
    publicDoc.members = publicDoc.members.filter((m)=>publishedTeams.has(m.teamId));
    return publicDoc;
}
export const sameSite = (r)=>![
        'cross-site',
        'same-site'
    ].includes(r.headers.get('sec-fetch-site') || '') && r.headers.get('x-club-action') === 'edit';
export async function commit(rev, doc) {
    const document = JSON.stringify(doc);
    if (document.length > 750000) throw Error('Content exceeds the site limit. Shorten descriptions or remove old drafts.');
    const result = rev === 0
        ? sql.prepare('INSERT OR IGNORE INTO club_content (id,revision,document,updated) VALUES (1,1,?,?)').run(document, Date.now())
        : sql.prepare('UPDATE club_content SET document=?, revision=revision+1, updated=? WHERE id=1 AND revision=?').run(document, Date.now(), rev);
    return result.changes === 1;
}
