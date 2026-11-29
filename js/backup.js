// =============================================================
// backup.js：データの書き出し（JSON / CSV）・読み込み・初期化
// -------------------------------------------------------------
// localStorage のデータは、そのブラウザの中にしかありません。
// 機種変更やブラウザの変更に備えて、ファイルに書き出したり、読み込んだりできるようにしています。
//   JSON：記録・目標・ToDo・設定を全部まとめて保存（バックアップ用）
//   CSV ：記録だけを表の形で保存（Excel などで開ける）
// =============================================================

const backupFileInput = document.getElementById("backupFileInput");
const exportJsonButton = document.getElementById("exportJsonButton");
const exportCsvButton = document.getElementById("exportCsvButton");
const clearDataButton = document.getElementById("clearDataButton");
const dataMessage = document.getElementById("dataMessage");

// =============================================================
// 書き出し
// =============================================================

/**
 * 記録や設定をまとめた、バックアップ用のデータを作ります。
 * format と version は、あとで読み込むときに「このアプリのどの版のファイルか」を見分けるための印です。
 */
function createBackup() {
  return {
    format: "StudyLogBackup",
    version: 1,
    exportedAt: new Date().toISOString(),
    records,
    goals,
    todos,
    settings,
    dashboardOrder: loadJson(blockOrderStorageKey, [])
  };
}

exportJsonButton.addEventListener("click", () => {
  // JSON.stringify(値, null, 2)：人が読みやすいように、2文字ずつ字下げして書き出します。
  const backup = JSON.stringify(createBackup(), null, 2);
  downloadFile(`study-log-backup-${todayText}.json`, backup, "application/json;charset=utf-8");
  dataMessage.textContent = "JSONバックアップを書き出しました";
});

exportCsvButton.addEventListener("click", () => {
  const rows = [
    ["date", "subject", "minutes", "memo", "createdAt"], // 1行目は列の名前
    ...records.map((record) => [record.date, record.subject, record.minutes, record.memo || "", record.createdAt || ""])
  ];
  // 先頭の ﻿（BOM）は、Excel で開いたときに日本語が文字化けしないようにする印です。
  const csv = `﻿${rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n")}`;
  downloadFile(`study-log-records-${todayText}.csv`, csv, "text/csv;charset=utf-8");
  dataMessage.textContent = "CSVを書き出しました";
});

// =============================================================
// 読み込み
// =============================================================

/**
 * 読み込んだ記録を1件ずつ確かめて、保存できる形にそろえます。
 * おかしい記録があったら、throw でエラーを投げて、読み込み全体を止めます
 * （中途半端に読み込むと、データがおかしくなるため）。
 */
function normalizeImportedRecords(importedRecords) {
  if (!Array.isArray(importedRecords)) {
    throw new Error("学習記録の一覧が見つかりません");
  }

  return importedRecords.map((record, index) => {
    const date = String(record.date || "");
    const subject = String(record.subject || "").trim();
    const minutes = Number(record.minutes);
    // /^\d{4}-\d{2}-\d{2}$/：「4けた-2けた-2けた」の形かどうかを調べる書き方（正規表現）
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !subject || !Number.isFinite(minutes) || minutes < 1) {
      throw new Error(`${index + 1}件目の記録を読み取れません`);
    }
    return {
      id: String(record.id || makeId()),
      date,
      subject,
      minutes: Math.round(minutes),
      memo: String(record.memo || ""),
      createdAt: Number(record.createdAt) || Date.now() + index
    };
  });
}

/**
 * CSV の文字から、記録の配列を作ります。1行目の列の名前で、どの列が何かを探します。
 */
function readRecordsFromCsv(text) {
  const rows = parseCsv(text);
  const headers = rows.shift().map((header) => header.trim()); // shift：1行目を取り出す
  const dateIndex = headers.indexOf("date");
  const subjectIndex = headers.indexOf("subject");
  const minutesIndex = headers.indexOf("minutes");
  const memoIndex = headers.indexOf("memo");
  const createdAtIndex = headers.indexOf("createdAt");
  if ([dateIndex, subjectIndex, minutesIndex].some((column) => column < 0)) {
    throw new Error("CSVの列名が正しくありません");
  }
  return rows.filter((row) => row.length > 1).map((row) => ({
    date: row[dateIndex],
    subject: row[subjectIndex],
    minutes: row[minutesIndex],
    memo: memoIndex < 0 ? "" : row[memoIndex],
    createdAt: createdAtIndex < 0 ? "" : row[createdAtIndex]
  }));
}

/**
 * JSON バックアップに入っていた、記録以外のデータ（目標・ToDo・設定・並び順）を保存します。
 */
function restoreBackupExtras(backup) {
  if (backup.goals) {
    goals = { ...goals, ...backup.goals };
    normalizeGoals();
    saveGoals();
  }
  if (Array.isArray(backup.todos)) {
    todos = backup.todos.filter((todo) => todo && typeof todo.text === "string");
    saveTodos();
  }
  if (backup.settings) {
    settings = { ...settings, ...backup.settings };
    normalizeSettings();
    saveSettings();
  }
  if (Array.isArray(backup.dashboardOrder)) {
    saveJson(blockOrderStorageKey, backup.dashboardOrder);
  }
}

// ファイルを選んだら、JSON バックアップまたは CSV を読み込んで、今の記録と入れかえます。
// async / await：ファイルを読み終わるのを「待ってから」次に進む書き方です。
backupFileInput.addEventListener("change", async () => {
  const file = backupFileInput.files[0];
  if (!file) {
    return;
  }

  try {
    const text = await file.text();
    const isCsv = file.name.toLowerCase().endsWith(".csv");
    let backup = null;
    let importedRecords;
    if (isCsv) {
      importedRecords = readRecordsFromCsv(text);
    } else {
      backup = JSON.parse(text);
      // 記録だけの配列のファイルにも、バックアップのファイルにも対応します。
      importedRecords = Array.isArray(backup) ? backup : backup.records;
    }

    const normalizedRecords = normalizeImportedRecords(importedRecords);
    // 今の記録が消えてしまうので、必ず確認します。
    if (!window.confirm(`学習記録 ${normalizedRecords.length}件で、現在の学習記録を置き換えます。続けますか？`)) {
      return;
    }

    records = normalizedRecords;
    saveRecords();
    // 計測中のタイマーは、読み込んだ記録と合わないので止めます。
    localStorage.removeItem(timerStorageKey);
    localStorage.removeItem(quickStorageKey);
    if (backup && !Array.isArray(backup)) {
      restoreBackupExtras(backup);
    }
    // 全部を読み込み直して、画面を作り直します。
    window.location.reload();
  } catch (error) {
    dataMessage.textContent = `読み込みできませんでした: ${error.message}`;
  } finally {
    // finally：うまくいっても失敗しても、最後に必ず動きます。同じファイルをもう一度選べるように空にします。
    backupFileInput.value = "";
  }
});

// =============================================================
// 初期化
// =============================================================

// すべてのデータと設定を、確認してから消します。
clearDataButton.addEventListener("click", () => {
  const confirmed = window.confirm("学習記録・目標・ToDo・設定をすべて削除します。この操作は元に戻せません。よろしいですか？");
  if (!confirmed) {
    return;
  }
  [storageKey, timerStorageKey, quickStorageKey, goalStorageKey, todoStorageKey, themeStorageKey, settingsStorageKey, blockOrderStorageKey]
    .forEach((key) => localStorage.removeItem(key));
  window.location.reload();
});
