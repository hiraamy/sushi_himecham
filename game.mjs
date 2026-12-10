import { GIFT_LINE, GIFT_MINIMUM, GUESTS, MENU, advanceGuest, landingAt, onTarget, rengaOffersHelp, rengaReply, serve, startDay, toppingPosition } from './rules.mjs';
import { drawIcon, drawPaper, drawRice } from './icons.mjs';
import { closeShopDay, pendingRengaOffer, takeRengaOffer } from './shop.mjs';

const byId = id => document.getElementById(id);
const scene = byId('scene');
const bubble = byId('order-bubble');
const guestPosition = byId('guest-position');
const board = byId('board-nigiri');
const fly = byId('fly-nigiri');
const mealStation = byId('meal-station');
const mealPlate = byId('meal-plate');
const looseTopping = byId('loose-topping');
const gradeStamp = byId('grade-stamp');
const makeButton = byId('make-button');
const helperButton = byId('helper-button');
const helperShift = byId('helper-shift');
const help = byId('help-dialog');
const results = byId('results-dialog');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const money = new Intl.NumberFormat('ja-JP');
let state = startDay();
let selected = null;
let phase = 'choose';
let visitingOffer = 0;
let helperStatus = 'ready';
let aim = null;
let audioContext;
let soundOn = false;
try { soundOn = localStorage.getItem('himechamu-sfx') === 'on'; } catch {}
const buttons = new Map();
const order = () => state.orders[state.index];
const caption = (text) => { byId('chef-line').textContent = text; };
const announce = (text) => { byId('announcer').textContent = text; };

function setupMenu() {
  for (const [key, dish] of Object.entries(MENU)) {
    const button = document.createElement('button');
    button.className = 'ingredient';
    button.type = 'button';
    button.dataset.dish = key;
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', dish.name + '、' + dish.price + '円');
    button.innerHTML = '<span class="pick-mark"><canvas data-icon="check" aria-hidden="true"></canvas></span>' +
      '<span class="dish-picture"><img alt="" src="art/' + key + '.webp"></span>' +
      '<span class="dish-info"><span class="dish-name">' + dish.name + '</span>' +
      '<span class="dish-price">' + dish.price + ' <small>円</small></span></span>';
    button.addEventListener('click', () => selectDish(key));
    byId('ingredients').append(button);
    buttons.set(key, button);
  }
}

function showSound() {
  const button = byId('sound-button');
  const label = soundOn ? '効果音をオフにする' : '効果音をオンにする';
  button.title = label;
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-pressed', String(soundOn));
  const icon = button.querySelector('canvas');
  icon.dataset.icon = soundOn ? 'volume' : 'muted';
  drawIcon(icon);
}

function tone(notes) {
  if (!soundOn) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    audioContext ??= new Audio();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    const time = audioContext.currentTime;
    for (const [frequency, delay, duration] of notes) {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const start = time + delay;
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(.0001, start);
      gain.gain.exponentialRampToValueAtTime(.11, start + .014);
      gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + .02);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    }
  } catch {}
}

const actionLabels = {
  choose: '謎の力で握る', aiming: 'ここで握る！', cooking: 'ふわっ……',
  serving: 'お待ちどうさま！', closed: '本日の営業終了'
};
const orderLabels = { menu: 'ご注文', regular: '常連さん', special: '特上指定', refill: 'おかわり' };
const helperLabels = { ready: '一貫おねがい', delivering: 'お届け中', done: 'お届けずみ' };

function controls() {
  const canChoose = phase === 'choose' || phase === 'aiming';
  for (const [key, button] of buttons) {
    button.setAttribute('aria-pressed', String(selected === key));
    button.disabled = !canChoose;
  }
  makeButton.disabled = !canChoose;
  makeButton.setAttribute('aria-disabled', String(phase !== 'aiming'));
  makeButton.classList.toggle('ready', phase === 'aiming');
  byId('make-label').textContent = actionLabels[phase];
  helperShift.hidden = !visitingOffer;
  helperButton.disabled = !canChoose || helperStatus !== 'ready';
  helperButton.textContent = helperLabels[helperStatus];
}

