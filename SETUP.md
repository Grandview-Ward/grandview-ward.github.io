# Grandview Ward Bishopric App: setup (about 20 minutes, once)

The app has two parts:
- **Google** (the bishopric account, ifgrandviewbishopric@gmail.com) keeps the data in a Google Sheet, sends emails from that Gmail, and adds interviews to that Google Calendar.
- **GitHub** hosts the app pages people open on their phones.

---

## Step 1: Make the Google Sheet and backend

Sign in to Chrome as **ifgrandviewbishopric@gmail.com** for this whole step.

1. Go to **sheets.new**. Name the sheet **Grandview Ward App**.
2. Menu **Extensions > Apps Script**. Delete everything in `Code.gs`, then paste in the whole `apps-script/Code.gs` file from this folder. Click **Save** (disk icon). You can name the project "Grandview Ward App".
3. Click the **gear (Project Settings)** on the left. Scroll to **Script Properties**, click **Add script property**:
   - Property: `PASSCODE`
   - Value: a passcode the bishopric will share (e.g. `Grandview!2027`). Pick something that's hard to guess.
   - Click **Save script properties**.
4. Back in the editor (`<>` on the left), choose **setup** in the function dropdown at the top and click **Run**.
   Google will ask for permission. Click **Review permissions**, choose the bishopric account, then **Advanced > Go to Grandview Ward App (unsafe) > Allow**. The "unsafe" warning appears for every personal script. It means Google hasn't reviewed it; it only runs in your own account.
   The sheet now has tabs: callings, topics, talks, sundays, interviews, meetings, actions, people, settings.
5. Click **Deploy > New deployment**. Click the gear next to "Select type" and choose **Web app**.
   - Execute as: **Me (ifgrandviewbishopric@gmail.com)**
   - Who has access: **Anyone**
   - Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).

> "Anyone" lets the app reach the script from a phone. Nothing is readable without the passcode.

## Step 2: Put the app on GitHub

1. Make a free GitHub account at **github.com/signup** using ifgrandviewbishopric@gmail.com. (Done: the account is **Grandview-Ward**.)
2. Click **+ > New repository**. Name it **`grandview-ward.github.io`** (done). Set it to **Public** and click **Create repository**.
3. Click **uploading an existing file**. Unzip `grandview-ward-app.zip` and drag **everything inside the `grandview-ward` folder** into the page (the folders and files, not the outer folder). Click **Commit changes**.
4. Open `config.js` in the repo, click the **pencil**, and replace `PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE` with the Web app URL from Step 1. **Commit changes**.
5. Go to **Settings > Pages**. Under "Build and deployment" choose **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
6. After a minute or two the app is live at **https://grandview-ward.github.io**.

The code holds no ward data. That lives only in the Google Sheet, so a public repo is fine. If you'd rather keep the repo private or use your own web address, Cloudflare Pages can host it for free instead: connect the repo, no build command, output folder `/`.

## Step 3: First sign-in

1. Open the link on your phone. Sign in with your name (e.g. "Bishop Larsen") and the passcode.
2. **Settings > Bishopric & clerks**: add the bishop, counselors, executive secretary and clerks. Use the same names they'll sign in with, so "action items for you" works.
3. **Settings > Ward info**: check the meeting time.
4. **Settings > Send a test email** to confirm Gmail works.
5. **Talks > Topic list > Paste list**: paste the year's topics. One per line, like `2027-01-03 | Faith in Jesus Christ | notes`. You can paste straight from a spreadsheet (date, topic and notes columns).
6. Add it to your home screen. iPhone: Share > **Add to Home Screen**. Android: menu > **Add to Home screen**.

Send the link and passcode to the rest of the bishopric and clerks.

---

## Day to day

- **Talks**: tap **+ Speaker**. Pick the Sunday, name, email and topic (it fills in from the topic list), and add any notes. If you entered an email, a preview opens. Tap **Send** to email it from the bishopric Gmail, or **Edit in Gmail** to adjust it first. Every morning at 8, speakers who got an invite get a reminder 5 days before their talk (change this in Settings).
- **Sacrament**: each Sunday's program. Speakers come from Talks. Releases and sustainings come from Callings that have a "sustain on" date. Use **Print** for the conductor's copy.
- **Callings**: tap the step button to move a calling or release along. When it's recorded in LCR it drops off "In progress".
- **Interviews**: scheduling only. Each one goes on the bishopric Google Calendar, and moves or disappears when you change or cancel it here.
- **Agenda**: start a meeting from the template, add action items with an owner and due date, and check them off.

## Good practice

Keep confidential matters out of the app: worthiness, counseling, finances, anything said in an interview. Use it to schedule and track, and keep official records in LCR.

## Changing things later

- **App pages** (anything except `apps-script/`): edit them in GitHub. Changes go live in about a minute.
- **Backend** (`Code.gs`): paste the new version in Apps Script, then **Deploy > Manage deployments > pencil > Version: New version > Deploy**. Don't use "New deployment" for updates, because that changes the URL.
- **Changing the passcode**: edit `PASSCODE` in Script Properties. Everyone signs in again with the new one.

## Testing locally (optional, for developers; the `test/` folder is in the zip download)

`node --test test/*.test.mjs` runs the backend tests. `node test/server.mjs --seed` serves a demo copy at http://localhost:8787 (passcode `test123`) using fake Google services.
