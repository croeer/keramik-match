import { deck, recommend } from './ranking.mjs';
import { analytics } from './analytics.js';
import { makeStory, shareStory } from './story.js';

const root = document.querySelector('#match');
const find = selector => root.querySelector(selector);
const products = JSON.parse(root.dataset.products);
const demo = root.dataset.demo === 'true';
const questions = [...root.querySelectorAll('.question')];
const welcome = find('#welcome'), swipe = find('#swipe'), results = find('#results');
const card = find('.card'), share = find('#share'), status = find('[role=status]');
const currency = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', trailingZeroDisplay: 'stripIfInteger' });
const track = analytics();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let answers = {}, cards = [], history = [], busy = false, drag = null;

function fallback(image) {
  image.classList.add('failed');
  image.alt = 'Foto nicht verfügbar';
  image.src = '/favicon.svg';
}
root.addEventListener('error', event => {
  const img = event.target;
  if (img instanceof HTMLImageElement && !img.classList.contains('failed')) fallback(img);
}, true);
for (const img of root.querySelectorAll('img[src]')) {
  if (img.complete && !img.naturalWidth) fallback(img);
}

function show(stage) {
  for (const section of root.querySelectorAll('.stage')) section.hidden = section !== stage;
  window.scrollTo(0, 0);
  stage.querySelector('h1,h2').focus({ preventScroll: true });
  if (!reduced.matches) stage.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 230 });
}

find('#start').onclick = () => {
  track('match_started');
  show(questions[0]);
};
questions.forEach((question, index) => {
  const key = question.dataset.key;
  question.querySelector('.prev').onclick = () => show(questions[index - 1] ?? welcome);
  for (const option of question.querySelectorAll('.options button')) {
    option.onclick = () => {
      answers[key] = key === 'budget' ? Number(option.value) : option.value;
      track('question_answered', { question: key, choice: option.value });
      if (questions[index + 1]) return show(questions[index + 1]);
      cards = deck(products, answers);
      history = [];
      if (!cards.length) return finish();
      show(swipe);
      renderCard();
    };
  }
});

function fillProduct(element, product) {
  const img = element.querySelector('img');
  img.classList.remove('failed');
  img.alt = 'Malbeispiel für ' + product.name;
  img.src = product.image;
  element.querySelector('h3').textContent = product.name;
  element.querySelector('.caption span').textContent = currency.format(product.price);
}

function renderCard() {
  const index = history.length;
  const product = cards[index];
  fillProduct(card, product);
  find('#counter').textContent = `Stück ${index + 1} von ${cards.length}`;
  find('#swipe progress').max = cards.length;
  find('#swipe progress').value = index + 1;
  if (index === 0 && document.activeElement === find('#undo')) find('#skip').focus();
  find('#undo').disabled = index === 0;
  if (cards[index + 1]) new Image().src = cards[index + 1].image;
  track('product_viewed', { id: product.id });
}

function undo() {
  if (busy || drag || !history.length) return;
  history = history.slice(0, -1);
  if (swipe.hidden) show(swipe);
  renderCard();
  if (!reduced.matches) card.animate([{ transform: 'scale(.94)' }, { transform: 'none' }], { duration: 190 });
}
find('#last').onclick = find('#undo').onclick = undo;
find('#swipe .prev').onclick = () => {
  if (!busy && !drag) show(questions.at(-1));
};

function move(x) {
  const fraction = Math.min(1, Math.abs(x) / (card.offsetWidth * .28));
  card.style.transform = reduced.matches ? '' : `translateX(${x}px) rotate(${Math.sign(x) * 9 * fraction}deg)`;
  find('.yes').style.opacity = x > 0 ? fraction : 0;
  find('.no').style.opacity = x < 0 ? fraction : 0;
}

async function choose(like) {
  if (busy || drag || swipe.hidden) return;
  busy = true;
  const id = cards[history.length].id;
  if (!reduced.matches) {
    const sign = like ? 1 : -1;
    const distance = Math.min(innerWidth, 650) * sign;
    const animation = card.animate([
      { transform: card.style.transform || 'none', opacity: 1 },
      { transform: `translate(${distance}px, -35px) rotate(${sign * 22}deg)`, opacity: 0 }
    ], { duration: 240, easing: 'cubic-bezier(.27,.64,.59,1)' });
    await animation.finished;
  }
  history.push({ id, like });
  track(like ? 'product_liked' : 'product_skipped', { id });
  move(0);
  busy = false;
  if (history.length === cards.length) return finish();
  renderCard();
  if (!reduced.matches) card.animate([{ transform: 'scale(.96) rotate(-2deg)' }, { transform: 'none' }], { duration: 200 });
}
find('#skip').onclick = () => choose(false);
find('#like').onclick = () => choose(true);
document.addEventListener('keydown', event => {
  if (swipe.hidden || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (!['ArrowLeft','ArrowRight','Backspace'].includes(event.key)) return;
  event.preventDefault();
  if (event.repeat) return;
  if (event.key === 'Backspace') undo();
  else choose(event.key === 'ArrowRight');
});

card.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0 || busy || drag) return;
  card.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, start: event.clientX, time: event.timeStamp };
};
card.onpointermove = event => {
  if (drag?.id === event.pointerId) move(event.clientX - drag.start);
};
card.onpointerup = card.onlostpointercapture = card.onpointercancel = event => {
  if (drag?.id !== event.pointerId) return;
  const dx = event.clientX - drag.start;
  const velocity = Math.abs(dx) / Math.max(1, event.timeStamp - drag.time);
  drag = null;
  if (event.type === 'pointerup' && (Math.abs(dx) > card.offsetWidth * .26 || (velocity > .6 && Math.abs(dx) > 42))) {
    choose(dx > 0);
  } else {
    if (!reduced.matches) card.animate([{ transform: card.style.transform || 'none' }, { transform: 'none' }],
      { duration: 295, easing: 'cubic-bezier(.22,1.45,.42,1)' });
    move(0);
  }
};

