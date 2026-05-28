# FeedFlow — Інструкція деплою (покроково)

## Що потрібно зробити один раз

### Крок 1 — Встановити Git (якщо ще немає)
1. Відкрийте https://git-scm.com/download/win
2. Завантажте та встановіть (натискайте "Next" скрізь)
3. Відкрийте PowerShell і напишіть: `git --version` — повинна з'явитись версія

---

### Крок 2 — Завантажити код на GitHub
1. Зареєструйтесь на https://github.com (якщо ще немає)
2. Натисніть **"New repository"** → назвіть `feedflow` → **Create repository**
3. Відкрийте PowerShell у папці `feedflow` (де лежить папка `backend` і `frontend`)
4. Виконайте по черзі:
```
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/ВАШ_ЛОГІН/feedflow.git
git push -u origin main
```

---

### Крок 3 — Cloudflare R2 (сховище для XML-файлів, безкоштовно до 10 ГБ)
1. Зареєструйтесь на https://cloudflare.com
2. Перейдіть у **R2 Object Storage** → **Create bucket**
3. Назвіть bucket: `feedflow-feeds`
4. Натисніть **Manage R2 API Tokens** → **Create API Token**
5. Дозволи: Object Read & Write
6. **Збережіть** ці значення (вони знадобляться на кроці 4):
   - Account ID (вгорі сторінки R2)
   - Access Key ID
   - Secret Access Key

---

### Крок 4 — Railway (бекенд + база даних, ~$10-15/місяць)
1. Зареєструйтесь на https://railway.app через GitHub
2. Натисніть **New Project** → **Deploy from GitHub repo** → виберіть `feedflow`
3. Railway запитає папку — виберіть `backend`
4. Після деплою натисніть **Add Service** → **Database** → **PostgreSQL**
5. Потім **Add Service** → **Redis**
6. Перейдіть у сервіс **backend** → вкладка **Variables** → додайте:

| Змінна | Значення |
|--------|---------|
| `DATABASE_URL` | (скопіюйте з сервісу PostgreSQL → Variables → DATABASE_URL) |
| `REDIS_URL` | (скопіюйте з сервісу Redis → Variables → REDIS_URL) |
| `SECRET_KEY` | (придумайте довгий рядок, напр.: `myfeedsecret2024xyz`) |
| `ALGORITHM` | `HS256` |
| `R2_ENDPOINT_URL` | `https://ACCOUNT_ID.r2.cloudflarestorage.com` |
| `R2_ACCESS_KEY_ID` | (з кроку 3) |
| `R2_SECRET_ACCESS_KEY` | (з кроку 3) |
| `R2_BUCKET_NAME` | `feedflow-feeds` |
| `R2_PUBLIC_URL` | (публічний URL вашого bucket — у Cloudflare R2 → Settings → Public Access) |
| `FRONTEND_URL` | (поки залиште порожнім, заповните після кроку 5) |

7. Натисніть **Deploy** — зачекайте 2-3 хвилини
8. Знайдіть URL бекенду — він виглядає як `https://feedflow-backend-xxxx.railway.app`
9. **Збережіть** цей URL — він знадобиться на наступному кроці

---

### Крок 5 — Vercel (фронтенд, безкоштовно)
1. Зареєструйтесь на https://vercel.com через GitHub
2. Натисніть **Add New Project** → виберіть `feedflow`
3. Vercel запитає папку — виберіть `frontend`
4. У розділі **Environment Variables** додайте:
   - `VITE_API_URL` = URL бекенду з кроку 4 (напр.: `https://feedflow-backend-xxxx.railway.app`)
5. Натисніть **Deploy** — зачекайте 1-2 хвилини
6. Vercel дасть вам URL типу `https://feedflow.vercel.app`
7. **Скопіюйте** цей URL і поверніться у Railway → backend → Variables
8. Заповніть змінну `FRONTEND_URL` = ваш Vercel URL

---

### Крок 6 — Перевірка
1. Відкрийте ваш Vercel URL у браузері
2. Повинна з'явитись сторінка входу FeedFlow
3. Натисніть **Зареєструватись** і створіть акаунт
4. Додайте перший фід постачальника через wizard

---

## Оновлення коду в майбутньому

Якщо потрібно оновити код:
1. Відредагуйте файли
2. Виконайте у PowerShell:
```
git add .
git commit -m "Update"
git push
```
Railway і Vercel автоматично задеплоять зміни протягом 2-3 хвилин.

---

## Якщо щось пішло не так

- **Бекенд не запускається**: у Railway → Deployments → подивіться логи
- **Фронтенд не відкривається**: у Vercel → Deployments → подивіться логи
- **Фід не генерується**: на сторінці фіду натисніть "Оновити зараз" і зачекайте — перший запуск займає 3-6 годин

---

## Допомога

Питання? Напишіть у Telegram або на email — допоможемо налаштувати.
