/**
 * Report.js  (new file - add it next to Code.js, nothing else changes)
 *
 * Builds a month sheet "Report_MMM_yyyy" with one row per employee and one
 * column per day: P = Present, A = Absent, WO = Weekly off, blank = future day.
 * At the end of each row: total Present, Absent and Working days so far.
 */

const WEEKLY_OFF = [0]; // 0 = Sunday, 6 = Saturday. Use [0, 6] if both are off.

function pad2_(n) {
  return ("0" + n).slice(-2);
}

function normDate_(v) {
  if (v instanceof Date) {
    return Utilities.formatDate(v, TZ, "dd-MM-yyyy");
  }

  const m = String(v || "").trim().match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/);
  if (!m) return "";

  return pad2_(m[1]) + "-" + pad2_(m[2]) + "-" + m[3];
}

/** "dd-MM-yyyy" -> 20261218 (number, easy to compare). */
function dateKey_(s) {
  const m = String(s || "").match(/^(\d{2})-(\d{2})-(\d{4})$/);
  return m ? Number(m[3]) * 10000 + Number(m[2]) * 100 + Number(m[1]) : 0;
}

/** Pure calculation, no Google services used. */
function computeReport_(employees, attendanceRows, year, month, today) {
  const present = {};

  attendanceRows.forEach(function(r) {
    const id = String(r.id || "").trim().toLowerCase();
    const d = normDate_(r.date);
    if (id && d) present[id + "|" + d] = true;
  });

  const daysInMonth = new Date(year, month, 0).getDate();
  const out = [];

  employees.forEach(function(emp) {
    const cells = [];
    let p = 0, a = 0, working = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = pad2_(d) + "-" + pad2_(month) + "-" + year;
      const isFuture =
new Date(year, month - 1, d) > today.dateObj;
      const isOff = WEEKLY_OFF.indexOf(new Date(year, month - 1, d).getDay()) !== -1;
      const here = !!present[emp.id.toLowerCase() + "|" + dateStr];
      const dk = year * 10000 + month * 100 + d;
      const inactive =
        (emp.joinDate && dk < dateKey_(emp.joinDate)) ||
        (emp.leftDate && dk > dateKey_(emp.leftDate));

      if (isFuture) {
        cells.push("");
      } else if (here) {
        cells.push("P");
        p++;
        working++;
      } else if (inactive) {
        cells.push("");
      } else if (isOff) {
        cells.push("WO");
      } else {
        cells.push("A");
        a++;
        working++;
      }
    }

    out.push({ emp: emp, cells: cells, present: p, absent: a, working: working });
  });

  return { daysInMonth: daysInMonth, rows: out };
}

function buildMonthlyReport(year, month) {
  const now = new Date();

  year = year || Number(Utilities.formatDate(now, TZ, "yyyy"));
  month = month || Number(Utilities.formatDate(now, TZ, "M"));

  const tabName = Utilities.formatDate(new Date(year, month - 1, 1), TZ, "MMM_yyyy");

  const monthStart = year * 10000 + month * 100 + 1;
  const monthEnd = year * 10000 + month * 100 + 31;

  const employees = getEmployeeList(true).filter(function(e) {
    if (e.leftDate && dateKey_(e.leftDate) < monthStart) return false;
    if (e.joinDate && dateKey_(e.joinDate) > monthEnd) return false;
    return true;
  });

  let attendanceRows = [];
  const src = getSS_().getSheetByName(tabName);

  if (src && src.getLastRow() > 1) {
    attendanceRows = src
      .getRange(2, 1, src.getLastRow() - 1, 3)
      .getValues()
      .map(function(r) {
        return { id: r[0], date: r[2] };
      });
  }

  const todayParts = Utilities.formatDate(now, TZ, "yyyy-M-d").split("-").map(Number);
  const today = {
    dateObj: new Date(todayParts[0], todayParts[1] - 1, todayParts[2], 23, 59, 59)
  };

  const rep = computeReport_(employees, attendanceRows, year, month, today);

  const header = ["Sr.No", "EID", "Name", "Circle/Location"];
  for (let d = 1; d <= rep.daysInMonth; d++) header.push(String(d));
  header.push("Present", "Absent", "Working days");

  const values = [header];
  const colors = [header.map(function() { return "#173b70"; })];
  const fixed = 4;

  rep.rows.forEach(function(r, i) {
    values.push(
      [i + 1, r.emp.id, r.emp.name, r.emp.circle]
        .concat(r.cells)
        .concat([r.present, r.absent, r.working])
    );

    const rowColors = [];
    for (let c = 0; c < fixed; c++) rowColors.push("#ffffff");
    r.cells.forEach(function(v) {
      rowColors.push(
        v === "P" ? "#dcfce7" :
        v === "A" ? "#fee2e2" :
        v === "WO" ? "#e2e8f0" : "#ffffff"
      );
    });
    for (let c = 0; c < 3; c++) rowColors.push("#ffffff");
    colors.push(rowColors);
  });

  // Last row: how many people were present each day
  const totals = ["", "", "Total present", ""];
  for (let d = 0; d < rep.daysInMonth; d++) {
    totals.push(rep.rows.filter(function(r) { return r.cells[d] === "P"; }).length);
  }
  totals.push("", "", "");
  values.push(totals);
  colors.push(totals.map(function() { return "#f1f5f9"; }));

  const name = "Report_" + tabName;
  const ss = getSS_();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  sh.clear();

  const range = sh.getRange(1, 1, values.length, header.length);
  range.setValues(values);
  range.setBackgrounds(colors);
  range.setHorizontalAlignment("center");

  sh.getRange(1, 1, 1, header.length).setFontColor("#ffffff").setFontWeight("bold");
  sh.getRange(values.length, 1, 1, header.length).setFontWeight("bold");
  sh.getRange(1, fixed + rep.daysInMonth + 1, values.length, 3).setFontWeight("bold");
  sh.getRange(2, 3, values.length - 1, 2).setHorizontalAlignment("left");

  sh.setFrozenRows(1);
  sh.setFrozenColumns(3);
  sh.setColumnWidths(5, rep.daysInMonth, 32);
  sh.autoResizeColumns(1, 4);
  SpreadsheetApp.flush();

  return name + " updated.";
}

