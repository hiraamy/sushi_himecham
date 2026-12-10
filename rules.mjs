export const MENU = Object.freeze({
  tuna:   { name: 'まぐろ',   price: 180 },
  salmon: { name: 'サーモン', price: 160 },
  shrimp: { name: 'えび',     price: 140 },
  egg:    { name: 'たまご',   price: 100 }
});

export const GIFT_MINIMUM = 5;
export const GIFT_LINE = 'れんがさんへのおみやにしよ〜🎶';
const RENGA_LINES = ['あ、ありがとな……！', '大丈夫か？', 'オレさま、そんなたくさん食べられないぞ……？'];

export function rengaOffersHelp(giftNumber) {
  return giftNumber >= 4 && giftNumber % 2 === 0;
}

export function rengaReply(giftNumber) {
  if (giftNumber > RENGA_LINES.length) {
    return rengaOffersHelp(giftNumber) ? 'オレもてつだおうか？' : 'たくさんおみやありがとうな……';
  }
  return RENGA_LINES[giftNumber - 1] ?? '';
}

export const GUESTS = Object.freeze({
  cat:    { name: '三毛ねこさん', thanks: 'おいしいにゃ〜！', more: 'もうひとつ、お願いにゃ。', request: 'にしてにゃ！' },
  dog:    { name: 'しばいぬさん', thanks: 'ごちそうさま、わん！', more: 'もうひとつも楽しみ！', request: 'にしてほしいわん！' },
  rabbit: { name: 'うさぎさん',   thanks: 'ふわっ、おいしい！', more: 'あとひとつ、お願い♪', request: 'にしてね♪' },
  bear:   { name: 'くまさん',     thanks: 'うまいなぁ〜！', more: '次のも、たのしみだな。', request: 'にしてくれるかい？' }
});

const OPENING_DAY = [
  ['cat', ['salmon']],
  ['dog', ['tuna']],
  ['rabbit', ['egg']],
  ['bear', ['salmon', 'shrimp']],
  ['cat', []],
  ['dog', []],
  ['cat', []]
];

// The words and their left-to-right serving sequence belong to the same ticket.
const REGULAR_ORDERS = {
  cat: [
    ['オレンジのしましまをふたつ。間にたまごを入れてにゃ！', ['salmon', 'egg', 'salmon']],
    ['赤身、しっぽのあるの、赤身の順でお願いにゃ。', ['tuna', 'shrimp', 'tuna']],
    ['黄色いのを最初と最後に。真ん中はオレンジのしましまにゃ。', ['egg', 'salmon', 'egg']]
  ],
  dog: [
    ['まず赤身！ 次はしっぽのあるのをお願いだわん。', ['tuna', 'shrimp']],
    ['黄色、オレンジのしましま、しっぽの順がいいわん！', ['egg', 'salmon', 'shrimp']],
    ['しっぽのあるのをふたつ。間に赤身をはさんで、わん！', ['shrimp', 'tuna', 'shrimp']]
  ],
  rabbit: [
    ['黄色いのをひとつ。その次は赤身をお願い♪', ['egg', 'tuna']],
    ['オレンジのしましま、赤身、黄色の順がいいな♪', ['salmon', 'tuna', 'egg']],
    ['黄色いのをふたつ続けて、最後にしっぽのあるのをひとつ♪', ['egg', 'egg', 'shrimp']]
  ],
  bear: [
    ['しっぽのあるのから。次はオレンジのしましまを頼むよ。', ['shrimp', 'salmon']],
    ['赤身をふたつ。間に黄色いのをひとつ頼むよ。', ['tuna', 'egg', 'tuna']],
    ['オレンジのしましまをふたつ続けて、最後は赤身だよ。', ['salmon', 'salmon', 'tuna']]
  ]
};

const DISH_CLUES = { tuna: '赤身', salmon: 'しましま', shrimp: 'えび', egg: 'たまご' };

function ticketItems(keys, specialIndex = -1) {
  return keys.map((key, index) => ({ key, served: false, needsSpecial: index === specialIndex }));
}

