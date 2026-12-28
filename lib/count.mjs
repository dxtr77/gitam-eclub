import { readClub, visible } from './club.mjs';
import { sql } from './database.mjs';
export async function POST(request) {
    const key = new URL(request.url).searchParams.get('key') || '';
    const [type, page] = key.split(':');
    if (request.headers.get('sec-fetch-site') === 'cross-site' || key.length > 100) return new Response(null, {
        status: 400
    });
    const valid = [
        'home',
        'about',
        'events',
        'initiatives',
        'team',
        'gallery',
        'contact',
        'pitch',
        'links',
        'startups',
        'recognition',
        'privacy',
        'terms',
        'join',
        'recruitment'
    ];
    if (!valid.includes(key)) {
        if (![
            'event',
            'register'
        ].includes(type) || key !== type + ':' + page) return new Response(null, {
            status: 400
        });
        const rows = visible((await readClub()).doc).events;
        if (!Array.isArray(rows) || !rows.some((r)=>r.slug === page)) return new Response(null, {
            status: 400
        });
    }
    sql.prepare('INSERT INTO club_metrics (key,visits) VALUES (?,1) ON CONFLICT(key) DO UPDATE SET visits=visits+1').run(key);
    return new Response(null, {
        status: 204
    });
}