function reason(product) {
  const liked = history.some(item => item.like && item.id === product.id);
  if (liked && answers.for === 'gift' && product.gift) return 'Dein Geschenktipp';
  if (liked && !product.styles.includes(answers.style)) return 'Dein Favorit';
  if (answers.for === 'gift' && product.gift) return 'Für dein Geschenk';
  if (product.styles.includes(answers.style)) return {
    schlicht: 'Schlicht & elegant', bunt: 'Bunt & verspielt',
    natur: 'Natürlich & gemütlich', kreativ: 'Ausgefallen & kreativ'
  }[answers.style];
  if (history.some(item => item.like && products.find(p => p.id === item.id)?.category === product.category))
    return 'Ähnlich wie dein Favorit';
  return answers.budget < Infinity ? 'In deinem Budget' : 'Zum Ausprobieren';
}

function addMatch(product) {
  const node = find('template').content.cloneNode(true);
  fillProduct(node, product);
  node.querySelector('.reason').textContent = reason(product);
  node.querySelector('article > p').textContent = product.why;
  node.querySelector('details p').textContent = product.idea;
  for (const image of product.inspiration) {
    const example = new Image();
    example.alt = 'Weitere Malidee für ' + product.name;
    example.loading = 'lazy';
    example.src = image;
    node.querySelector('.examples').append(example);
  }
  node.querySelector('details').ontoggle = event => {
    if (event.target.open) track('recommendation_clicked', { id: product.id });
  };
  find('.matches').append(node);
}

function finish() {
  const matches = recommend(products, answers, history);
  const count = matches.length;
  track('match_completed', { count });
  const heading = find('#results h2');
  heading.textContent = count ? 'Wir haben ein Match! ' : 'Noch kein Match';
  const heart = document.createElement('span');
  heart.textContent = '❤️';
  heart.style.display = 'inline-block';
  if (count) heading.append(heart);
  find('#summary').textContent = !products.length ? 'Gerade ist keine Keramik verfügbar.'
    : !cards.length ? 'Für dieses Budget ist gerade kein Stück verfügbar.'
    : !count ? 'Du hast alle Stücke übersprungen. Möchtest du deine Wahl ändern?'
    : !history.some(item => item.like) ? 'Diese Stücke hast du noch nicht gesehen.'
    : 'Du findest dein Lieblingsstück nicht im Regal? Zeig uns einfach das Foto.';
  find('.matches').replaceChildren();
  matches.forEach(addMatch);
  find('#last').hidden = !history.length;
  share.hidden = !count;
  share.disabled = true;
  status.textContent = '';
  show(results);
  if (!count) return;
  if (!reduced.matches) {
    heart.animate([
      { transform: 'scale(.5) rotate(-12deg)' }, { transform: 'scale(1.25) rotate(10deg)' },
      { transform: 'scale(.92)' }, { transform: 'scale(1)' }
    ], { duration: 650, easing: 'ease-out' });
    for (const article of root.querySelectorAll('.matches article')) {
      article.animate([{ transform: 'translateY(16px) rotate(-2deg)' }, { transform: 'translateY(-5px)' },
        { transform: 'none' }], { duration: 480, easing: 'ease-out' });
    }
  }
  // Prepare the file ahead of the tap so iOS retains user activation.
  const list = history;
  makeStory(matches, demo).then(file => {
    if (history !== list || results.hidden) return;
    share.disabled = false;
    share.onclick = async () => {
      share.disabled = true;
      try {
        const method = await shareStory(file);
        if (!method || history !== list) return;
        track('match_shared', { method });
        status.textContent = method === 'download' ? 'Dein Story-Bild wird heruntergeladen.' : 'Bild geteilt.';
      } finally {
        if (history === list) share.disabled = false;
      }
    };
  }).catch(() => {
    if (history === list) status.textContent = 'Das Story-Bild konnte nicht erstellt werden.';
  });
}
find('#again').onclick = () => {
  answers = {};
  history = [];
  show(welcome);
};
