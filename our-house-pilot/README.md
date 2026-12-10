# Our House: pilot

A shared app for tracking everything we need to do on the house: projects, tasks, shopping, paint, measurements, mood boards, a calendar and a timeline. It runs as a web page you install on both phones. Data syncs between the two of us through Supabase, and everything still works offline.

There are no AI features. Everything automatic (quick-add shortcuts, paint litres, skirting cut lists, colour palettes) is plain rules and arithmetic.

## What's in here

| Path | What it is |
|---|---|
| `index.html` | The whole app: one file with the styles and code inline |
| `manifest.webmanifest`, `sw.js`, `icons/` | What makes it installable and work offline |
| `supabase/schema.sql` | The database. Run once in Supabase |
| `supabase/functions/capture/index.ts` | Optional: receives links from the iPhone Shortcut |
| `.github/workflows/keepalive.yml` | Stops the free Supabase project pausing |
| `src/`, `build.py` | Source files. Only needed if you change the code (`python3 build.py` rebuilds `index.html`) |

## Try it first (2 minutes, no setup)

Open `index.html` from any web server (or the GitHub Pages link once it's up) and choose **Try it on this device only**. Everything is stored in that browser. You can export it later from Settings and import it into the shared version.

## Set up the shared version (about 30 minutes, once)

### 1. Supabase

1. Create a free project at supabase.com. Pick the **Sydney** region.
2. **SQL Editor** → New query → paste all of `supabase/schema.sql` → **Run**. It should finish with "Success. No rows returned".
3. **Authentication → Users → Add user → Create new user** for each of us. Enter email and password and tick **Auto Confirm User**. No emails get sent, so the built-in email limits don't matter.
4. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up". Now only our two accounts can ever sign in.
5. **Project Settings → API**: copy the **Project URL** and the **publishable (anon) key**. Never use the secret / service_role key in the app.

### 2. Put the keys in the app (recommended)

Open `index.html`, find `const CONFIG` near the top of the script, and paste the two values:

```js
const CONFIG = {
  supabaseUrl: 'https://abcdefgh.supabase.co',
  supabaseKey: 'sb_publishable_...',
  appName: 'Our House',
};
```

These are safe to publish: every table is protected by row-level security, so the key alone can't read anything without one of our logins. If you leave them blank, the app asks for them on first launch on each device instead.

If you later edit files in `src/`, put the values in `src/core.js` too and run `python3 build.py`.

### 3. Host it on GitHub Pages

1. Create a new GitHub repository (it can be private if your plan allows Pages on private repos, otherwise public is fine).
2. Upload everything in this folder, keeping the folder structure.
3. Repository **Settings → Pages**: Source **Deploy from a branch**, branch `main`, folder `/ (root)`. After a minute you'll get a link like `https://yourname.github.io/our-house/`.

### 4. Install on both phones

**Android (Chrome):** open the link → menu (⋮) → **Add to Home screen** / **Install app**. Open it from the icon and sign in.

**iPhone (Safari):** open the link → **Share** → **Add to Home Screen** → Add. Then **open it from the new icon and sign in there**. The installed app has its own storage, separate from Safari, so signing in inside Safari doesn't carry over.

### 5. Create the house and invite your partner

1. Whoever signs in first gets **Set up your house**: enter the house name and your name.
2. In the app go to **House → Settings → House → People**, enter your partner's email and name, and tap **Invite**.
3. Your partner signs in on their phone and joins automatically.

Also in Settings: set the **year built**, which turns on asbestos cautions for houses built before 1990.

### 6. Keep the free project awake (recommended)

Free Supabase projects pause after a week without use. In the GitHub repo: **Settings → Secrets and variables → Actions → New repository secret**, add `SUPABASE_URL` and `SUPABASE_ANON_KEY` (the publishable key). The included workflow pings the database every Tuesday and Friday morning. To test it: **Actions → supabase-keepalive → Run workflow**.

If the project does pause, nothing is lost: restore it from the Supabase dashboard.

## Optional: "Add to House" from the iPhone share sheet

This lets either of us share a link from Safari, Pinterest or Instagram straight into the app's Inbox. Android can already share into the installed app directly, so this is only for the iPhone.

**Deploy the function (once):**

1. Supabase dashboard → **Edge Functions → Deploy a new function → Via Editor**.
2. Name it `capture`, replace the sample code with `supabase/functions/capture/index.ts`, and deploy.
3. In the function's settings, turn **off** JWT verification (labelled "Verify JWT" or "Enforce JWT verification"), because the Shortcut uses a capture code instead. Save.

(With the Supabase CLI instead: `supabase functions deploy capture --no-verify-jwt`.)

**Get a capture code:** in the app, **Settings → iPhone "Add to House" Shortcut → Create a capture code**. Copy it; it's only shown once. You can revoke it there any time.

**Build the Shortcut on the iPhone:**

1. Open **Shortcuts** → **+** → rename it **Add to House**.
2. Tap the **ⓘ** (details) → turn on **Show in Share Sheet**. Set the accepted types to **URLs**, **Safari web pages** and **Text**.
3. Add the action **Get Contents of URL**:
   - URL: `https://YOUR-PROJECT.supabase.co/functions/v1/capture` (Settings in the app shows the exact address)
   - Method: **POST**
   - Request Body: **JSON**, with three Text fields:
     - `token`: your capture code
     - `url`: the **Shortcut Input** variable
     - `title`: leave empty, or use **Ask Each Time** if you want to add a note
4. Add the action **Show Notification**: `Added to House inbox`.
5. Done. In Pinterest or Safari: **Share → Add to House**. The link appears in the app's **Inbox**, where you can drop it on a mood board, make it a shopping item, or move it to a project.

## Using it

- **Capture** (the + button) is the fastest way in. Type things like `buy 3 hooks hallway bunnings`: a leading *buy / get / order* makes it a shopping task, *call / book / quote* makes it a trade job, and a room or store name you've set up fills those fields. Paste a product link and it becomes a shopping item with that link.
- **Today** shows what's due, the week ahead, the weekend planner, quick wins, anything waiting, and the To measure list.
- **Projects** has Board, List, Timeline and Calendar views. New projects can start from templates: Paint a room, Replace skirting, Get a trade in, Buy an item.
- **Mood boards**: add photos (several at once), links, colours and notes. On a laptop you can also drag and drop or paste images. Pin the chosen ones; each of you can react Love / Like / No.
- **Shop** lists everything marked *Decided, to buy*, grouped by store. Tick items into the trolley, then **Got it**.
- **Paint** records every colour (brand, code, sheen, tint formula, label photo, leftovers). A paint job works out the litres for a room and the cheapest tin combination, and can add the tins to the shopping list.
- **Measurements** with no value go on the To measure list. The skirting cut list turns wall lengths into stock lengths and a cut plan.
- **Settings → Backup**: export everything as a file (with or without photos). Do this every month or so; it's your backup on the free plan.

## Good to know

- **Offline:** changes save on the phone first and sync when you're back online. The sync indicator shows how many are waiting.
- **Editing at the same time:** if both of you change the same field of the same thing while one is offline, the last change to reach the server wins. Different fields merge fine.
- **Photos** are shrunk on the phone before upload (about 300 KB each), so the 1 GB free storage holds roughly 3,000.
- **Updates:** after you upload a new `index.html`, the app picks it up the next time it's opened with signal (sometimes it takes a second launch).
- **Not in the pilot yet** (the database is ready for them): quotes comparison, decisions log, documents and warranties, contacts, home care reminders, before/after photos, link previews that fill themselves in, and the calendar feed for phone calendars.
