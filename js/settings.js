// =============================================================
// settings.js：設定画面（テーマ・文字の大きさ・タイマー・目標・科目）
// -------------------------------------------------------------
// 「⚙ 設定」で開くダイアログの動きをまとめています。
// 設定画面で変えた内容は、「設定を保存」を押すまで本物の設定には反映しません。
// （保存しないで閉じたら、元に戻すため）
// =============================================================

// ----- 設定画面の部品を、HTML から取り出しておきます -----
// document.getElementById("id名")：HTML の id="..." が付いた部品を1つ取り出します。
const settingsDialog = document.getElementById("settingsDialog");
const settingsForm = document.getElementById("settingsForm");
const openSettingsButton = document.getElementById("openSettingsButton");
const closeSettingsButton = document.getElementById("closeSettingsButton");
const settingsMessage = document.getElementById("settingsMessage");

// 見た目
const themeSelect = document.getElementById("themeSelect");
const textSizeSelect = document.getElementById("textSizeSelect");

// タイマー
const cardTimerQuickInput = document.getElementById("cardTimerQuick");
const cardTimerAlarmInput = document.getElementById("cardTimerAlarm");
const focusMinutesInput = document.getElementById("focusMinutesInput");
const breakMinutesInput = document.getElementById("breakMinutesInput");
const timerSoundInput = document.getElementById("timerSoundInput");

// 学習（目標・試験日）
const settingsWeeklyGoalInput = document.getElementById("settingsWeeklyGoalInput");
const weekStartSelect = document.getElementById("weekStartSelect");
const settingsExamNameInput = document.getElementById("settingsExamNameInput");
const settingsExamDateInput = document.getElementById("settingsExamDateInput");

// 科目
const subjectSettingsList = document.getElementById("subjectSettingsList");
const newSubjectColor = document.getElementById("newSubjectColor");
const newSubjectName = document.getElementById("newSubjectName");
const addSubjectButton = document.getElementById("addSubjectButton");
const subjectMessage = document.getElementById("subjectMessage");

// 設定画面で編集中の科目一覧です。「設定を保存」を押すまでは、本物の一覧（settings.subjects）を変えません。
let draftSubjects = [];

// =============================================================
// 見た目（テーマ・文字の大きさ）
// =============================================================

/**
 * テーマを画面に反映します。
 * <html data-theme="night"> のように、HTML に印を付けると、
 * style.css の html[data-theme="night"] { ... } の色が使われます。
 * "system" のときは、パソコンやスマホの「ダークモード」の設定に合わせます。
 */
function applyTheme(themeName) {
  const allowedThemes = ["ocean", "sage", "night", "system"];
  const theme = allowedThemes.includes(themeName) ? themeName : "ocean";
  const actualTheme = theme === "system"
    ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "night" : "ocean")
    : theme;
  document.documentElement.dataset.theme = actualTheme;
  themeSelect.value = theme;
}

/**
 * 文字の大きさを画面に反映します（テーマと同じく、HTML に印を付けます）。
 */
function applyTextSize(size) {
  const allowedSizes = ["small", "medium", "large"];
  const textSize = allowedSizes.includes(size) ? size : "medium";
  document.documentElement.dataset.textSize = textSize;
  textSizeSelect.value = textSize;
}

// 設定画面でテーマを選んだら、保存する前でも、すぐ見た目を変えて試せるようにします。
themeSelect.addEventListener("change", () => {
  applyTheme(themeSelect.value);
});

// 「スマホに合わせる」を選んでいるときは、端末のダークモードが切り替わったら合わせます。
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (themeSelect.value === "system") {
    applyTheme("system");
  }
});

// =============================================================
// 設定画面に、今の設定を入れる
// =============================================================

/**
 * タイマーの設定（画面のタイマーの種類・集中時間・休憩時間・音）を入力欄に入れます。
 */
function fillTimerSettings() {
  cardTimerQuickInput.checked = settings.cardTimer !== "alarm";
  cardTimerAlarmInput.checked = settings.cardTimer === "alarm";
  focusMinutesInput.value = String(settings.focusMinutes);
  breakMinutesInput.value = String(settings.breakMinutes);
  timerSoundInput.checked = settings.soundEnabled;
}

/**
 * 学習の設定（週の目標・週の始まり・試験日・科目）を入力欄に入れます。
 * 科目は、編集用のコピー（draftSubjects）を作ってから並べます。
 */
function fillStudySettings() {
  settingsWeeklyGoalInput.value = String(goals.weeklyDays);
  weekStartSelect.value = settings.weekStart;
  settingsExamNameInput.value = goals.examName || "";
  settingsExamDateInput.value = goals.examDate || "";
  // map で1つずつコピーします（{ ...subject }）。元の settings.subjects を直接変えないためです。
  draftSubjects = settings.subjects.map((subject) => ({ ...subject }));
  subjectMessage.textContent = "";
  newSubjectName.value = "";
  renderSubjectSettings();
}

/**
 * 設定画面を開きます。focusTarget を渡すと、その入力欄にカーソルを置きます。
 */
function openSettings(focusTarget) {
  fillTimerSettings();
  fillStudySettings();
  settingsDialog.showModal(); // showModal：<dialog> を、ほかを押せない状態で開きます
  if (focusTarget) {
    focusTarget.focus();
  }
}

// =============================================================
// 科目の編集
// =============================================================

/**
 * 設定画面に、科目の一覧（色・名前・削除ボタン）を並べます。
 * document.createElement で部品を作り、append で組み立てて、一覧に入れます。
 */