function renderTicket() {
  const ticket = byId('ticket-items');
  const { items, clue } = order();
  ticket.replaceChildren();
  const next = items.findIndex(dish => !dish.served);
  items.forEach((dish, index) => {
    const piece = document.createElement('span');
    piece.className = 'ticket-piece';
    piece.classList.toggle('done', dish.served);
    if (clue && !dish.served) {
      piece.classList.add('mystery');
      piece.classList.toggle('next', index === next);
      piece.textContent = '？';
      piece.setAttribute('role', 'img');
      const description = index === next ? '次に握る謎のネタ' : '謎のネタ';
      piece.setAttribute('aria-label', (index + 1) + '貫目、' + description + (dish.needsSpecial ? '、特上指定' : ''));
    } else {
      const img = new Image();
      img.src = 'art/' + dish.key + '.webp';
      img.alt = MENU[dish.key].name;
      const status = document.createElement('span');
      status.textContent = dish.served ? '✓' : '×1';
      status.setAttribute('aria-label', dish.served ? 'お渡し済み' : '一貫');
      piece.append(img, status);
    }
    if (dish.needsSpecial) {
      const mark = document.createElement('small');
      mark.className = 'ticket-grade';
      mark.textContent = '特上';
      if (!dish.served) mark.setAttribute('aria-hidden', 'true');
      piece.append(mark);
    }
    ticket.append(piece);
  });
}

function orderText() {
  if (order().clue) return order().clue;
  const pending = order().items.filter(dish => !dish.served).map(dish => MENU[dish.key].name);
  if (pending.length > 1) return pending.join('と') + 'をお願い！';
  return pending[0] + (order().items.length > 1 ? 'もお願い！' : 'をひとつ！');
}

function speak(tag, message) {
  byId('order-tag').textContent = tag === 'ご注文' ? orderLabels[order().kind] : tag;
  byId('order-message').textContent = message;
  bubble.classList.toggle('thanks', tag === 'お礼');
}

function resetStage() {
  stopAim();
  selected = null;
  gradeStamp.hidden = true;
  delete scene.dataset.grade;
  board.classList.remove('show');
  scene.classList.remove('summoning', 'thanked', 'renga-delivery');
  bubble.classList.remove('retry', 'thanks');
  byId('sale-float').classList.remove('pop');
}

function seatGuest() {
  resetStage();
  phase = 'choose';
  const customer = GUESTS[order().guest];
  const picture = byId('guest-image');
  picture.src = 'art/' + order().guest + '.webp';
  picture.alt = customer.name;
  byId('guest-name').textContent = customer.name;
  bubble.classList.toggle('riddle', Boolean(order().clue));
  byId('guest-count').textContent = state.index + 1;
  byId('guest-total').textContent = '/ ' + state.orders.length;
  byId('sales').textContent = money.format(state.cash);
  speak('ご注文', orderText());
  renderTicket();
  guestPosition.classList.remove('arrive', 'leave');
  void guestPosition.offsetWidth;
  guestPosition.classList.add('arrive');
  const welcome = state.index === 0 ? 'どれを握ろうかな？' : 'いらっしゃいませ♪';
  if (order().kind === 'refill') caption('この子の三貫、覚えてる？');
  else caption(order().clue ? '言葉をヒントに、順番にね。' : welcome);
  announce(customer.name + 'のご注文。' + orderText());
  controls();
}

async function openCounter() {
  const today = state;
  visitingOffer = 0;
  helperStatus = 'ready';
  seatGuest();
  const offer = await pendingRengaOffer();
  if (state !== today || phase === 'closed' || !offer) return;
  visitingOffer = offer;
  controls();
  announce('今日はれんがさんがおてつだい。一貫おねがいできるよ。' + GUESTS[order().guest].name + 'のご注文。' + orderText());
}

