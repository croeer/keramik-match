import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import catalog from '../src/match/catalog.json' with { type: 'json' };
import { publicCatalog } from '../src/match/catalog.mjs';
import { deck, recommend, score, weights } from '../src/match/ranking.mjs';
import { analytics } from '../src/match/analytics.js';

const products = publicCatalog(catalog.products, null);
const answers = { for: 'gift', style: 'natur', budget: 20 };
const piece = { ...products[0], price: 20 };
const other = { ...piece, id: 'alternative', category: 'Schale' };

test('all local photo paths exist and identifiers are unique', () => {
  for (const product of products) {
    for (const path of [product.image, ...product.inspiration]) assert.ok(existsSync('public' + path), path);
  }
  assert.throws(() => publicCatalog([piece,piece], null));
});

test('budget is inclusive, unavailable and over-budget likes cannot get through', () => {
  const input = [piece, { ...other, price: 20.01 }, { ...other, id: 'sold', available: false }];
  assert.deepEqual(deck(input, answers), [piece]);
  assert.deepEqual(recommend(input, answers, input.map(p => ({id:p.id,like:true}))), [piece]);
});

test('empty, tiny, all skipped and unseen catalogues', () => {
  assert.deepEqual(deck([], answers), []);
  assert.deepEqual(recommend([], answers, []), []);
  assert.deepEqual(recommend([piece], answers, []), [piece]);
  const skip = [{id:piece.id,like:false}];
  assert.deepEqual(recommend([piece], answers, skip), []);
  assert.deepEqual(recommend([piece,other], answers, skip), [other]);
  assert.equal(recommend([piece,other], answers, []).length, 2);
});

test('category diversity keeps near-duplicates out, even with fewer than three categories', () => {
  const copies = [piece, {...piece,id:'same'}, {...piece,id:'another'}];
  assert.equal(recommend(copies, answers, []).length, 2);
  assert.equal(recommend([...copies,other], answers, []).length, 3);
  const picks = recommend([...copies,other,{...other,id:'third',category:'Dose'}], answers, []);
  assert.equal(new Set(picks.map(p => p.category)).size, 3);
});

test('direct likes win, skips are excluded and similar unseen products benefit', () => {
  const unrelated = {...other,id:'four',styles:['kreativ'],size:'S',difficulty:'leicht'};
  const liked = [{id:unrelated.id,like:true}];
  assert.equal(recommend([piece, unrelated],answers,liked)[0].id, unrelated.id);
  assert.ok(score(piece,answers,[other],[]).total > score(piece,answers,[unrelated],[]).total);
  assert.ok(score(piece,answers,[],[other]).total < score(piece,answers,[],[unrelated]).total);
});

test('weights are configurable and commercial signals cannot displace a better customer match', () => {
  const favoured = { ...other, priority: 1, popularity: 0 };
  const popular = { ...piece, priority: 0, popularity: 1 };
  const input = [favoured, popular];
  assert.equal(recommend(input, answers, [])[0], favoured);
  assert.equal(recommend(input, answers, [], {...weights,priority:0})[0], popular);
  assert.equal(recommend([{...favoured,gift:false,popularity:1}, popular], answers, [])[0], popular);
  assert.ok(Math.abs(score(favoured, answers, [favoured], []).total - 0.9) < 1e-10);
});

test('deterministic across input order and quiz combinations, skips never reappear', () => {
  for (const style of ['natur','schlicht','bunt','kreativ']) {
    for (const budget of [20,30,40,Infinity]) {
      for (const recipient of ['gift','self','open']) {
        const a = {style,budget,for:recipient};
        const cards = deck(products,a);
        assert.equal(cards.length, Math.min(10, products.filter(p => p.price <= budget).length));
        assert.deepEqual(cards, deck(products.toReversed(),a));
        const history = cards.map(({id}, i) => ({id,like:i%2===0}));
        const picks = recommend(products,a,history);
        assert.deepEqual(picks, recommend(products.toReversed(),a,history));
        assert.ok(picks.every(p => p.price <= budget && !history.some(h => h.id === p.id && !h.like)));
        assert.equal(new Set(picks.map(p => p.category)).size, 3);
      }
    }
  }
});

test('private inputs stay private and only normalized priorities pass through', t => {
  const dir = mkdtempSync(join(tmpdir(),'match-test-'));
  t.after(() => rmSync(dir,{recursive:true}));
  const path = join(dir,'fixture.json');
  writeFileSync(path,JSON.stringify([
    { id:piece.id, contribution:2, space:1, sales:2, strategy:0 },
    { id:other.id, contribution:3, space:3, sales:5, strategy:1 }
  ]));
  const result = publicCatalog([{...piece,supplier:'PRIVATE'},other],path);
  assert.deepEqual(result.map(p => p.priority),[0.35,0.65]);
  assert.doesNotMatch(JSON.stringify(result),/PRIVATE|supplier|contribution|space|sales|strategy/);
  writeFileSync(path,JSON.stringify([{id:piece.id,space:0}]));
  assert.throws(() => publicCatalog([piece],path));
});

test('analytics is optional and forwards only approved fields', () => {
  analytics()('match_started');
  let payload;
  analytics(event => payload = event)('product_viewed',{id:'demo',email:'discard'});
  assert.equal(payload.id,'demo');
  assert.ok(!('email' in payload));
});
