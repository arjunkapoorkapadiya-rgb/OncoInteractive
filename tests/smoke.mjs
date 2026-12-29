// Smoke test for OncoInteractive labs & PubMed citations
// Run with: node tests/smoke.mjs (pass --online to verify live PubMed esummary titles)
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '..');
const labs = [
  'receptor-docking.html',
  'gene-changes.html',
  'why-cancer-comes-back.html',
  'finding-your-dose.html',
];

const expectedPmids = {
  '27959700': 'osimertinib', // AURA3 (Mok 2017)
  '28445469': 'ctdna',       // TRACERx (Abbosh 2017)
  '25923549': 'azd9291',     // Jänne 2015
  '27384348': 'circulating', // Tie 2016
};

const citedPmids = new Set();

for (const file of labs) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  assert.ok(!html.includes('28199328'), `${file} still contains wrong PMID 28199328`);
  assert.ok(!html.includes('role="tablist"'), `${file} should use role="group" instead of role="tablist"`);
  assert.ok(html.includes('trapDialogFocus'), `${file} should trap focus in finish dialog`);
  if (file === 'finding-your-dose.html') {
    assert.ok(html.includes('if (d < 65)'), 'finding-your-dose.html zone threshold must match 65-100 mg band');
    assert.ok(!html.includes('All 4 labs explored · Progress saved locally</p>'), 'finding-your-dose.html must not unconditionally claim all 4 labs explored');
  }
  for (const m of html.matchAll(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/g)) {
    citedPmids.add(m[1]);
  }
}

assert.ok(citedPmids.has('27959700'), 'Expected AURA3 PMID 27959700 in citations');
const lp = fs.readFileSync(path.join(root, 'lab-progress.js'), 'utf8');
assert.ok(lp.includes('summary'), 'lab-progress.js must guard <summary> from keyboard shortcut override');
assert.ok(lp.includes('[role="button"]'), 'lab-progress.js must guard [role="button"] SVGs from Space override');
assert.ok(lp.includes('function trapDialogFocus'), 'lab-progress.js must export trapDialogFocus');

console.log(`Offline checks passed for ${labs.length} labs (${citedPmids.size} unique PMIDs).`);

if (process.argv.includes('--online')) {
  const ids = [...Object.keys(expectedPmids)].join(',');
  const res = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${ids}&retmode=json`);
  assert.ok(res.ok, `NCBI esummary HTTP ${res.status}`);
  const data = await res.json();
  for (const [pmid, needle] of Object.entries(expectedPmids)) {
    const title = String(data?.result?.[pmid]?.title || '').toLowerCase();
    assert.ok(title.includes(needle), `PMID ${pmid} title mismatch: ${title}`);
    console.log(`  PMID ${pmid} OK: ${data.result[pmid].title}`);
  }
}
