// Astro frontmatter only. Never import this file from browser code.
import { readFileSync } from 'node:fs';
import { isAbsolute } from 'node:path';

function priorities(path) {
  if (!path) return new Map();
  if (!isAbsolute(path)) throw Error('Use an absolute path for MATCH_PRIVATE_FILE');
  const rows = JSON.parse(readFileSync(path, 'utf8'));
  const unique = new Set();
  for (const row of rows) {
    if (unique.has(row.id) || !row.id || ![row.contribution, row.space, row.sales, row.strategy].every(Number.isFinite)
      || row.space <= 0 || row.sales < 0 || row.strategy < 0 || row.strategy > 1) {
      throw Error('Invalid private match input');
    }
    unique.add(row.id);
  }
  const metrics = [
    [0.35, r => r.contribution],
    [0.35, r => r.contribution / r.space],
    [0.2, r => r.sales],
    [0.1, r => r.strategy],
  ];
  const scores = new Map(rows.map(row => [row.id, 0]));
  for (const [weight, metric] of metrics) {
    const values = rows.map(metric);
    const min = Math.min(...values), max = Math.max(...values);
    rows.forEach(({ id }, index) => {
      const normalized = max === min ? 0.5 : (values[index] - min) / (max - min);
      scores.set(id, scores.get(id) + weight * normalized);
    });
  }
  return scores;
}

export function publicCatalog(products, path = process.env.MATCH_PRIVATE_FILE) {
  const scores = priorities(path);
  const seen = new Set();
  const validImage = value => /^\/keramik-match\/[a-z0-9-]+\.(webp|jpg|png)$/.test(value);
  return products.filter(p => p.available === true).map(product => {
    const { id, name, category, price, image, inspiration, styles, difficulty, gift, size, popularity, idea, why } = product;
    if (seen.has(id) || !/^[a-z0-9-]+$/.test(id) || !Number.isFinite(price) || price <= 0 ||
        !Number.isFinite(popularity) || popularity < 0 || popularity > 1 || !validImage(image) ||
        !inspiration.every(validImage) || !styles.length || !styles.every(s => ['schlicht','natur','bunt','kreativ'].includes(s)) ||
        typeof gift !== 'boolean' || ![id,name,category,difficulty,size,idea,why].every(s => typeof s === 'string' && s)) {
      throw Error('Invalid public match product');
    }
    seen.add(id);
    return { id, name, category, price, image, inspiration, styles, difficulty, gift, size,
      available: true, popularity, idea, why, priority: Number((scores.get(id) ?? 0.5).toFixed(2)) };
  });
}
