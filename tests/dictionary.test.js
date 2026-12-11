import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lookup } from '../public/lib/dictionary.js';

const first = (q) => lookup(q).results[0];

test('finds nouns with gender and plural', () => {
  const r = first('עיר');
  assert.equal(r.entry.type, 'noun');
  assert.equal(r.entry.gender, 'f');
  assert.equal(r.entry.plural.p, 'ערים');
});

test('finds an entry from any inflected form', () => {
  assert.equal(first('הלכתי').entry.lemma.p, 'ללכת');
  assert.deepEqual(first('הלכתי').matches[0], { kind: 'verb', tense: 'past', slot: '1s' });
  assert.equal(first('גדולות').entry.lemma.p, 'גדול');
  assert.equal(first('שיניים').entry.lemma.p, 'שן');
  assert.equal(first('נתתי').entry.lemma.p, 'לתת');
});

test('works with nikkud, prefixes, spelling variants and English', () => {
  assert.equal(first('שֻׁלְחָן').entry.lemma.p, 'שולחן');
  const pref = first('והספרים');
  assert.equal(pref.entry.lemma.p, 'ספר');
  assert.equal(pref.prefix, 'וה');
  assert.equal(first('דבר').entry.type, 'verb');
  assert.equal(first('write').entry.lemma.p, 'לכתוב');
});

test('unknown words return nothing (so the app can ask AI)', () => {
  assert.equal(lookup('קרנפים').results.length, 0);
});

test('plural-only nouns have no singular and match as plural', () => {
  for (const q of ['אופניים', 'אוֹפַנַּיִם', 'bicycle']) {
    const r = first(q);
    assert.equal(r.entry.lemma.p, 'אופניים', q);
    assert.equal(r.entry.pluralOnly, true, q);
    assert.equal(r.entry.plural.p, 'אופניים', q);
  }
  assert.deepEqual(first('אופניים').matches, [{ kind: 'plural' }]);
  for (const q of ['מים', 'שמיים', 'חיים', 'מכנסיים', 'משקפיים', 'צוהריים']) {
    assert.equal(first(q).entry.pluralOnly, true, q);
    assert.deepEqual(first(q).matches, [{ kind: 'plural' }], q);
  }
  assert.equal(first('ספר').entry.pluralOnly, false);
});

test('finds nouns, adjectives and adverbs beyond verbs', () => {
  // תוכן is also a rare verb form (תּוּכַן, "will be prepared"); the noun comes first.
  const content = lookup('תוכן').results;
  assert.equal(content[0].entry.type, 'noun');
  assert.equal(content[0].entry.gloss, 'content, contents');
  // טוחן is a noun and the present tense of טָחַן.
  const grinder = lookup('טוחן').results;
  assert.equal(grinder[0].entry.type, 'noun');
  assert.match(grinder[0].entry.gloss, /grinder/);
  assert.deepEqual(grinder[1].matches, [{ kind: 'verb', tense: 'present', slot: 'ms' }]);
  assert.equal(first('content').entry.lemma.p, 'תוכן');
  assert.equal(first('grinder').entry.lemma.p, 'טוחן');
  assert.ok(lookup('content').results.some((r) => r.entry.type === 'adjective' && r.entry.lemma.p === 'מרוצה'));

  for (const [q, gloss] of [['מהר', 'quickly, fast'], ['מַהֵר', 'quickly, fast'], ['עדיין', 'still, yet'], ['אחר כך', 'afterwards, later'], ['בדרך כלל', 'usually']]) {
    const r = first(q);
    assert.equal(r.entry.type, 'adverb', q);
    assert.equal(r.entry.gloss, gloss, q);
    assert.deepEqual(r.matches, [{ kind: 'adverb' }], q);
  }
  assert.equal(first('quickly').entry.lemma.p, 'מהר');
  assert.equal(first('usually').entry.lemma.p, 'בדרך כלל');
});

test('nouns spelled alike keep their own examples', () => {
  const company = lookup('company').results.find((r) => r.entry.lemma.n === 'חֶבְרָה');
  const friend = lookup('חברה').results.find((r) => r.entry.lemma.n === 'חֲבֵרָה');
  assert.match(company.entry.example.en, /company/);
  assert.doesNotMatch(friend.entry.example.en, /company/);
});
