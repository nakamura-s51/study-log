// =============================================================
// data.js：データの読み込みと保存（localStorage）
// -------------------------------------------------------------
// 学習記録・設定・目標・ToDo を、ブラウザの localStorage に保存します。
//
// 【localStorage とは】
//   ブラウザの中にある、小さな保存場所です。「名前（キー）」と「文字」の組で保存します。
//   ページを閉じても消えません。サーバーには送られないので、個人のデータを守れます。
//   文字しか保存できないので、配列やオブジェクトは JSON.stringify で文字にして保存し、
//   読むときは JSON.parse で元の形に戻します。
//
// 【「正しい形にそろえる（normalize）」とは】
//   保存されたデータは、前の版のアプリで作られたものや、壊れたものかもしれません。
//   そのまま使うとエラーになるので、読み込んだあとに必ず形を確かめてそろえます。
// =============================================================

// ----- 保存場所の名前（キー） -----
// "app08-" は、同じブラウザにある別のアプリと名前がぶつからないようにするための頭文字です。
const storageKey = "app08-study-records"; // 学習記録
const settingsStorageKey = "app08-settings"; // 設定
const themeStorageKey = "app08-theme"; // テーマ（設定より先に読みたいので別に保存）
const goalStorageKey = "app08-study-goals"; // 週の目標・試験日
const todoStorageKey = "app08-study-todos"; // ToDo
const blockOrderStorageKey = "app08-dashboard-order"; // 画面のブロックの並び順
const quickStorageKey = "app08-quick-start"; // 画面のタイマーの状態（計測中など）
// 前の版のタイマーの保存場所です。今は使いませんが、残っていたら引き継いで消すために名前だけ残します。
const timerStorageKey = "app08-active-timer";

// 「今日の一歩」は、この分数以上勉強した日です（今週の日数も、これで数えます）。
const habitStepMinutes = 5;

// 今日の日付（"2026-11-28" の形）。ページを開いたときに1回だけ決めます。
const todayText = toDateText(new Date());

// 最初から用意しておく科目と色です。
const defaultSubjects = [
  { name: "JavaScript", color: "#d9a03a" },
  { name: "Excel", color: "#2f855a" },
  { name: "Spring", color: "#6c9895" },
  { name: "HTML/CSS", color: "#d1603d" },
  { name: "Python", color: "#3b6ea5" }
];

/**
 * localStorage から読み込んで、JSON を元の形に戻します。
 * 何も保存されていない・壊れているときは、fallback（代わりの値）を返します。
 * try / catch：JSON.parse は壊れた文字だとエラーになるので、そのときに止まらないようにします。
 */
function loadJson(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch (error) {
    return fallback;
  }
}

/**
 * 値を JSON の文字にして、localStorage に保存します。
 */
function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// =============================================================
// 設定
// =============================================================

// 設定がまだないときに使う初期値です。
let settings = {
  focusMinutes: 25, // 「時間で知らせる」の集中時間（分）
  breakMinutes: 5, // 「時間で知らせる」の休憩時間（分）
  soundEnabled: false, // 知らせるときに音を鳴らすか
  theme: localStorage.getItem(themeStorageKey) || "ocean",
  textSize: "medium",
  weekStart: "monday", // 週の始まり（monday / sunday）
  subjects: null, // 科目の一覧（null のときは、下で初期の科目を入れる）
  cardTimer: "quick" // 画面のタイマー：quick = まずは5分、alarm = 時間で知らせる
};
// ... は「中身を広げる」書き方です。初期値に、保存してある値を上書きして合わせます。
settings = { ...settings, ...loadJson(settingsStorageKey, {}) };

// 科目の一覧を、前に保存したことがあるかどうか（下の「記録から科目を足す」で使います）。
const subjectsWereSaved = Array.isArray(settings.subjects);
normalizeSettings();

/**
 * 設定の値を確かめて、正しい形にそろえます。
 * Math.min / Math.max で、決めた範囲の中に収めます（例：集中時間は 1〜180 分）。
 */
function normalizeSettings() {
  settings.focusMinutes = Number.isFinite(settings.focusMinutes) ? Math.min(180, Math.max(1, settings.focusMinutes)) : 25;
  settings.breakMinutes = Number.isFinite(settings.breakMinutes) ? Math.min(60, Math.max(1, settings.breakMinutes)) : 5;
  settings.soundEnabled = Boolean(settings.soundEnabled);
  settings.theme = ["ocean", "sage", "night", "system"].includes(settings.theme) ? settings.theme : "ocean";
  settings.textSize = ["small", "medium", "large"].includes(settings.textSize) ? settings.textSize : "medium";
  settings.weekStart = settings.weekStart === "sunday" ? "sunday" : "monday";
  settings.cardTimer = settings.cardTimer === "alarm" ? "alarm" : "quick";
  // || は「左がない（null など）なら右を使う」。科目がなければ、初期の科目を入れます。
  settings.subjects = normalizeSubjects(settings.subjects)
    || defaultSubjects.map((subject) => ({ ...subject, id: makeId() }));
  // 前の版の設定（今は使わない項目）は消しておきます。
  delete settings.dailyGoalMinutes;
  delete settings.timerMode;
}

