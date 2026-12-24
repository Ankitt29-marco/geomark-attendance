<p align="center">
  <img src="assets/banner.png" alt="GeoMark: GPS and selfie attendance for teams" width="100%">
</p>

<p align="center">
  <img alt="Google Apps Script" src="https://img.shields.io/badge/Google%20Apps%20Script-4285F4?logo=google&logoColor=white">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black">
  <img alt="Google Sheets" src="https://img.shields.io/badge/Google%20Sheets-34A853?logo=googlesheets&logoColor=white">
  <img alt="Google Drive" src="https://img.shields.io/badge/Google%20Drive-1A73E8?logo=googledrive&logoColor=white">
  <img alt="Mobile first" src="https://img.shields.io/badge/Mobile-first-0f172a">
</p>

<p align="center">
  <b>A serverless attendance system: employees check in from their phone with GPS and a stamped selfie, and HR gets a live present/absent report in Google Sheets.</b>
</p>

<p align="center">
  <a href="#overview">Overview</a> ·
  <a href="#features">Features</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#troubleshooting">Troubleshooting</a>
</p>

---

## Overview

Tracking attendance for field and office teams usually means paper registers, spreadsheets that people fill in by hand, or paid software. GeoMark replaces that with one web link.

An employee opens the link on their phone, chooses their name, captures their GPS location and takes a selfie. The selfie is stamped with the company name, address, GPS coordinates, date and time, in the style of a GPS map camera app. Each check-in is saved to Google Sheets, the photo goes to Google Drive, and a monthly report shows who was present or absent on every day.

There is **no server to host and no database to manage**. Everything runs inside a Google account using Google Apps Script.

### Why GeoMark
| Problem | How GeoMark handles it |
|---|---|
| Hand-filled registers are easy to fake or forget | Location and a stamped selfie are attached to every check-in |
| Paid attendance tools cost per employee | Runs on free Google services |
| HR has to count attendance manually | A live monthly report counts present, absent and working days automatically |
| Setup needs a developer and a server | Copy four files into Apps Script and deploy |

## Features

**Check-in**
- Name lookup from a `Workers` sheet. Employee ID and Circle/Location fill in automatically.
- GPS capture with accuracy reading and a reverse-geocoded address.
- Selfie taken with the phone's front camera and stamped with company name, location, address, latitude and longitude, date and time (IST).
- The server validates the employee, coordinates and photo before saving anything.
- Safe when many people check in at the same moment (script lock).
- Mobile only. Desktop visitors see a message asking them to open the link on a phone.

**Storage**
- Every check-in goes to a main `GPS_Attendance` sheet and to a monthly tab such as `Dec_2026`.
- Selfies are saved to a Google Drive folder, with the link in the sheet. If the folder is not available, a folder named `Attendance Photos` is created automatically.

**Reporting**
- A `Report_MMM_yyyy` sheet with one row per employee and one column per day:
  - **P** present · **A** absent · **WO** weekly off · blank for days still to come
  - Totals for Present, Absent and Working days, and a "Total present" row for each day
- Refreshes after every check-in and on a timer (every minute between 6 AM and 11 PM IST by default).
- Optional `Joining Date` and `Left Date` columns, so new joiners and people who left are reported correctly.
- A diagnostic function that explains any gap between check-in rows and report totals.

## How it works

```mermaid
flowchart LR
    A[Employee phone] -->|opens web app| B[Index.html]
    B -->|google.script.run| C[Code.js]
    C -->|reads employees| D[(Workers sheet)]
    C -->|saves selfie| E[(Google Drive)]
    C -->|appends row| F[(GPS_Attendance and monthly tab)]
    C -->|rebuilds| G[Report.js]
    G --> H[(Report_MMM_yyyy)]
    T[Time trigger] --> G
```

**A check-in, step by step**

1. The page loads the list of active employees from the `Workers` sheet.
2. The employee types their name. The page finds their Employee ID and Circle.
3. The employee taps **Get Current Location**. The browser returns GPS coordinates and the server converts them to an address.
4. The employee taps **Take Selfie**. The phone camera opens, and the photo is stamped with company name, address, coordinates, date and time.
5. On **Submit**, the server checks the employee against `Workers`, validates the coordinates and photo, saves the photo to Drive, and appends a row to the sheets. The date and time in the row come from the server.
6. The monthly report is rebuilt, so the employee shows as **P** for today straight away.

**How the report decides**
- A person is **P** for a day if they have at least one check-in on that date. Several check-ins on one day count once.
- With no check-in, the day is **A**, unless it is a weekly off (**WO**), before their joining date, after their left date, or in the future (all blank or WO and not counted).

## Project structure

```
geomark-attendance/
├── README.md
├── .gitignore
├── assets/
│   ├── banner.png        Banner used in this README
│   ├── banner.svg        Editable banner source
│   ├── logo-white.svg    White logo, for dark backgrounds
│   └── logo-white.png
└── src/
    ├── Code.js           Server code: employee list, validation, saving to Sheets and Drive
    ├── Report.js         Monthly report, triggers and the mismatch checker
    ├── Index.html        Mobile web page: GPS, selfie capture and stamping, submit
    └── appsscript.json   Apps Script manifest (time zone, web app access)
```

## Getting started

### Prerequisites
- A Google account
- A Google Sheet and a Google Drive folder (created below)

### 1. Prepare the spreadsheet
Create a Google Sheet and add a tab named **Workers** with these headings in row 1:

