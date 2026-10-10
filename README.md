# MoneyFlow

Shaxsiy moliyani boshqarish uchun veb-ilova: daromad va xarajatlar hisobi, byudjetlar, jamg'arma maqsadlari, analitika, lokal yordamchi MoneyFlow AI, xarid kalkulyatori, jamg'arma simulyatori va odatlar uchun o'yin tizimi.

Interfeys standart holatda **rus tilida**, sozlamalarda **o'zbek** va **ingliz** tillariga almashtiriladi. Asosiy valyuta — **o'zbek so'mi (UZS)**.

## Ishga tushirish

Node.js 20.9+ kerak (sinov Node 24 da o'tkazilgan).

```bash
npm install
npm run dev        # http://localhost:3000
```

Production build:

```bash
npm run build
npm start
```

Birinchi ochilishda `/login` sahifasida **«Открыть демо-профиль»** tugmasi — tayyor demo-ma'lumotlar bilan (≈4 oylik operatsiyalar, maqsadlar, byudjet, rejalar). Yoki `/register` orqali bo'sh profil yarating.

## Texnologiyalar

- Next.js 16 (App Router), React 19, JavaScript
- Recharts 3 — grafiklar
- Lucide React — ikonlar
- Oddiy CSS (`app/globals.css`) — CSS o'zgaruvchilari bilan qorong'i/yorug' mavzu
- localStorage — ma'lumotlarni saqlash (birinchi bosqich)

## Sahifalar

| Yo'l | Sahifa |
|---|---|
| `/dashboard` | Bosh panel: balans, oylik daromad/xarajat, sof jamg'arma, grafiklar, so'nggi operatsiyalar, maqsadlar |
| `/transactions` | Operatsiyalar: qidiruv, filtrlar, saralash, tahrirlash, o'chirish (+qaytarish), takroriy operatsiyalar, CSV import/eksport |
| `/savings` | Jamg'arma maqsadlari: progress, to'ldirish/yechish, prognoz sana, rasm yoki ikon |
| `/analytics` | Analitika: hafta / oy / 3 oy / yil, donut, ustunli grafik, balans (kun/oy), oylarni taqqoslash |
| `/budgets` | Byudjetlar: hafta yoki oy, kategoriya limitlari, 70/90/100% ogohlantirish, reja va fakt, rejalashtirilgan xarajatlar |
| `/assistant` | MoneyFlow AI — qoidalarga asoslangan lokal yordamchi |
| `/calculator` | «Можно ли купить?» — xarid kalkulyatori |
| `/simulator` | Jamg'arma simulyatori (foizlarsiz, shaffof formula) |
| `/achievements` | XP, darajalar, kunlik/haftalik vazifalar, seriyalar, yutuqlar |
| `/calendar` | Operatsiyalar kalendari, rejalashtirilgan va takroriy to'lovlar |
| `/activity` | Faollik tarixi |
| `/settings` | Profil, mavzu, til, valyuta, bildirishnomalar, ma'lumotlar |
| `/login`, `/register` | Kirish va ro'yxatdan o'tish (lokal demo-rejim) |
| boshqa har qanday yo'l | 404 sahifasi |

## Fayllar tuzilmasi

```
app/                      Sahifalar (App Router)
  layout.js               Root layout: shrift, mavzu skripti, provayderlar
  page.js                 / → /dashboard yo'naltirish
  not-found.js, error.js, global-error.js
  globals.css             Butun dizayn tizimi
  <sahifa>/page.js        Har bir sahifa
components/
  AppShell.js             Kirishni tekshirish, navigatsiya, sahifa animatsiyasi
  Navigation.js, Topbar.js  Yon panel, mobil menyu, pastki tablar, bildirishnomalar
  Providers.js            Prefs → Toast → Store → UI provayderlari
  TransactionModal.js, TransactionList.js, GoalModals.js, BudgetModals.js, CsvImportModal.js
  charts/                 Recharts asosidagi grafiklar
  ui/                     Modal, tasdiqlash dialogi, summa maydoni, kichik UI elementlari
lib/
  store.js                Markaziy holat (useReducer) + saqlash + kuzatuvchilar
  dataModel.js            Yagona ma'lumotlar formati va tozalash (sanitize)
  auth.js                 Lokal demo-avtorizatsiya adapteri
  storage.js              localStorage qobig'i
  analytics.js, budgets.js, goals.js, recurring.js, gamification.js
  assistant.js            MoneyFlow AI qoidalari
  csv.js                  CSV eksport / import va tekshiruv
  validation.js, format.js, dates.js, categories.js, demoData.js
  i18n/                   ru / uz / en lug'atlari
```

## Arxitektura

- **Yagona manba.** Barcha ma'lumotlar `lib/store.js` dagi bitta reducer'da. Dashboard, Analytics, Transactions, Budgets va boshqalar faqat shu holatdan o'qiydi va natijalarni `lib/*.js` dagi sof funksiyalar bilan hisoblaydi — sahifalar orasida nomuvofiqlik bo'lmaydi.
- **Operatsiya formati:** `{ id, type: 'income'|'expense', amount, title, category, date: 'YYYY-MM-DD', method, note, recurringId?, createdAt, updatedAt }`.
- **Saqlash.** Har bir o'zgarish `moneyflow:data:<profileId>` kalitiga yoziladi. Yuklashda `sanitizeData` noto'g'ri qiymatlarni (manfiy summa, buzilgan sana va h.k.) olib tashlaydi, shuning uchun grafiklar va hisoblar buzilmaydi. Buzilgan JSON zaxira nusxaga ko'chiriladi.
- **Tekshiruv.** Summalar, sanalar, nomlar va kategoriyalar `lib/validation.js` da tekshiriladi; xatolar maydon ostida ko'rsatiladi.
- **Analitika faqat haqiqiy ma'lumotlardan** hisoblanadi. Demo-ma'lumotlar doimiy urug'li generator bilan bir marta yaratiladi va oddiy operatsiyalar sifatida saqlanadi.

## Demo-rejim cheklovlari (muhim)

- Bu **haqiqiy xavfsiz avtorizatsiya emas.** Parollar so'ralmaydi va saqlanmaydi; email bo'yicha kirish — faqat shu brauzerdagi lokal profilni tanlash.
- Ma'lumotlar faqat **shu brauzerda** (localStorage, odatda ~5 MB). Brauzer tozalansa — ma'lumotlar o'chadi. Muntazam CSV eksport qiling.
- Qurilmaga kirish huquqi bor har kim ma'lumotlarni ko'ra oladi.
- Valyuta almashtirilganda summalar **konvertatsiya qilinmaydi** (kurs API ulanmagan) — faqat ko'rinish o'zgaradi.
- Bank hisoblari ulanmaydi, PIN-kod va bank parollari hech qachon so'ralmaydi.

## Haqiqiy backend va avtorizatsiyani ulash

1. **Avtorizatsiya.** `lib/auth.js` dagi funksiyalarni (`createProfile`, `findProfileByEmail`, `startSession`, `getSessionProfileId`, `endSession`, `loadProfileData`, `saveProfileData`) Auth.js (NextAuth), Supabase Auth yoki Clerk chaqiruvlari bilan almashtiring. Parollarni faqat serverda, xeshlangan holda saqlang (yoki OAuth/magic link).
2. **Ma'lumotlar bazasi.** PostgreSQL + Prisma/Drizzle yoki Supabase. Jadvallar `lib/dataModel.js` dagi formatga mos: `transactions`, `goals` (+`goal_history`), `budgets`, `plans`, `recurring_rules`, `activity`, `game_state`. Har bir jadvalda `user_id`.
3. **API.** `app/api/.../route.js` route handler'lari orqali CRUD qiling. `store.js` dagi `actions` ichida `dispatch` dan oldin API'ga so'rov yuboring (optimistic update) yoki `saveProfileData` ni serverga yozadigan qilib o'zgartiring.
4. **Takroriy operatsiyalar** serverda cron (masalan, Vercel Cron) orqali yaratilishi kerak — hozir ular ilova ochilganda klientda yaratiladi.

## Haqiqiy AI'ni ulash (ixtiyoriy)

Hozirgi MoneyFlow AI — neyrotarmoqsiz, `lib/assistant.js` dagi qoidalar va foydalanuvchi ma'lumotlari asosida ishlaydi; interfeysda buni ochiq aytadi. Haqiqiy model ulash uchun:

1. `app/api/assistant/route.js` yarating; API kalitini faqat server o'zgaruvchisida saqlang (`.env.local`, masalan `ANTHROPIC_API_KEY`) — hech qachon klientga bermang.
2. Modelga xom operatsiyalar emas, `createAssistant` hisoblagan **agregatlar** (oylik summalar, kategoriyalar, maqsadlar) yuboring — maxfiylik uchun.
3. `app/assistant/page.js` da `assistant.answer(q)` o'rniga shu endpoint'ni chaqiring va lokal javobni zaxira variant sifatida qoldiring. Disklaymer matnini (`ai.disclaimer`) mos ravishda yangilang.

## Tekshirilgan stsenariylar

- `npm run build` — xatosiz, barcha 18 marshrut.
- Demo-profil, ro'yxatdan o'tish, chiqish; bo'sh profilda barcha sahifalar (bo'sh holatlar bilan).
- Operatsiya qo'shish (validatsiya bilan), o'chirish + «Вернуть», sahifani yangilagandan keyin saqlanish.
- Balans, Dashboard, Analytics va Budgets qiymatlari operatsiyadan keyin avtomatik yangilanishi.
- CSV import: rus sarlavhalari, `;` ajratuvchi, `DD.MM.YYYY` sana, xatoli qatorlar ro'yxati.
- Maqsad yaratish va to'ldirish; byudjet o'rnatish va 70/90/100% ogohlantirishlar.
- Mobil (375 px) — gorizontal toshib chiqishsiz; yorug' mavzu; o'zbek tili.
