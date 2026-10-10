// Demo-ma'lumotlar: bugungi sanaga nisbatan oxirgi ~4 oy. Tasodifiy emas — doimiy urug'li generator,
// shuning uchun har safar bir xil "hayotiy" tarix yaratiladi. Analitika esa shu ma'lumotlardan hisoblanadi.
import { addDays, addMonths, dayOfWeekIndex, isoFromTimestamp, monthKey, parseISODate, startOfMonth } from './dates';
import { createEmptyData, sanitizeData } from './dataModel';
import { roundMoney } from './format';
import { nextDate } from './recurring';
import { buildGameContext, pendingAchievements } from './gamification';
import { uid } from './storage';

const TITLES = {
  ru: {
    lunch: 'Обед в столовой', groceries: 'Продукты в супермаркете', cafe: 'Кафе с друзьями', coffee: 'Кофе с собой',
    metro: 'Метро и автобус', taxi: 'Такси', sneakers: 'Кроссовки', tshirt: 'Футболка', jacket: 'Куртка',
    game: 'Новая игра', ingame: 'Внутриигровая покупка', cinema: 'Кино', bowling: 'Боулинг', concert: 'Концерт',
    english: 'Курсы английского', books: 'Книги', music: 'Музыкальная подписка', video: 'Видеосервис',
    mobile: 'Мобильная связь', headphones: 'Наушники', backpack: 'Рюкзак', powerbank: 'Пауэрбанк',
    pharmacy: 'Аптека', gym: 'Абонемент в спортзал', haircut: 'Стрижка', pocket: 'Карманные деньги',
    salary: 'Зарплата', freelance: 'Подработка: дизайн логотипа', tutoring: 'Репетиторство по математике',
    gift: 'Подарок на день рождения', phone: 'Новый смартфон', laptop: 'Ноутбук для учёбы',
    trip: 'Поездка в Самарканд', bike: 'Велосипед', mom: 'Подарок маме', internet: 'Домашний интернет',
    wedding: 'Подарок другу на свадьбу', textbooks: 'Учебники на семестр',
  },
  uz: {
    lunch: 'Oshxonada tushlik', groceries: 'Supermarketdan oziq-ovqat', cafe: "Do'stlar bilan kafe", coffee: 'Kofe',
    metro: 'Metro va avtobus', taxi: 'Taksi', sneakers: 'Krossovka', tshirt: 'Futbolka', jacket: 'Kurtka',
    game: "Yangi o'yin", ingame: "O'yin ichidagi xarid", cinema: 'Kino', bowling: 'Bouling', concert: 'Konsert',
    english: 'Ingliz tili kurslari', books: 'Kitoblar', music: 'Musiqa obunasi', video: 'Video servis',
    mobile: 'Mobil aloqa', headphones: 'Quloqchin', backpack: 'Ryukzak', powerbank: 'Powerbank',
    pharmacy: 'Dorixona', gym: 'Sport zal abonementi', haircut: 'Soch oldirish', pocket: "Cho'ntak puli",
    salary: 'Ish haqi', freelance: "Qo'shimcha ish: logotip dizayni", tutoring: 'Matematikadan repetitorlik',
    gift: "Tug'ilgan kun sovg'asi", phone: 'Yangi smartfon', laptop: "O'qish uchun noutbuk",
    trip: 'Samarqandga sayohat', bike: 'Velosiped', mom: "Onamga sovg'a", internet: 'Uy interneti',
    wedding: "Do'stimning to'yiga sovg'a", textbooks: 'Semestr uchun darsliklar',
  },
  en: {
    lunch: 'Lunch at the canteen', groceries: 'Supermarket groceries', cafe: 'Cafe with friends', coffee: 'Coffee to go',
    metro: 'Metro & bus', taxi: 'Taxi', sneakers: 'Sneakers', tshirt: 'T-shirt', jacket: 'Jacket',
    game: 'New game', ingame: 'In-game purchase', cinema: 'Cinema', bowling: 'Bowling', concert: 'Concert',
    english: 'English courses', books: 'Books', music: 'Music subscription', video: 'Video streaming',
    mobile: 'Mobile plan', headphones: 'Headphones', backpack: 'Backpack', powerbank: 'Power bank',
    pharmacy: 'Pharmacy', gym: 'Gym membership', haircut: 'Haircut', pocket: 'Pocket money',
    salary: 'Salary', freelance: 'Side job: logo design', tutoring: 'Math tutoring',
    gift: 'Birthday gift', phone: 'New smartphone', laptop: 'Laptop for studies',
    trip: 'Trip to Samarkand', bike: 'Bicycle', mom: 'Gift for mom', internet: 'Home internet',
    wedding: "Friend's wedding gift", textbooks: 'Semester textbooks',
  },
};

