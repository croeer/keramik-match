export const weights = { preferences: 0.45, swipes: 0.25, priority: 0.20, popularity: 0.10 };

function similarity(a, b) {
  return 0.45 * Number(a.category === b.category)
    + 0.35 * a.styles.filter(style => b.styles.includes(style)).length / a.styles.length
    + 0.1 * Number(a.size === b.size) + 0.1 * Number(a.difficulty === b.difficulty);
}

export function score(product, answers, likes, skips, w = weights) {
  const style = Number(product.styles.includes(answers.style));
  const recipient = answers.for === 'gift' ? Number(product.gift)
    : answers.for === 'self' ? Number(['Becher', 'Tasse', 'Teller', 'Schale', 'Set'].includes(product.category)) : 0.5;
  const preferences = 0.75 * style + 0.25 * recipient;
  const closest = group => Math.max(0, ...group.map(other => similarity(product, other)));
  const liked = likes.some(p => p.id === product.id);
  const swipes = liked ? 1 : 0.4 + 0.4 * closest(likes) - 0.4 * closest(skips);
  const relevance = w.preferences * preferences + w.swipes * swipes;
  const total = relevance + w.priority * product.priority + w.popularity * product.popularity;
  return { liked, relevance, total };
}

function ranked(products, answers, history, w) {
  const eligible = products.filter(p => p.available === true && p.price <= answers.budget);
  const choices = new Map(history.map(({ id, like }) => [id, like]));
  const likes = eligible.filter(p => choices.get(p.id) === true);
  const skips = eligible.filter(p => choices.get(p.id) === false);
  // Rank explicit likes first. Business signals may only break equal customer scores.
  return eligible.filter(p => choices.get(p.id) !== false)
    .map(p => ({ p, ...score(p, answers, likes, skips, w) }))
    .sort((a,b) => b.liked - a.liked || b.relevance - a.relevance ||
      b.total - a.total || a.p.id.localeCompare(b.p.id, 'de'))
    .map(entry => entry.p);
}

export function deck(products, answers, w = weights) {
  const pool = ranked(products, answers, [], w);
  // Interleave categories, reserving unseen alternatives when the catalogue allows.
  const cards = [];
  while (pool.length && cards.length < 10) {
    const index = pool.findIndex(p => p.category !== cards.at(-1)?.category);
    cards.push(...pool.splice(Math.max(0, index), 1));
  }
  return cards;
}

export function recommend(products, answers, history, w = weights) {
  const pool = ranked(products, answers, history, w);
  const result = [];
  while (pool.length && result.length < 3) {
    const index = pool.findIndex(p => !result.some(r => r.category === p.category));
    if (index < 0 && result.length === 2 && result[0].category === result[1].category) break;
    result.push(...pool.splice(Math.max(0, index), 1));
  }
  return result;
}
