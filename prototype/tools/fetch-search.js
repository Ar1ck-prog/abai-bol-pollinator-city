// Replace specific entries with a Commons search result photo (CC / PD only).
const fs = require('fs'), path = require('path');
const out = process.argv[2];
const JOBS = { kashtan: 'Aesculus hippocastanum inflorescence' };
const MUST = /flower|blossom|blüte|bloei|inflorescen|candle/i;
const UA = { 'User-Agent': 'hackathon-prototype/1.0 (educational demo)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const strip = s => String(s || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
async function get(u, js = true) { for (let a = 0; a < 6; a++) { const r = await fetch(u, { headers: UA }); if (r.status === 429 || r.status >= 500) { await sleep(4000 * (a + 1)); continue; } if (!r.ok) throw new Error(r.status); return js ? r.json() : Buffer.from(await r.arrayBuffer()); } throw new Error('gave up'); }
(async () => {
  const credPath = path.join(out, 'credits.json'); const credits = JSON.parse(fs.readFileSync(credPath, 'utf8'));
  for (const [key, q] of Object.entries(JOBS)) {
    const r = await get(`https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=${encodeURIComponent(q + ' filetype:bitmap')}&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=520`);
    const pages = Object.values(r.query.pages).sort((a, b) => a.index - b.index);
    for (const p of pages) {
      const inf = p.imageinfo && p.imageinfo[0]; if (!inf || inf.mime !== 'image/jpeg') continue;
      const m = inf.extmetadata || {}; const lic = strip(m.LicenseShortName && m.LicenseShortName.value);
      if (!/^(CC|Public domain|PD)/i.test(lic)) continue;
      const cat = strip(m.Categories && m.Categories.value); if (/illustration|drawing|herbarium|Köhler/i.test(cat + p.title)) continue;
      if (!MUST.test(p.title)) continue;
      await sleep(1500);
      const buf = await get(inf.thumburl, false);
      fs.writeFileSync(path.join(out, key + '.jpg'), buf);
      credits[key] = { file: p.title.replace(/^File:/, ''), author: strip(m.Artist && m.Artist.value).slice(0, 80), license: lic, page: inf.descriptionurl, latin: credits[key] && credits[key].latin };
      console.log(key, p.title, lic, buf.length); break;
    }
    await sleep(1500);
  }
  fs.writeFileSync(credPath, JSON.stringify(credits, null, 1));
})();
