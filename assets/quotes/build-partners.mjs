// Writes HOF Partners' quote pages (assets/quotes/partners/*.html) from partnerQuotes.jsx. Run: node assets/quotes/build-partners.mjs
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
const root = new URL('../../', import.meta.url), out = new URL('assets/quotes/partners/', root);
const {defs, page} = new Function('window', readFileSync(new URL('partnerQuotes.jsx', root), 'utf8') + '\nreturn {defs:partnerPageDefs(), page:partnerPage};')({});
mkdirSync(out, {recursive:true});
defs.forEach(d => writeFileSync(new URL(`${d.id}.html`, out), page(d)));
console.log(`${defs.length} pages written`);
