# Grandview Ward Bishopric App

Internal tools for the Grandview Ward bishopric and clerks (Idaho Falls West Stake). Same layout as Prominent Hub: home tiles, bottom nav, one folder per tool, and it installs on a phone's home screen.

| Tool | Folder | What it does |
|---|---|---|
| Home | `/` | This Sunday at a glance, needs-attention list, tools |
| Callings | `callings/` | Calls and releases moving step by step to "Recorded in LCR" |
| Sacrament | `sacrament/` | Program for each Sunday, printable; pulls in speakers and ward business |
| Talks | `talks/` | Topic list for the year, speaker assignments, invites and auto reminders from the bishopric Gmail |
| Interviews | `interviews/` | Interview schedule, synced to the bishopric Google Calendar |
| Agenda | `agenda/` | Bishopric / ward council / youth council agendas and action items |
| Settings | `settings/` | Bishopric roster, ward info, email and agenda templates |

**How it fits together:** static pages (GitHub Pages) → `config.js` points at the Apps Script web app (`apps-script/Code.gs`) → it reads and writes the "Grandview Ward App" Google Sheet in the bishopric Drive, sends mail with GmailApp, and adds events with CalendarApp. Sign-in is the bishopric's name plus a shared passcode (Script Property `PASSCODE`). Ten wrong tries lock sign-in for 10 minutes.

Setup steps: **SETUP.md**.