| Sr.No | EID | EName | Circle/Location | Joining Date | Left Date |
|---|---|---|---|---|---|
| 1 | E001 | Asha Patel | Gujarat | 01-12-2026 | |

- `Joining Date` and `Left Date` are optional. Use `dd-mm-yyyy`, and leave `Left Date` blank for current employees.
- Each `EID` must be unique. Names must be typed exactly as employees will enter them.

### 2. Create the Apps Script project
1. Go to [script.new](https://script.new) and name the project.
2. Add the files from `src/`: `Code.js`, `Report.js` and `Index.html`.
3. Open **Project Settings**, tick **Show "appsscript.json" manifest file in editor**, then paste the contents of `src/appsscript.json` into it.

### 3. Configure
| Where | Setting | Purpose |
|---|---|---|
| `Code.js` | `SID` | ID of your spreadsheet (the long text in its address) |
| `Code.js` | `FID` | ID of the Drive folder for selfies |
| `Code.js` | `TZ` | Time zone, default `Asia/Kolkata` |
| `Index.html` | `COMPANY_NAME` | Name printed on every selfie |
| `Report.js` | `WEEKLY_OFF` | Weekly off days: `[0]` is Sunday, `[0, 6]` is Saturday and Sunday |
| `Report.js` | `REFRESH_EVERY_MINUTES` | Report refresh interval: 1, 5, 10, 15 or 30 |
| `Report.js` | `ACTIVE_HOURS` | Hours (IST) during which the timer refreshes the report |

### 4. Initialise
Run these functions once from the Apps Script editor and approve the permissions when asked:

1. `setupAttendanceSheet` creates the `GPS_Attendance` and `Workers` tabs with the right headings.
2. `buildMonthlyReport` builds the first report.
3. `createReportTrigger` starts the automatic refresh.

### 5. Deploy
1. Click **Deploy > New deployment > Web app**.
2. Set **Execute as: Me** and **Who has access: Anyone**.
3. Copy the web app link and share it with employees. Open it in **Chrome**, not inside WhatsApp or Gmail.

**To update later:** use **Deploy > Manage deployments > Edit > New version**. The link stays the same. Choosing "New deployment" creates a different link.

## Usage

**Employee**
1. Open the link and type your registered name.
2. Tap **Get Current Location**.
3. Tap **Take Selfie** (or **Retake Selfie** to try again).
4. Tap **Submit Attendance**.

**HR**
- Open the `Report_<Month>` tab for the live present/absent grid.
- Run `buildLastMonthReport` for the previous month.
- Add employees by adding rows to `Workers`. To keep the history of someone who leaves, fill in `Left Date` instead of deleting the row.

## Data model

`GPS_Attendance` and the monthly tabs use these columns:

`Employee ID` · `Name` · `Date` · `Time` · `Location name` · `Location(GPS)` · `Photo + GPS` · `Remarks` · `Circle/Location`

## Functions reference

| Function | File | Purpose |
|---|---|---|
| `doGet` | `Code.js` | Serves the web page |
| `getEmployeeList` | `Code.js` | Reads active employees from `Workers` |
| `getLocationDetails` | `Code.js` | Reverse-geocodes GPS coordinates |
| `saveAttendance` | `Code.js` | Validates and saves a check-in, then refreshes the report |
| `setupAttendanceSheet` | `Code.js` | Creates the required tabs and headings |
| `buildMonthlyReport` | `Report.js` | Builds `Report_MMM_yyyy` for the current month |
| `buildLastMonthReport` | `Report.js` | Builds the previous month's report |
| `createReportTrigger` | `Report.js` | Creates the timed refresh |
| `checkReportMismatch` | `Report.js` | Logs duplicates, unknown EIDs and unreadable dates |

## Troubleshooting

| Problem | Fix |
|---|---|
| Camera does not open | Open the link in Chrome, not an in-app browser. The selfie button uses the phone's own camera. |
| "No access" or permission errors | Share the spreadsheet and the Drive folder with the account that deployed the app, as Editor. |
| Name missing from the list | Check `Workers`: no blank rows, `EID` and `EName` filled in, and no `Left Date` in the past. |
| Report total differs from check-in rows | Run `checkReportMismatch` and read the Execution log. Duplicate check-ins count once per day. |
| Dates in a month tab look wrong | Set the spreadsheet's locale under File > Settings to your country. |
| Report tab looks half-formatted | Do not type in `Report_` tabs. They are rebuilt automatically. |

## Limitations

- The GPS and time printed on the selfie come from the phone. Only the `Date` and `Time` columns are recorded by the server.
- The app does not verify that a photo is live or that the person matches the name. Treat it as a record, not proof of identity.
- Access is by name and Employee ID only. There is no login.
- Subject to Google Apps Script quotas, including geocoding, trigger runtime and Drive storage.

## Security and privacy

- Never commit your real spreadsheet ID, Drive folder ID or employee data to a public repository.
- Attendance records contain names, locations and photos. Share the spreadsheet and the Drive folder only with people who need them.

## Roadmap

- [ ] HR dashboard page with a month picker and today's absent list
- [ ] Public holiday calendar
- [ ] Geofence check against the office location
- [ ] CSV and PDF export of the monthly report

## Author

**Ankit Kumar Bisoyi**
[GitHub](https://github.com/Ankitt29-marco) · [LinkedIn](https://linkedin.com/in/ankit-kumar-bisoyi-075262287)