// Grade the very same position last painted on screen, even when a frame arrives late.
function paintAim(now) {
  if (!aim) return;
  if (aim.lastFrame !== null) aim.elapsed += Math.max(0, now - aim.lastFrame);
  aim.lastFrame = now;
  aim.position = toppingPosition(aim.elapsed, order().priorVisits, reduceMotion.matches);
  scene.style.setProperty('--aim-x', (aim.position * 72).toFixed(2) + '%');
  const centered = onTarget(aim.position, order().priorVisits);
  if (centered && !aim.centered) tone([[880, 0, .09]]);
  aim.centered = centered;
  scene.classList.toggle('centered', centered);
  aim.frame = requestAnimationFrame(paintAim);
}

function pauseAim() {
  if (!aim) return;
  cancelAnimationFrame(aim.frame);
  aim.frame = 0;
  aim.lastFrame = null;
}

function syncAim() {
  if (!aim) return;
  if (phase !== 'aiming' || help.open || document.hidden) pauseAim();
  else if (!aim.frame) paintAim(performance.now());
}

function stopAim() {
  pauseAim();
  aim = null;
  scene.classList.remove('aiming', 'centered');
}

function setTopping(key) {
  selected = key;
  bubble.classList.remove('retry');
  gradeStamp.hidden = true;
  delete scene.dataset.grade;
  scene.dataset.dish = key;
  const imageUrl = 'art/' + key + '.webp';
  looseTopping.src = imageUrl;
  for (const container of [board, fly]) {
    for (const image of container.querySelectorAll('.whole-sushi, .finished-topping')) image.src = imageUrl;
  }
}

function selectDish(key) {
  if ((phase !== 'choose' && phase !== 'aiming') || !MENU[key]) return;
  if (selected === key && phase === 'aiming') return;
  stopAim();
  setTopping(key);
  phase = 'aiming';
  aim = { position: 1, elapsed: 0, lastFrame: null, frame: 0, centered: false };
  scene.classList.add('aiming');
  syncAim();
  caption('シャリの真上でタップ！');
  announce(MENU[key].name + 'が浮いたよ。シャリの真上で「ここで握る！」を押してね。');
  controls();
  tone([[540, 0, .08]]);
}

// Keep each reveal on screen for its real duration, including on low-frame-rate devices.
function beat(milliseconds) {
  return new Promise(resolve => {
    let remaining = milliseconds;
    let started = 0;
    let timer = null;
    function finish() {
      document.removeEventListener('visibilitychange', sync);
      help.removeEventListener('game-pause', sync);
      help.removeEventListener('close', sync);
      resolve();
    }
    function sync() {
      if (timer !== null) {
        clearTimeout(timer);
        remaining = Math.max(0, remaining - (performance.now() - started));
        timer = null;
      }
      if (help.open || document.hidden) return;
      started = performance.now();
      timer = setTimeout(finish, remaining);
    }
    document.addEventListener('visibilitychange', sync);
    help.addEventListener('game-pause', sync);
    help.addEventListener('close', sync);
    sync();
  });
}

const returnFlightMs = 770;