function renderSubjectSettings() {
  subjectSettingsList.innerHTML = ""; // いったん空にしてから作り直します
  draftSubjects.forEach((subject) => {
    const item = document.createElement("li");
    item.className = "subject-settings-item";

    // 色を選ぶ部品
    const colorInput = document.createElement("input");
    colorInput.type = "color";
    colorInput.value = subject.color;
    colorInput.setAttribute("aria-label", `${subject.name}の色`);
    colorInput.addEventListener("input", () => {
      subject.color = colorInput.value;
    });

    // 名前の入力欄
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.maxLength = 40;
    nameInput.value = subject.name;
    nameInput.setAttribute("aria-label", "科目の名前");
    nameInput.addEventListener("input", () => {
      subject.name = nameInput.value;
    });

    // 削除ボタン（一覧から外すだけで、これまでの記録は消しません）
    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "secondary-button subject-remove-button";
    removeButton.textContent = "削除";
    removeButton.setAttribute("aria-label", `${subject.name}を一覧から削除`);
    removeButton.addEventListener("click", () => {
      draftSubjects = draftSubjects.filter((itemToKeep) => itemToKeep.id !== subject.id);
      subjectMessage.textContent = "一覧から外しました（これまでの記録は消えません）";
      renderSubjectSettings();
    });

    item.append(colorInput, nameInput, removeButton);
    subjectSettingsList.appendChild(item);
  });
}

// 「追加」ボタンで、新しい科目を一覧に加えます。
addSubjectButton.addEventListener("click", () => {
  const name = newSubjectName.value.trim();
  if (!name) {
    subjectMessage.textContent = "科目の名前を入力してください";
    newSubjectName.focus();
    return;
  }
  if (draftSubjects.some((subject) => subject.name.trim().toLowerCase() === name.toLowerCase())) {
    subjectMessage.textContent = "同じ名前の科目がすでにあります";
    return;
  }
  draftSubjects.push({ id: makeId(), name, color: newSubjectColor.value });
  newSubjectName.value = "";
  subjectMessage.textContent = `「${name}」を追加しました（保存すると反映されます）`;
  renderSubjectSettings();
});

// 科目の名前の入力欄で Enter を押したときは、設定全体の保存ではなく「追加」にします。
newSubjectName.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault(); // フォームが送信される（設定が保存される）のを止めます
    addSubjectButton.click();
  }
});

// =============================================================
// 開く・閉じる・保存する
// =============================================================

openSettingsButton.addEventListener("click", () => openSettings());
closeSettingsButton.addEventListener("click", () => settingsDialog.close());

// ダイアログの外側（うす暗いところ）を押したら閉じます。
settingsDialog.addEventListener("click", (event) => {
  if (event.target === settingsDialog) {
    settingsDialog.close();
  }
});

// 保存せずに閉じた場合は、試しに変えた見た目（テーマ・文字の大きさ）を元に戻します。
settingsDialog.addEventListener("close", () => {
  fillTimerSettings();
  applyTheme(settings.theme);
  applyTextSize(settings.textSize);
});

// 「設定を保存」：入力欄の内容を本物の設定にして、保存して、画面に反映します。
settingsForm.addEventListener("submit", (event) => {
  event.preventDefault(); // フォーム送信でページが読み込み直されるのを止めます

  // ① 科目の名前が空っぽ・重なっていないかを確かめます。
  const subjectNames = draftSubjects.map((subject) => subject.name.trim());
  if (subjectNames.some((name) => !name)) {
    subjectMessage.textContent = "名前が空っぽの科目があります";
    return;
  }
  const lowerNames = subjectNames.map((name) => name.toLowerCase());
  if (new Set(lowerNames).size !== lowerNames.length) {
    subjectMessage.textContent = "同じ名前の科目が2つあります";
    return;
  }

  // ② 名前を変えた科目は、これまでの記録の科目名も新しい名前に変えます。
  let recordsChanged = false;
  draftSubjects.forEach((subject) => {
    const before = settings.subjects.find((oldSubject) => oldSubject.id === subject.id);
    const newName = subject.name.trim();
    if (before && before.name !== newName) {
      records.forEach((record) => {
        if (record.subject === before.name) {
          record.subject = newName;
          recordsChanged = true;
        }
      });
    }
  });
  if (recordsChanged) {
    saveRecords();
  }

  // ③ 設定を入れかえて、形をそろえて、保存します。
  settings = {
    focusMinutes: Number(focusMinutesInput.value),
    breakMinutes: Number(breakMinutesInput.value),
    soundEnabled: timerSoundInput.checked,
    theme: themeSelect.value,
    textSize: textSizeSelect.value,
    weekStart: weekStartSelect.value,
    cardTimer: cardTimerAlarmInput.checked ? "alarm" : "quick",
    subjects: draftSubjects.map((subject) => ({ ...subject, name: subject.name.trim() }))
  };
  normalizeSettings();
  saveSettings();

  // ④ 週の目標と試験日も保存します。
  goals = {
    weeklyDays: Number(settingsWeeklyGoalInput.value),
    examName: settingsExamNameInput.value.trim(),
    examDate: settingsExamDateInput.value
  };
  normalizeGoals();
  saveGoals();

  // ⑤ 画面に反映します（renderAll などは、あとのファイルで作る関数です）。
  applyTheme(settings.theme);
  applyTextSize(settings.textSize);
  renderSubjectOptions();
  renderAll();
  renderTimerCard();
  settingsMessage.textContent = "設定を保存しました";
  settingsDialog.close();
});
