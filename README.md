# Portfolio: React + FastAPI + MongoDB

```
frontend/   the website (React + Vite, plain CSS)
backend/    the API (FastAPI + MongoDB)
```

Visitors see your education, skills, projects and resume. When you unlock **owner mode** you can
change all four from the website itself. The changes are saved in MongoDB, so every visitor sees
them straight away and you never redeploy for content changes.

Text that stays in `frontend/src/data.js` (name, pitch, about text, links, and the *default*
education, skills and projects) still needs a redeploy when you edit it.

---

## 1. Run it on your computer

You need Python 3.11+, Node 18+ and a MongoDB (either MongoDB installed locally, or a free
MongoDB Atlas cluster: copy its connection string into `MONGODB_URI`).

**Backend** (terminal 1)

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows      (Mac/Linux: source .venv/bin/activate)
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

`backend/.env` is already filled in for local use (your passcode is set). Check it works at
http://localhost:8000/api/health.

**Frontend** (terminal 2)

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173/?admin and enter your passcode. The edit buttons appear.
The "Owner mode is on" bar (bottom left) has a Lock button.

## 2. What owner mode can do

| Where | What |
|---|---|
| Projects | Add project, Edit and Remove on every card |
| About | Edit education, Edit skills (each has "Reset to original") |
| Resume | Update resume (PDF up to 5 MB), Reset to original |

"Reset to original" removes your saved version, so the site shows the text from `data.js` (or the
`public/resume.pdf` file) again.

## 3. Put it online

1. **Database**: create a MongoDB Atlas cluster, add a database user, allow your host's network
   access, and copy the connection string.
2. **Backend**: deploy the `backend/` folder to any host that runs Python (for example Render,
   Railway or Fly.io; check their current free-plan limits). Set these environment variables
   (use the table in `backend/.env.example`):
   - `MONGODB_URI`, `DB_NAME`
   - `ADMIN_PASSCODE_HASH` (see "Change the passcode" below)
   - `JWT_SECRET`: a NEW long random value, not the one in your local `.env`
   - `CORS_ORIGINS`: the exact address of your website, e.g. `https://yourname.netlify.app`
     (no trailing slash; several allowed, comma separated)
   - `ENV=production`

   Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT --forwarded-allow-ips='*'`
   (the last part lets the login limiter see each visitor's real address behind the host's proxy).
3. **Frontend**: set `VITE_API_URL` to your backend address (e.g. `https://your-api.onrender.com`)
   when you build, then deploy the `dist/` folder (`npm run build`) to any static host.
   Open `https://your-site/?admin` to unlock owner mode.

Free hosts often put a server to sleep when nobody visits. The first visit after a break can take
a while; the site shows its built-in content meanwhile and swaps in your saved content when the
server answers.

## 4. Change the passcode

```bash
cd backend
python scripts/hash_passcode.py        # asks for the new passcode (hidden)
```

Put the printed value in `ADMIN_PASSCODE_HASH` (in `.env` locally, or in your host's settings) and
restart the backend. Everyone signed in with the old passcode stays signed in until their login
expires (12 hours); to sign everybody out at once, also change `JWT_SECRET`.

## 5. How it is protected

- The passcode is checked on the **server** (stored only as a salted PBKDF2 hash in an environment
  variable). Nothing secret is in the website code.
- A correct passcode gives a signed login token that expires (default 12 hours). Only requests with
  a valid token can change anything.
- Login attempts are limited (5 wrong tries per address, 30 overall, per 15 minutes).
- Everything sent to the API is validated (lengths, links must be http/https, PDF checked and
  limited in size). The API only accepts calls from the website address in `CORS_ORIGINS`.
- Always use https when online. The login token is kept in the browser of the person who signed in.

## 6. API (for reference)

| Method and path | Who | What |
|---|---|---|
| `GET /api/content` | everyone | saved education, skills, projects and resume info |
| `GET /api/resume` (`?download=1`) | everyone | the resume PDF |
| `POST /api/auth/login` | everyone | passcode in, login token out |
| `PUT /api/content/education`, `/skills`, `/projects` | owner | save a section |
| `DELETE /api/content/{section}` | owner | back to the built-in default |
| `POST /api/resume`, `DELETE /api/resume` | owner | upload or remove the resume |

While developing (`ENV=dev`) the interactive API page is at http://localhost:8000/docs.

## 7. Tests

```bash
cd backend
pip install -r requirements-dev.txt
pytest
```