function buildLastMonthReport() {
  const now = new Date();
  const y = Number(Utilities.formatDate(now, TZ, "yyyy"));
  const m = Number(Utilities.formatDate(now, TZ, "M"));

  return m === 1 ? buildMonthlyReport(y - 1, 12) : buildMonthlyReport(y, m - 1);
}

/** How often the report refreshes by itself (allowed: 1, 5, 10, 15, 30). */
const REFRESH_EVERY_MINUTES = 1;

/** Only refresh between these hours (IST) to save Google's daily trigger quota. */
const ACTIVE_HOURS = [6, 23]; // 6:00 AM to 11:00 PM

/** Used by the trigger (triggers pass an event object, so no arguments here). */
function refreshCurrentMonthReport() {
  const h = Number(Utilities.formatDate(new Date(), TZ, "H"));

  if (h < ACTIVE_HOURS[0] || h >= ACTIVE_HOURS[1]) {
    return "Skipped (outside active hours).";
  }

  // Only one rebuild at a time (check-ins hold this same lock while they rebuild)
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return "Skipped (another update is running).";
  }

  try {
    return buildMonthlyReport();
  } finally {
    lock.releaseLock();
  }
}

/** Run once: refreshes the current month report automatically. */
function createReportTrigger() {
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === "refreshCurrentMonthReport") ScriptApp.deleteTrigger(t);
  });

  ScriptApp.newTrigger("refreshCurrentMonthReport")
    .timeBased()
    .everyMinutes(REFRESH_EVERY_MINUTES)
    .create();

  return "Report will refresh every " + REFRESH_EVERY_MINUTES + " minute(s).";
}

/**
 * Run this to find out why the report total differs from the number of rows
 * in the month tab. Open View > Logs (Execution log) after it runs.
 */
function checkReportMismatch() {
  const now = new Date();
  const year = Number(Utilities.formatDate(now, TZ, "yyyy"));
  const month = Number(Utilities.formatDate(now, TZ, "M"));
  const tabName = Utilities.formatDate(new Date(year, month - 1, 1), TZ, "MMM_yyyy");

  const src = getSS_().getSheetByName(tabName);
  if (!src || src.getLastRow() < 2) return "No data in " + tabName;

  const n = src.getLastRow() - 1;
  const vals = src.getRange(2, 1, n, 3).getValues();
  const shown = src.getRange(2, 1, n, 3).getDisplayValues();

  const ids = {};
  getEmployeeList(true).forEach(function(e) { ids[e.id.toLowerCase()] = true; });

  const seen = {};
  const dup = [], unknown = [], badDate = [], otherMonth = [];
  let rows = 0, counted = 0;

  vals.forEach(function(r, i) {
    const id = String(r[0] || "").trim().toLowerCase();
    if (!id) return;
    rows++;
    const line = "Row " + (i + 2) + ": ";
    const d = normDate_(r[2]);

    if (!d) { badDate.push(line + "date '" + shown[i][2] + "'"); return; }

    if (d.slice(3, 5) !== pad2_(month) || d.slice(6) !== String(year)) {
      otherMonth.push(line + "shows '" + shown[i][2] + "' but read as " + d);
      return;
    }

    if (!ids[id]) { unknown.push(line + r[0] + " / " + r[1] + " (not in Workers)"); return; }

    const key = id + "|" + d;
    if (seen[key]) { dup.push(line + r[0] + " " + d + " (second check-in same day)"); return; }

    seen[key] = true;
    counted++;
  });

  const out = [
    "Rows in " + tabName + ": " + rows,
    "Counted as present in report: " + counted,
    "Duplicate same-day check-ins: " + dup.length,
    "EID not found in Workers: " + unknown.length,
    "Date not read / other month: " + (badDate.length + otherMonth.length)
  ];

  Logger.log(out.join("\n"));
  [dup, unknown, badDate, otherMonth].forEach(function(list) {
    list.forEach(function(x) { Logger.log(x); });
  });

  return out.join(" | ");
}