/**
 * 科目の一覧を確かめて、正しい形にそろえます。
 * ・名前が空の科目は取り除く
 * ・同じ名前（大文字・小文字の違いは同じとみなす）の2つ目以降は取り除く
 * ・色が「#」＋6けたでなければ、初期の色にする
 */
function normalizeSubjects(subjectList) {
  if (!Array.isArray(subjectList)) {
    return null;
  }
  const usedNames = new Set(); // Set：同じものを1つしか入れられない入れ物
  return subjectList
    .filter((subject) => subject && typeof subject.name === "string" && subject.name.trim())
    .map((subject) => ({
      id: String(subject.id || makeId()),
      name: subject.name.trim().slice(0, 40),
      color: /^#[0-9a-f]{6}$/i.test(subject.color) ? subject.color : "#6c9895"
    }))
    .filter((subject) => {
      const key = subject.name.toLowerCase();
      if (usedNames.has(key)) {
        return false;
      }
      usedNames.add(key);
      return true;
    });
}

/**
 * 設定を保存します（テーマは、ページを開いた瞬間に使いたいので別にも保存します）。
 */
function saveSettings() {
  saveJson(settingsStorageKey, settings);
  localStorage.setItem(themeStorageKey, settings.theme);
}

// =============================================================
// 学習記録
// =============================================================
// 1件の記録の形：{ id, date: "2026-11-28", subject: "Java", minutes: 30, memo: "", createdAt: 時刻 }

let records = loadJson(storageKey, []);
if (!Array.isArray(records)) {
  records = [];
}
// 形がおかしい記録（日付・科目・分数がない）は使いません。
records = records.filter((record) => (
  record
  && typeof record.date === "string"
  && typeof record.subject === "string"
  && Number.isFinite(record.minutes)
));

// 科目の一覧をまだ保存していないときは、これまでの記録に出てくる科目も一覧に加えます。
// （前の版では科目を自由に入力できたので、その科目も選べるようにするため）
if (!subjectsWereSaved) {
  records.forEach((record) => {
    const exists = settings.subjects.some((subject) => subject.name.toLowerCase() === record.subject.toLowerCase());
    if (!exists) {
      settings.subjects.push({ id: makeId(), name: record.subject, color: "#8a9a97" });
    }
  });
}

/**
 * 学習記録を保存します。
 */
function saveRecords() {
  saveJson(storageKey, records);
}

/**
 * その日に勉強した合計の分数を返します。
 * filter：その日の記録だけを取り出す → reduce：分数を足し合わせる
 */
function getDayMinutes(dateText) {
  return records
    .filter((record) => record.date === dateText)
    .reduce((total, record) => total + record.minutes, 0);
}

/**
 * 科目の名前から、設定した色を探します。見つからないときは null を返します。
 */
function getSubjectColor(subjectName) {
  const subject = settings.subjects.find((item) => item.name.toLowerCase() === subjectName.toLowerCase());
  return subject ? subject.color : null;
}

/**
 * 週の始まりの曜日の番号を返します（日曜 = 0、月曜 = 1）。
 * JavaScript の getDay() は、日曜 = 0、月曜 = 1 … 土曜 = 6 です。
 */
function getWeekStartDay() {
  return settings.weekStart === "sunday" ? 0 : 1;
}

/**
 * その日を含む週の、始まりの日（月曜日 または 日曜日）を "2026-11-23" の形で返します。
 */
function getWeekStartText(date = new Date()) {
  const weekStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  // 週の始まりから何日たっているか（+7 して % 7 するのは、マイナスにならないようにするため）
  const daysSinceStart = (weekStart.getDay() - getWeekStartDay() + 7) % 7;
  weekStart.setDate(weekStart.getDate() - daysSinceStart);
  return toDateText(weekStart);
}

// =============================================================
// 目標（週の日数・試験日）と ToDo
// =============================================================

// weeklyDays：1週間に何日勉強するか（時間ではなく日数の目標）
let goals = { weeklyDays: 3, examName: "", examDate: "", ...loadJson(goalStorageKey, {}) };
normalizeGoals();

/**
 * 目標の形をそろえます。前の版の「週◯時間（weeklyHours）」は使わず、日数の目標にします。
 */
function normalizeGoals() {
  const days = Math.round(Number(goals.weeklyDays));
  goals.weeklyDays = Number.isFinite(days) ? Math.min(7, Math.max(1, days)) : 3;
  goals.examName = typeof goals.examName === "string" ? goals.examName : "";
  goals.examDate = typeof goals.examDate === "string" ? goals.examDate : "";
  delete goals.weeklyHours;
}

/**
 * 目標を保存します。
 */
function saveGoals() {
  saveJson(goalStorageKey, goals);
}

// 1件の ToDo の形：{ id, text: "単語テスト", done: false }
let todos = loadJson(todoStorageKey, []);
todos = Array.isArray(todos) ? todos.filter((todo) => todo && typeof todo.text === "string") : [];

/**
 * ToDo を保存します。
 */
function saveTodos() {
  saveJson(todoStorageKey, todos);
}