function newTicket(guest, priorVisits, plainDishes, requestsSpecial) {
  const recipes = REGULAR_ORDERS[guest];
  if (requestsSpecial) {
    const trios = recipes.filter(([, keys]) => keys.length === 3);
    const [, keys] = trios[Math.floor(priorVisits / 2) % trios.length];
    const [first, middle, last] = keys.map(key => DISH_CLUES[key]);
    const request = GUESTS[guest].request;
    const clue = first === last
      ? first + 'をふたつ。間の' + middle + 'だけ特上' + request
      : first + '、特上の' + middle + '、' + last + 'の順' + request;
    return { kind: 'special', clue, items: ticketItems(keys, 1) };
  }
  if (!priorVisits) return { kind: 'menu', clue: '', items: ticketItems(plainDishes) };
  const recipe = priorVisits === 1 ? 0 : 1 + (priorVisits - 2) % (recipes.length - 1);
  const [clue, keys] = recipes[recipe];
  return { kind: 'regular', clue, items: ticketItems(keys) };
}

function shuffled(values, random) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export function startDay(day = 1, random = Math.random, previousVisits = {}) {
  const animals = shuffled(Object.keys(GUESTS), random);
  const dishes = shuffled(Object.keys(MENU), random);
  const visits = { ...previousVisits };
  const scheduled = { ...visits };
  const schedule = day === 1
    ? OPENING_DAY
    : [...animals, animals[0]].map((guest, index) => [guest, [dishes[index % dishes.length]]]);
  const specialVisit = day === 1 ? 4 : 0;
  const orders = schedule.map(([guest, plainDishes], index) => {
    const priorVisits = scheduled[guest] || 0;
    scheduled[guest] = priorVisits + 1;
    return { guest, priorVisits, delivered: [], ...newTicket(guest, priorVisits, plainDishes, index === specialVisit) };
  });
  return { day, visits, orders, index: 0, cash: 0, pieces: 0, specials: 0, staffMeals: [] };
}

export function serve(state, key, special = false) {
  const order = state.orders[state.index];
  if (!order || !Object.hasOwn(MENU, key) || order.delivered.length === order.items.length) {
    return { matched: false, complete: false };
  }
  const item = order.clue
    ? order.items.find(dish => !dish.served)
    : order.items.find(dish => !dish.served && dish.key === key);
  const correctDish = item?.key === key;
  if (!correctDish || (item.needsSpecial && !special)) {
    state.staffMeals.push(key);
    return correctDish
      ? { matched: false, complete: false, needsSpecial: true }
      : { matched: false, complete: false };
  }
  item.served = true;
  order.delivered.push(key);
  state.cash += MENU[key].price;
  state.pieces++;
  if (special) state.specials++;
  const complete = order.items.every(dish => dish.served);
  if (complete) state.visits[order.guest] = (state.visits[order.guest] || 0) + 1;
  return { matched: true, complete };
}

export function advanceGuest(state) {
  const finished = state.orders[state.index];
  if (!finished || !finished.items.every(dish => dish.served)) return;
  state.index++;
  if (state.index !== state.orders.length - 1) return;

  // The returning guest remembers their own last plate in the order they ate it.
  const returning = state.orders[state.index];
  const earlier = state.orders.slice(0, state.index).reverse().find(visit => visit.guest === returning.guest);
  if (earlier?.delivered.length !== 3) return;
  const [first, middle, last] = earlier.delivered;
  const swaps = ['shrimp', 'tuna', 'egg', 'salmon'].filter(key => key !== middle);
  const replacement = swaps[(state.day - 1) % swaps.length];
  returning.kind = 'refill';
  returning.previousMiddle = middle;
  returning.clue = 'さっきの三貫、真ん中だけ' + MENU[replacement].name + GUESTS[returning.guest].request;
  returning.items = ticketItems([first, replacement, last]);
}

// One full pass travels from right to left and back. Reduced motion uses held positions.
export function toppingPosition(elapsed, priorVisits, reducedMotion) {
  const period = 3200 - Math.min(priorVisits, 3) * 240;
  const cycle = (elapsed % period) / period;
  if (reducedMotion) return [1, 0, -1, 0][Math.floor(cycle * 4)];
  return Math.cos(cycle * 2 * Math.PI);
}

export function onTarget(position, priorVisits) {
  return Math.abs(position) <= (priorVisits ? .23 : .30);
}

export function landingAt(position, priorVisits) {
  if (onTarget(position, priorVisits)) return { special: true, shift: 0, tilt: 0 };
  return {
    special: false,
    shift: Math.sign(position) * (11 + 22 * Math.abs(position)),
    tilt: 11 * position
  };
}
