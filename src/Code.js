const SID = "YOUR_SPREADSHEET_ID";
const FID = "YOUR_DRIVE_FOLDER_ID";
const FALLBACK_FOLDER_NAME = "Attendance Photos";
const TZ = "Asia/Kolkata";

const MAIN = "GPS_Attendance";
const WORKERS = "Workers";

const HEADERS = [
  "Employee ID",
  "Name",
  "Date",
  "Time",
  "Location name",
  "Location(GPS)",
  "Photo + GPS",
  "Remarks",
  "Circle/Location"
];

function doGet() {
  return HtmlService.createHtmlOutputFromFile("Index")
    .setTitle("GeoMark Attendance")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

/**
 * Uses the folder in FID. If that folder is missing or the account running the
 * script has no access to it, it creates (or reuses) a folder called
 * "Attendance Photos" in the script owner's My Drive instead.
 */
function getPhotoFolder_() {
  try {
    const f = DriveApp.getFolderById(FID);
    f.getName(); // throws if there is no access
    return f;
  } catch (e) {
    const it = DriveApp.getFoldersByName(FALLBACK_FOLDER_NAME);
    return it.hasNext() ? it.next() : DriveApp.createFolder(FALLBACK_FOLDER_NAME);
  }
}

function getSS_() {
  return SpreadsheetApp.openById(SID);
}

function getSheet_(name, headers) {
  const ss = getSS_();
  let sh = ss.getSheetByName(name);

  if (!sh) {
    sh = ss.insertSheet(name);
  }

  if (sh.getLastRow() === 0 && headers) {
    sh.appendRow(headers);
    sh.setFrozenRows(1);
  }

  return sh;
}

function setupAttendanceSheet() {
  const sh = getSheet_(MAIN, HEADERS);

  const existing = sh.getRange(1, 1, 1, sh.getLastColumn())
    .getDisplayValues()[0]
    .map(v => String(v).trim());

  if (!existing.includes("Circle/Location")) {
    sh.getRange(1, sh.getLastColumn() + 1)
      .setValue("Circle/Location");
  }

  sh.setFrozenRows(1);

  const workerSh = getSheet_(WORKERS, [
    "Sr.No",
    "EID",
    "EName",
    "Circle/Location"
  ]);

  return "Attendance system setup completed.";
}

function getEmployeeList(includeInactive) {
  const sh = getSS_().getSheetByName(WORKERS);

  if (!sh || sh.getLastRow() < 2) {
    throw new Error("Workers sheet is missing or empty.");
  }

  const data = sh.getDataRange().getDisplayValues();
  const raw = sh.getDataRange().getValues();

  const headers = data[0].map(v =>
    String(v).trim().toLowerCase()
  );

  const idCol = headers.findIndex(v =>
    ["eid", "employee id"].includes(v)
  );

  const nameCol = headers.findIndex(v =>
    ["ename", "name", "employee name"].includes(v)
  );

  const circleCol = headers.findIndex(v =>
    ["circle/location", "circle", "location"].includes(v)
  );

  const joinCol = headers.findIndex(v =>
    ["joining date", "date of joining", "doj"].includes(v)
  );

  const leftCol = headers.findIndex(v =>
    ["left date", "leaving date", "date of leaving"].includes(v)
  );

  if (idCol === -1 || nameCol === -1) {
    throw new Error(
      "Workers sheet must contain EID and EName columns."
    );
  }

  const list = [];
  const todayKey = dateKey_(Utilities.formatDate(new Date(), TZ, "dd-MM-yyyy"));

  for (let i = 1; i < data.length; i++) {
    const id = String(data[i][idCol] || "").trim();
    const name = String(data[i][nameCol] || "").trim();
    const circle = circleCol === -1
      ? ""
      : String(data[i][circleCol] || "").trim();

    const joinDate = joinCol === -1 ? "" : normDate_(raw[i][joinCol]);
    const leftDate = leftCol === -1 ? "" : normDate_(raw[i][leftCol]);

    // Employees whose Left Date has passed cannot check in any more
    if (!includeInactive && leftDate && dateKey_(leftDate) < todayKey) {
      continue;
    }

    if (id && name) {
      list.push({
        id: id,
        name: name,
        circle: circle,
        joinDate: joinDate,
        leftDate: leftDate
      });
    }
  }

  return list;
}

function verifyEmployee_(id, name) {
  id = String(id || "").trim().toLowerCase();
  name = String(name || "").trim().toLowerCase();

  if (!id || !name) {
    throw new Error("Employee ID and Name are required.");
  }

  const list = getEmployeeList();

  const matches = list.filter(emp =>
    emp.id.toLowerCase() === id
  );

  if (matches.length !== 1) {
    throw new Error(
      "Employee ID not found or duplicated in Workers sheet."
    );
  }

  if (matches[0].name.toLowerCase() !== name) {
    throw new Error("Employee ID and Name do not match.");
  }

  return matches[0];
}

function getLocationDetails(lat, lng) {
  lat = Number(lat);
  lng = Number(lng);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    throw new Error("Invalid GPS coordinates.");
  }

  const result = Maps.newGeocoder()
    .reverseGeocode(lat, lng);

  let address = "";
  let city = "";
  let state = "";
  let country = "";

  if (
    result.status === "OK" &&
    result.results.length > 0
  ) {
    address = result.results[0].formatted_address;

    const parts = result.results[0].address_components;

    parts.forEach(p => {
      if (p.types.includes("locality")) {
        city = p.long_name;
      }

      if (
        !city &&
        p.types.includes("administrative_area_level_2")
      ) {
        city = p.long_name;
      }

      if (
        p.types.includes("administrative_area_level_1")
      ) {
        state = p.long_name;
      }

      if (p.types.includes("country")) {
        country = p.long_name;
      }
    });
  }

  const locationName = [
    city,
    state,
    country
  ].filter(Boolean).join(", ");

  return {
    address: address || "Address unavailable",
    city: city,
    state: state,
    locationName: locationName || "Location unavailable",
    mapUrl: "https://www.google.com/maps?q=" + lat + "," + lng
  };
}

