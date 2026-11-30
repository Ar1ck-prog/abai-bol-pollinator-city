// Downloads free-licensed lead photos of plant species from Wikipedia/Commons + attribution.
// Batched API queries + slow, retrying downloads (Wikimedia rate limits).
const fs = require('fs'), path = require('path');
const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
const UA = { 'User-Agent': 'hackathon-prototype/1.0 (educational demo)' };
const LIST = {
  topol: ['Populus nigra'], karagach: ['Ulmus pumila'], bereza: ['Betula pendula'], el: ['Picea schrenkiana', 'Picea abies'],
  sosna: ['Pinus sylvestris'], yasen: ['Fraxinus excelsior'], dub: ['Quercus robur'], klen: ['Acer platanoides'],
  iva: ['Salix alba'], abrikos: ['Prunus armeniaca'], yablonya: ['Malus sieversii'], kashtan: ['Aesculus hippocastanum'],
  akaciya: ['Robinia pseudoacacia'], lipa: ['Tilia cordata'], sofora: ['Styphnolobium japonicum'],
  krokus: ['Crocus vernus'], iva_koz: ['Salix caprea'], esparcet: ['Onobrychis viciifolia'], shalfey: ['Salvia nemorosa', 'Salvia officinalis'],
  chabrec: ['Thymus serpyllum'], facelia: ['Phacelia tanacetifolia'], issop: ['Hyssopus officinalis'], ehinaceya: ['Echinacea purpurea'],
  astra: ['Symphyotrichum dumosum', 'Symphyotrichum novi-belgii']
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const strip = s => String(s || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
async function get(u, asJson = true) {
  for (let a = 0; a < 6; a++) {
    const r = await fetch(u, { headers: UA });
    if (r.status === 429 || r.status >= 500) { const w = 4000 * (a + 1); console.log('wait', r.status, w); await sleep(w); continue; }
    if (!r.ok) throw new Error(r.status + ' ' + u);
    return asJson ? r.json() : Buffer.from(await r.arrayBuffer());
  }
  throw new Error('gave up ' + u);
}
(async () => {
  const credPath = path.join(out, 'credits.json');
  const credits = fs.existsSync(credPath) ? JSON.parse(fs.readFileSync(credPath, 'utf8')) : {};
  const allTitles = [...new Set(Object.values(LIST).flat())];
  const q = await get(`https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages&piprop=name&titles=${encodeURIComponent(allTitles.join('|'))}`);
  const norm = {}; (q.query.normalized || []).forEach(n => norm[n.from] = n.to);
  const redir = {}; (q.query.redirects || []).forEach(n => redir[n.from] = n.to);
  const pimg = {}; Object.values(q.query.pages).forEach(p => { if (p.pageimage) pimg[p.title] = p.pageimage; });
  const imgOf = t => { let x = norm[t] || t; x = redir[x] || x; return pimg[x]; };
  const files = [...new Set(allTitles.map(imgOf).filter(Boolean))];
  await sleep(1500);
  const ii = await get(`https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=520&titles=${encodeURIComponent(files.map(f => 'File:' + f).join('|'))}`);
  const inorm = {}; (ii.query.normalized || []).forEach(n => inorm[n.from] = n.to);
  const info = {}; Object.values(ii.query.pages).forEach(p => { if (p.imageinfo) info[p.title] = p.imageinfo[0]; });
  for (const [key, titles] of Object.entries(LIST)) {
    if (credits[key] && fs.existsSync(path.join(out, key + '.jpg'))) { console.log('have', key); continue; }
    let done = false;
    for (const title of titles) {
      const f = imgOf(title); if (!f) { console.log('no image', key, title); continue; }
      const t = 'File:' + f; const inf = info[inorm[t] || t]; if (!inf) { console.log('no info', key, f); continue; }
      const m = inf.extmetadata || {}; const lic = strip(m.LicenseShortName && m.LicenseShortName.value);
      if (!/^(CC|Public domain|PD)/i.test(lic)) { console.log('skip license', key, lic); continue; }
      await sleep(1500);
      try {
        const buf = await get(inf.thumburl, false);
        fs.writeFileSync(path.join(out, key + '.jpg'), buf);
        credits[key] = { file: f, author: strip(m.Artist && m.Artist.value).slice(0, 80), license: lic, page: inf.descriptionurl, latin: title };
        console.log(key, title, lic, buf.length); done = true; break;
      } catch (e) { console.log('err', key, e.message); }
    }
    if (!done) console.log('MISSING', key);
    fs.writeFileSync(credPath, JSON.stringify(credits, null, 1));
  }
})();