function flySushi(toMealPlate = false) {
  if (reduceMotion.matches || !fly.animate) return;
  const stageRect = scene.getBoundingClientRect();
  const work = board.getBoundingClientRect();
  const guest = guestPosition.getBoundingClientRect();
  const w = fly.offsetWidth;
  const startX = work.left + work.width / 2 - stageRect.left - w / 2;
  const startY = work.top + work.height / 2 - stageRect.top - fly.offsetHeight / 2;
  const endX = guest.left + guest.width * .72 - stageRect.left - w / 2;
  const endY = guest.top + guest.height * .55 - stageRect.top - fly.offsetHeight / 2;
  const pose = (x, y, angle, scale) => 'translate(' + x + 'px,' + y + 'px) rotate(' + angle + 'deg) scale(' + scale + ')';
  if (toMealPlate) {
    const plate = mealPlate.getBoundingClientRect();
    const plateX = plate.left + plate.width / 2 - stageRect.left - w / 2;
    const plateY = plate.top - stageRect.top - fly.offsetHeight / 2;
    const atGuest = pose(endX, endY - 4, -10, .77);
    fly.animate([
      { transform: pose(startX, startY, -3, .9), opacity: 1 },
      { offset: .26, transform: atGuest, opacity: 1 },
      { offset: .40, transform: atGuest, opacity: 1 },
      { offset: .73, transform: pose((endX + plateX) / 2, Math.min(endY, plateY) - 26, 270, .8), opacity: 1 },
      { transform: pose(plateX, plateY, 360, .50), opacity: 1 }
    ], { duration: returnFlightMs, easing: 'ease-in-out' });
    return;
  }
  fly.animate([
    { transform: pose(startX, startY, -3, .9), opacity: 1 },
    { offset: .53, transform: pose((startX + endX) / 2, Math.min(startY, endY) - 20, -8, .92), opacity: 1 },
    { offset: .88, transform: pose(endX, endY, 3, .64), opacity: 1 },
    { transform: pose(endX, endY, 0, .45), opacity: 0 }
  ], { duration: 430, easing: 'ease-in-out' });
}

function renderStaffMeals() {
  const count = state.staffMeals.length;
  const gift = count >= GIFT_MINIMUM;
  mealStation.hidden = count === 0;
  mealStation.classList.toggle('gift-ready', gift);
  byId('meal-count').textContent = (gift ? 'おみや ' : 'まかない ') + count + '貫';
  const bites = state.staffMeals.slice(-5).map(key => {
    const image = new Image();
    image.src = 'art/' + key + '.webp';
    image.alt = '';
    return image;
  });
  byId('meal-bites').replaceChildren(...bites);
}

function makeSushi() {
  if (phase === 'choose' && !selected) {
    caption('先にネタを選んでね。');
    announce('お品書きからネタを選んでね。');
    return;
  }
  if (phase !== 'aiming' || !aim || help.open || document.hidden) return;
  const landing = landingAt(aim.position, order().priorVisits);
  return cookSushi(selected, landing);
}

async function askRenga() {
  if (!visitingOffer || helperStatus !== 'ready' || help.open || document.hidden) return;
  if (phase !== 'choose' && phase !== 'aiming') return;
  const next = order().items.find(dish => !dish.served);
  if (!next) return;
  const previousPhase = phase;
  phase = 'cooking';
  pauseAim();
  controls();
  if (!await takeRengaOffer(visitingOffer)) {
    visitingOffer = 0;
    phase = previousPhase;
    syncAim();
    controls();
    return;
  }
  helperStatus = 'delivering';
  setTopping(next.key);
  scene.style.setProperty('--aim-x', '0%');
  return cookSushi(next.key, { special: next.needsSpecial, shift: 0, tilt: 0 }, true);
}