function saveAttendance(data) {
  const lock = LockService.getScriptLock();

  lock.waitLock(30000);

  try {
    if (!data) {
      throw new Error("Attendance data is missing.");
    }

    const emp = verifyEmployee_(
      data.employeeId,
      data.name
    );

    const lat = Number(data.lat);
    const lng = Number(data.lng);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      throw new Error("Valid GPS location is required.");
    }

    if (!data.photoBase64) {
      throw new Error("Employee photo is required.");
    }

    const now = new Date();

    const date = Utilities.formatDate(now, TZ, "dd-MM-yyyy");
    const time = Utilities.formatDate(now, TZ, "HH:mm:ss");
    const monthTab = Utilities.formatDate(now, TZ, "MMM_yyyy");

    const mainSh = getSheet_(MAIN, HEADERS);
    const monthSh = getSheet_(monthTab, HEADERS);

    const base64 = String(data.photoBase64)
      .replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");

    if (!base64 || base64.length > 8 * 1024 * 1024) {
      throw new Error("Photo is empty or too large.");
    }

    const mime = data.mimeType || "image/jpeg";

    if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) {
      throw new Error("Unsupported photo format.");
    }

    const bytes = Utilities.base64Decode(base64);

    const blob = Utilities.newBlob(
      bytes,
      mime,
      emp.id + "_" +
      Utilities.formatDate(now, TZ, "yyyyMMdd_HHmmss") +
      ".jpg"
    );

    const folder = getPhotoFolder_();
    const file = folder.createFile(blob);

    const photoUrl = file.getUrl();

    const gps = lat + ", " + lng;

    const mapUrl =
      "https://www.google.com/maps?q=" + lat + "," + lng;

    const loc = String(
      data.locationName || "Location unavailable"
    );

    const remarks = String(
      data.remarks || ""
    ).trim();

    const row = [
      emp.id,
      emp.name,
      date,
      time,
      loc,
      gps + " | " + mapUrl,
      photoUrl,
      remarks,
      emp.circle
    ];

    mainSh.appendRow(row);
    monthSh.appendRow(row);

    // Live update: refresh the monthly report right after each check-in
    try {
      SpreadsheetApp.flush();
      buildMonthlyReport();
    } catch (reportErr) {
      console.error("Report refresh failed: " + reportErr);
    }

    return {
      success: true,
      message: "Attendance submitted successfully.",
      employeeId: emp.id,
      name: emp.name,
      circle: emp.circle,
      date: date,
      time: time,
      location: loc
    };

  } finally {
    lock.releaseLock();
  }
}
