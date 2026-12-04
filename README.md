# DueIt

- **Frontend/**: React + Vite (Sign in / Sign up pages from the Figma "Login" page)
- **Backend/**: Node.js + Express API, using **Supabase Auth** for accounts and a `profiles` table for usernames

## 1. Set up Supabase (once)

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste [`Backend/supabase/schema.sql`](Backend/supabase/schema.sql), and run it.
3. Go to **Project Settings → API Keys** and copy the Project URL, the publishable key and a secret key into `Backend/.env` (see `Backend/.env.example`).
4. Go to **Authentication → URL Configuration**, set **Site URL** to `http://localhost:5173`, and add `http://localhost:5173/sign-in` to **Redirect URLs**.
5. Optional: under **Authentication → Sign In / Providers → Email**, turn off **Confirm email** if you want new accounts to be signed in right away during development.

## 2. Run locally

```bash
# terminal 1
cd Backend && npm install && npm run dev     # http://localhost:4000

# terminal 2
cd Frontend && npm install && npm run dev    # http://localhost:5173
```

Check http://localhost:4000/api/health. It should say `"supabase":"connected"`.

## API

| Method | Path                 | Body / header                                |
| ------ | -------------------- | -------------------------------------------- |
| POST   | `/api/auth/register` | `{ username, email, password }`              |
| POST   | `/api/auth/login`    | `{ identifier, password }` (username/email)  |
| POST   | `/api/auth/refresh`  | `{ refreshToken }`                           |
| GET    | `/api/auth/me`       | `Authorization: Bearer <accessToken>`        |
| POST   | `/api/auth/logout`   | `Authorization: Bearer <accessToken>`        |