async function cookSushi(key, landing, withRenga = false) {
  phase = 'cooking';
  stopAim();
  scene.style.setProperty('--land-x', landing.shift.toFixed(2) + '%');
  scene.style.setProperty('--land-angle', landing.tilt.toFixed(2) + 'deg');
  scene.dataset.grade = landing.special ? 'special' : (withRenga ? 'regular' : 'skewed');
  scene.classList.toggle('renga-delivery', withRenga);
  controls();
  byId('sale-float').classList.remove('pop');
  scene.classList.add('summoning');
  caption(withRenga ? 'れんがさん、お願い♪' : 'ふわっ……');
  tone([[523, 0, .16], [698, .13, .18]]);
  await beat(reduceMotion.matches ? 160 : 390);
  scene.classList.remove('summoning');
  board.classList.add('show');
  gradeStamp.textContent = landing.special ? '特上！' : 'ちょいずれ';
  gradeStamp.hidden = withRenga && !landing.special;
  if (!withRenga) caption(landing.special ? 'ぴったり、特上だよ♪' : 'ちょっと斜めにのったよ。');
  if (landing.special) tone([[880, 0, .18], [1175, .1, .24]]);
  await beat(670);
  const served = serve(state, key, landing.special);
  if (!served.matched) {
    const ticket = order();
    const oldMiddle = ticket.kind === 'refill' && ticket.guest === 'cat' &&
      ticket.delivered.length === 1 && key === ticket.previousMiddle;
    const guestLine = oldMiddle ? 'それはさっき食べたにゃ' : orderText();
    speak('ご注文', guestLine);
    bubble.classList.add('retry');
    let hint = order().clue ? '言葉と順番をもう一度！' : 'あれ？ ご注文をもう一度！';
    if (order().kind === 'refill') hint = 'さっきの三貫を思い出してね。';
    if (served.needsSpecial) hint = 'この一貫だけ、特上でもう一度！';
    caption(hint);
    announce(guestLine + '。' + hint);
    tone([[300, 0, .13], [249, .12, .18]]);
    gradeStamp.hidden = true;
    mealStation.hidden = false;
    flySushi(true);
    board.classList.remove('show');
    await beat(reduceMotion.matches ? 300 : returnFlightMs);
    renderStaffMeals();
    if (state.staffMeals.length === GIFT_MINIMUM) {
      caption(GIFT_LINE);
      announce(GIFT_LINE);
      await beat(1450);
      caption(hint);
    }
    speak('ご注文', orderText());
    selected = null;
    phase = 'choose';
    controls();
    return;
  }
  phase = 'serving';
  controls();
  flySushi();
  board.classList.remove('show');
  caption(withRenga ? 'れんがさんがお届け中♪' : 'へい、お待ち！');
  await beat(reduceMotion.matches ? 100 : 390);
  if (withRenga) {
    helperStatus = 'done';
    controls();
  }
  scene.classList.add('thanked');
  byId('sales').textContent = money.format(state.cash);
  const saleFloat = byId('sale-float');
  saleFloat.textContent = '+' + MENU[key].price + '円';
  saleFloat.classList.add('pop');
  renderTicket();
  const customer = GUESTS[order().guest];
  const reply = served.complete ? customer.thanks : (order().clue || customer.more);
  speak(served.complete ? 'お礼' : 'ご注文', reply);
  tone([[523, 0, .15], [659, .09, .15], [784, .17, .23]]);
  const rememberPlate = served.complete && order().kind === 'special';
  const reminder = rememberPlate ? 'この三貫、覚えておこう♪' : '';
  if (rememberPlate) caption(reminder);
  announce((withRenga ? 'れんがさんが' : '') + (landing.special ? '特上の' : '') + MENU[key].name + 'をお届け。' + (served.complete ? customer.thanks : orderText()) + reminder);
  await beat(rememberPlate ? 1700 : 840);
  if (!served.complete) {
    resetStage();
    phase = 'choose';
    speak('ご注文', orderText());
    const nextPiece = order().items.find(dish => !dish.served);
    if (nextPiece.needsSpecial) caption('次の一貫は特上で握ろう！');
    else caption(order().clue ? '次はどのネタかな？' : 'もうひとつ、握ろう。');
    controls();
    return;
  }
  guestPosition.classList.remove('arrive');
  guestPosition.classList.add('leave');
  await beat(reduceMotion.matches ? 80 : 280);
  advanceGuest(state);
  if (state.index < state.orders.length) seatGuest();
  else finishDay();
}

