# GeoMark

> GPS and selfie attendance for teams, built on Google Apps Script and Google Sheets.

A mobile-first employee attendance web app built on **Google Apps Script** and **Google Sheets**.
Employees check in with their GPS location and a live selfie. HR gets a live monthly
present/absent report in the same spreadsheet.

## Features
- Name lookup from a `Workers` sheet (auto-fills Employee ID and Circle/Location)
- GPS capture with reverse-geocoded address
- Live selfie using the phone camera, stamped with company name, location, GPS coordinates, date and time (like GPS Map Camera)
- Photos saved to Google Drive, every check-in saved to Google Sheets (main sheet plus a monthly tab)
- Live monthly report (`Report_MMM_yyyy`): P / A / WO for every employee and every day, with totals
- Optional `Joining Date` and `Left Date` columns in `Workers`
- Report refreshes after every check-in and on a timer

## Project structure
```
src/
  Code.js          Server code: check-in, validation, saving to Sheets and Drive
  Report.js        Monthly report, triggers and a mismatch checker
  Index.html       Mobile web page (GPS, selfie, submit)
  appsscript.json  Apps Script manifest
```

## Setup
1. Create a Google Sheet with a **Workers** tab and these headings:
   `Sr.No | EID | EName | Circle/Location` (optional: `Joining Date | Left Date`, format `dd-mm-yyyy`).
2. Create a Google Drive folder for selfies.
3. Create an Apps Script project (script.new) and add the four files from `src/`.
   Turn on *Project Settings > Show appsscript.json manifest file* to edit the manifest.
4. In `Code.js`, set `SID` (spreadsheet ID), `FID` (Drive folder ID) and `TZ` if needed.
   Set the company name printed on selfies: `COMPANY_NAME` in `Index.html`.
5. Run `setupAttendanceSheet`, then `buildMonthlyReport`, and allow the permissions.
6. Run `createReportTrigger` once to refresh the report automatically.
7. **Deploy > New deployment > Web app** with *Execute as: Me* and *Who has access: Anyone*.
   To update later, use *Manage deployments > Edit > New version* so the link stays the same.

## Optional: sync with clasp
```bash
npm i -g @google/clasp
clasp login
clasp clone <SCRIPT_ID> --rootDir src   # or: clasp create --type webapp --rootDir src
clasp push
```
`.clasp.json` is git-ignored because it contains your script ID.

## Notes
- Open the deployed `/exec` link in Chrome, not inside WhatsApp or Gmail in-app browsers.
- If live camera access is blocked by Apps Script's iframe, the selfie button uses the phone's native camera.
- Never commit real spreadsheet IDs, Drive folder IDs or employee data to a public repository.