const SCALE = { UZS: 1, USD: 1 / 12500, EUR: 1 / 14500, RUB: 1 / 155, KZT: 1 / 25 };

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createDemoData({ today, lang = 'ru', currency = 'UZS' }) {
  const L = TITLES[lang] || TITLES.ru;
  const rand = mulberry32(20261010);
  const k = SCALE[currency] || 1;
  const money = (v) => Math.max(currency === 'UZS' ? 1000 : 0.01, roundMoney(v * k, currency));
  const between = (min, max, step = 1000) => Math.round((min + rand() * (max - min)) / step) * step;
  const chance = (p) => rand() < p;

  const data = createEmptyData({ currency, startingBalance: money(1800000) });
  const start = startOfMonth(addMonths(today, -3, 1));
  const currentMonth = monthKey(today);
  const txs = [];
  const tsFor = (date, hour = 19) => {
    const d = parseISODate(date);
    d.setHours(hour, Math.floor(rand() * 59), 0, 0);
    return Math.min(d.getTime(), Date.now());
  };
  const add = (date, type, amount, titleKey, category, method, extra = {}) => {
    const ts = tsFor(date, 9 + Math.floor(rand() * 12));
    txs.push({
      id: uid('t_'), type, amount: money(amount), title: L[titleKey], category, date, method,
      note: '', createdAt: ts, updatedAt: ts, ...extra,
    });
  };

  // Takroriy qoidalar
  const firstMonday = (() => {
    let d = start;
    while (dayOfWeekIndex(d) !== 0) d = addDays(d, 1);
    return d;
  })();
  const monthlyStart = (day) => `${start.slice(0, 8)}${String(day).padStart(2, '0')}`;
  const rules = [
    { key: 'pocket', type: 'income', amount: 150000, category: 'pocket', method: 'cash', frequency: 'weekly', startDate: firstMonday },
    { key: 'salary', type: 'income', amount: 4200000, category: 'salary', method: 'transfer', frequency: 'monthly', startDate: monthlyStart(10) },
    { key: 'english', type: 'expense', amount: 450000, category: 'study', method: 'card', frequency: 'monthly', startDate: monthlyStart(3) },
    { key: 'music', type: 'expense', amount: 25000, category: 'subscriptions', method: 'card', frequency: 'monthly', startDate: monthlyStart(12) },
    { key: 'video', type: 'expense', amount: 49000, category: 'subscriptions', method: 'card', frequency: 'monthly', startDate: monthlyStart(18) },
    { key: 'mobile', type: 'expense', amount: 65000, category: 'subscriptions', method: 'ewallet', frequency: 'monthly', startDate: monthlyStart(1) },
    { key: 'gym', type: 'expense', amount: 280000, category: 'health', method: 'card', frequency: 'monthly', startDate: monthlyStart(5) },
  ].map((r) => {
    const rule = {
      id: uid('r_'), type: r.type, amount: money(r.amount), title: L[r.key], category: r.category, method: r.method,
      note: '', frequency: r.frequency, startDate: r.startDate, dayOfMonth: Number(r.startDate.slice(8)),
      active: true, createdAt: tsFor(start, 10),
    };
    let cursor = r.startDate;
    while (cursor <= today) {
      const ts = tsFor(cursor, 8);
      txs.push({
        id: uid('t_'), type: rule.type, amount: rule.amount, title: rule.title, category: rule.category, date: cursor,
        method: rule.method, note: '', recurringId: rule.id, createdAt: ts, updatedAt: ts,
      });
      cursor = nextDate(rule, cursor);
    }
    return { ...rule, nextDate: cursor };
  });

  // Kundalik hayot
  let day = start;
  let sinceGame = 6;
  let sinceShopping = 10;
  let sinceClothes = 4;
  let sinceSide = 5;
  while (day <= today) {
    const dow = dayOfWeekIndex(day);
    const weekday = dow < 5;
    const isCurrent = monthKey(day) === currentMonth;
    const isToday = day === today;
    if (!isToday) {
      if (weekday && chance(0.72)) add(day, 'expense', between(22000, 38000), 'lunch', 'food', chance(0.5) ? 'card' : 'cash');
      if (weekday && chance(0.6)) add(day, 'expense', 6000, 'metro', 'transport', 'card');
      if (chance(0.25)) add(day, 'expense', between(18000, 42000), 'taxi', 'transport', 'ewallet');
      if (dow === 5) add(day, 'expense', between(120000, 260000), 'groceries', 'food', 'card');
      if (chance(0.3)) add(day, 'expense', between(14000, 24000), 'coffee', 'food', 'ewallet');
      if ((dow === 4 || dow === 6) && chance(isCurrent ? 0.75 : 0.4)) add(day, 'expense', between(70000, 160000), 'cafe', 'food', 'card');
      if (dow === 5 && chance(isCurrent ? 0.7 : 0.35)) {
        const r = rand();
        if (r < 0.6) add(day, 'expense', between(55000, 85000), 'cinema', 'entertainment', 'card');
        else if (r < 0.9) add(day, 'expense', 120000, 'bowling', 'entertainment', 'cash');
        else add(day, 'expense', 220000, 'concert', 'entertainment', 'card');
      }
      sinceGame += 1;
      if (sinceGame > 10 && chance(0.25)) {
        add(day, 'expense', between(45000, 180000), chance(0.5) ? 'game' : 'ingame', 'games', 'ewallet');
        sinceGame = 0;
      }
      sinceClothes += 1;
      if (sinceClothes > 12 && chance(0.15)) {
        const r = rand();
        add(day, 'expense', between(180000, 520000), r < 0.4 ? 'sneakers' : r < 0.8 ? 'tshirt' : 'jacket', 'clothes', 'card');
        sinceClothes = 0;
      }
      sinceShopping += 1;
      if (sinceShopping > 24 && chance(0.2)) {
        const r = rand();
        add(day, 'expense', between(120000, 650000), r < 0.4 ? 'headphones' : r < 0.7 ? 'backpack' : 'powerbank', 'shopping', 'card');
        sinceShopping = 0;
      }
      if (chance(0.08)) add(day, 'expense', between(25000, 90000), 'pharmacy', 'health', 'cash');
      if (day.slice(8) === '20') add(day, 'expense', 50000, 'haircut', 'other', 'cash');
      if (day.slice(8) === '14' && chance(0.6)) add(day, 'expense', between(60000, 140000), 'books', 'study', 'card');
      sinceSide += 1;
      if (sinceSide > 12 && chance(0.18)) {
        add(day, 'income', between(350000, 900000, 50000), chance(0.5) ? 'freelance' : 'tutoring', 'sidejob', 'transfer');
        sinceSide = 0;
      }
    }
    day = addDays(day, 1);
  }
  const giftDay = addDays(start, 45);
  if (giftDay < today) add(giftDay, 'income', 1000000, 'gift', 'gifts', 'cash');

  // So'nggi kunlar bo'sh qolmasin (ketma-ket kunlar seriyasi uchun)
  for (let i = 1; i <= 4; i += 1) {
    const d = addDays(today, -i);
    if (!txs.some((t) => t.date === d && !t.recurringId)) add(d, 'expense', between(14000, 24000), 'coffee', 'food', 'ewallet');
  }

  txs.sort((a, b) => (a.date < b.date ? 1 : -1));
  data.transactions = txs;
  data.recurring = rules;

  // Maqsadlar
  const goal = (key, target, initial, deposits, opts) => {
    const createdDate = addDays(start, opts.offset || 0);
    const history = [{ id: uid('h_'), kind: 'initial', amount: money(initial), date: createdDate, note: '' }];
    let saved = money(initial);
    for (const [daysAgo, amount] of deposits) {
      const date = addDays(today, -daysAgo);
      if (date <= createdDate) continue;
      history.push({ id: uid('h_'), kind: 'deposit', amount: money(amount), date, note: '' });
      saved += money(amount);
    }
    return {
      id: uid('g_'), name: L[key], target: money(target), saved: roundMoney(Math.min(saved, money(target)), currency),
      deadline: opts.deadline ? addDays(today, opts.deadline) : null, monthlyPlan: opts.plan ? money(opts.plan) : 0,
      icon: opts.icon, color: opts.color, image: null, history, createdAt: tsFor(createdDate, 12),
    };
  };
  data.goals = [
    goal('phone', 6500000, 1500000, [[95, 400000], [65, 450000], [36, 400000], [8, 500000]], { icon: 'Smartphone', color: 'blue', deadline: 150 }),
    goal('laptop', 12000000, 2000000, [[88, 600000], [58, 600000], [27, 700000]], { icon: 'Laptop', color: 'violet', deadline: 300, plan: 650000 }),
    goal('trip', 2400000, 800000, [[80, 300000], [52, 300000], [30, 250000], [13, 300000]], { icon: 'Plane', color: 'teal', deadline: 60 }),
    goal('bike', 3200000, 1200000, [[100, 700000], [70, 700000], [45, 600000]], { icon: 'Bike', color: 'green' }),
    goal('mom', 800000, 250000, [], { icon: 'Gift', color: 'pink', deadline: 32, plan: 300000, offset: 80 }),
  ];

  // Boshlang'ich balans shunday tanlanadiki, maqsadlarga ajratilgandan keyin ~3 mln bo'sh mablag' qolsin
  const net = txs.filter((t) => t.date <= today).reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);
  const goalsSaved = data.goals.reduce((sum, g) => sum + g.saved, 0);
  data.settings.startingBalance = Math.max(0, roundMoney(goalsSaved + money(3000000) - net, currency));

  data.budgets = {
    period: 'month',
    total: money(4800000),
    categories: {
      food: money(1600000), transport: money(350000), entertainment: money(250000), games: money(200000),
      clothes: money(600000), subscriptions: money(150000), shopping: money(500000),
    },
    updatedAt: tsFor(addDays(today, -20), 11),
  };

  const planTs = tsFor(addDays(today, -15), 18);
  data.plans = [
    { id: uid('pl_'), title: L.internet, amount: money(120000), date: addDays(today, 5), category: 'subscriptions', createdAt: planTs },
    { id: uid('pl_'), title: L.wedding, amount: money(500000), date: addDays(today, 12), category: 'other', createdAt: planTs },
    { id: uid('pl_'), title: L.textbooks, amount: money(280000), date: addDays(today, 20), category: 'study', createdAt: planTs },
  ];

  // O'yin holati: o'tgan kunlardagi vazifalar va ochilgan yutuqlar
  const logDays = [...new Set(txs.filter((t) => !t.recurringId).map((t) => isoFromTimestamp(t.createdAt)))].sort();
  data.game.logDays = logDays;
  for (let i = 1; i <= 12; i += 1) {
    const d = addDays(today, -i);
    if (logDays.includes(d)) data.game.claims[`d:${d}:log`] = { xp: 20, ts: tsFor(d, 21) };
  }
  data.game.stats.aiQuestions = 2;

  const clean = sanitizeData(data);
  const ctx = buildGameContext(clean, today);
  for (const id of pendingAchievements(clean, ctx)) clean.game.achievements[id] = tsFor(addDays(today, -3), 20);

  clean.activity = [
    { id: uid('a_'), ts: Date.now(), type: 'demo_loaded', meta: {} },
    ...txs
      .filter((t) => !t.recurringId)
      .slice(0, 12)
      .map((t) => ({ id: uid('a_'), ts: t.createdAt, type: 'tx_add', meta: { title: t.title, amount: t.amount, txType: t.type } })),
  ].sort((a, b) => b.ts - a.ts);

  return clean;
}