async function finishDay() {
  if (phase === 'closed') return;
  phase = 'closed';
  controls();
  byId('open-sign').lastElementChild.textContent = '閉店';
  byId('open-sign').classList.add('closed');
  byId('result-day').textContent = state.day + '日目の営業';
  byId('result-guests').textContent = state.orders.length + ' 組';
  byId('result-pieces').textContent = state.pieces + ' 貫';
  byId('result-specials').textContent = state.specials + ' 貫';
  byId('result-cash').textContent = money.format(state.cash) + ' 円';
  const count = state.staffMeals.length;
  const isGift = count >= GIFT_MINIMUM;
  byId('result-meal-count').textContent = count + ' 貫';
  byId('result-meal-label').textContent = isGift ? 'れんがさんへのおみや' : '本日のまかない';
  byId('result-message').textContent = isGift ? '「' + GIFT_LINE + '」' : '「へい、毎度ありっ♪」';
  byId('closing-meal').classList.toggle('is-gift', isGift);
  byId('gift-reaction').hidden = !isGift;
  let closingLine = '本日のまかないは' + count + '貫。';
  const number = isGift || visitingOffer ? await closeShopDay(isGift, visitingOffer) : 0;
  byId('again-label').textContent = rengaOffersHelp(number) ? 'れんがさんとお店をあける' : 'もう一度あそぶ';
  if (isGift) {
    const reply = rengaReply(number);
    byId('gift-number').textContent = 'おみや ' + number + '回目';
    byId('renga-line').textContent = '「' + reply + '」';
    closingLine = GIFT_LINE + ' れんがさん「' + reply + '」';
  }
  announce('本日の営業おしまい。売上は' + state.cash + '円。' + closingLine);
  tone([[523, 0, .18], [659, .13, .18], [784, .26, .18], [1046, .4, .3]]);
  results.showModal();
  byId('again-button').focus({ preventScroll: true });
}

byId('sound-button').addEventListener('click', () => {
  soundOn = !soundOn;
  try { localStorage.setItem('himechamu-sfx', soundOn ? 'on' : 'off'); } catch {}
  showSound();
  if (soundOn) tone([[660, 0, .14], [880, .09, .2]]);
});
byId('help-button').addEventListener('click', () => {
  help.showModal();
  help.dispatchEvent(new Event('game-pause'));
});
byId('help-close').addEventListener('click', () => help.close());
byId('help-done').addEventListener('click', () => help.close());
help.addEventListener('click', e => {
  if (e.target !== help) return;
  const b = help.getBoundingClientRect();
  if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) help.close();
});
results.addEventListener('cancel', e => e.preventDefault());
byId('again-button').addEventListener('click', () => {
  results.close();
  state = startDay(state.day + 1, Math.random, state.visits);
  renderStaffMeals();
  byId('open-sign').classList.remove('closed');
  byId('open-sign').lastElementChild.textContent = '営業中';
  openCounter();
  buttons.get('tuna').focus({ preventScroll: true });
});
helperButton.addEventListener('click', askRenga);
// On a touch screen the moment of contact counts. A native click also supports keyboards.
function tapTopping(event) {
  if (phase !== 'aiming') return;
  if (event.type === 'pointerdown' && (!event.isPrimary || event.button !== 0)) return;
  makeSushi();
}
makeButton.addEventListener('pointerdown', tapTopping);
makeButton.addEventListener('click', makeSushi);
scene.addEventListener('pointerdown', tapTopping);
scene.addEventListener('click', tapTopping);
document.addEventListener('visibilitychange', syncAim);
help.addEventListener('game-pause', syncAim);
help.addEventListener('close', syncAim);
setupMenu();
drawPaper();
drawRice(byId('rice'));
document.querySelectorAll('.finished-rice').forEach(drawRice);
document.querySelectorAll('canvas[data-icon]').forEach(drawIcon);
showSound();
openCounter();
for (const name of Object.keys(GUESTS)) { const image = new Image(); image.src = 'art/' + name + '.webp'; }
