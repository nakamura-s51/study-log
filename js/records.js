// =============================================================
// records.js：学習記録の一覧と、手で記録する欄（追加・編集・削除）
// -------------------------------------------------------------
// ふだんの記録はタイマー（timer.js）から入りますが、
// 「タイマーを押し忘れた」「昨日の分を書き足したい」ときのために、手で入力する欄もあります。
// この欄は、ふだんはたたんでおきます（<details>）。
// =============================================================

// ----- 手で記録する欄の部品 -----
const manualEntry = document.getElementById("manualEntry"); // たためる箱 <details>
const studyForm = document.getElementById("studyForm");
const dateInput = document.getElementById("dateInput");
const subjectInput = document.getElementById("subjectInput");
const durationInput = document.getElementById("durationInput");
const memoInput = document.getElementById("memoInput");
const submitButton = document.getElementById("submitButton");
const cancelEditButton = document.getElementById("cancelEditButton");
const formMessage = document.getElementById("formMessage");
const formTitle = document.getElementById("formTitle");

// ----- 記録の一覧の部品 -----
const recordList = document.getElementById("recordList");
const emptyMessage = document.getElementById("emptyMessage");

// 編集中の記録の ID です。何も編集していないときは null です。
let editingId = null;

// 科目の選択肢の一番下に出す「＋ 科目を追加・編集する」の目印（本物の科目名とぶつからない値）
const manageSubjectsValue = "__manage-subjects__";

// 日付は今日を最初の値にして、今日より後の日は選べないようにします。
dateInput.value = todayText;
dateInput.max = todayText;

// =============================================================
// 科目の選択肢
// =============================================================

/**
 * 科目の選択肢を、設定で登録した科目の一覧から作ります。
 * 一番下には「＋ 科目を追加・編集する」を置きます（選ぶと設定画面が開きます）。
 */
function renderSubjectOptions() {
  const selected = subjectInput.value;
  subjectInput.innerHTML = "";
  subjectInput.appendChild(createOption("", "科目を選んでください"));
  settings.subjects.forEach((subject) => {
    subjectInput.appendChild(createOption(subject.name, subject.name));
  });
  subjectInput.appendChild(createOption(manageSubjectsValue, "＋ 科目を追加・編集する"));

  // 選んでいた科目が一覧から消えていても、選んだままにしておきます。
  if (selected && selected !== manageSubjectsValue) {
    ensureSubjectOption(selected);
    subjectInput.value = selected;
  }
}

/**
 * 一覧にない科目（設定から外した科目など）を、選択肢に一時的に加えます。
 * 古い記録を編集するときに、その科目を選べるようにするためです。
 */
function ensureSubjectOption(subjectName) {
  const exists = [...subjectInput.options].some((option) => option.value === subjectName);
  if (!exists) {
    // insertBefore：一番下の「＋ 科目を追加・編集する」の、すぐ上に入れます。
    subjectInput.insertBefore(createOption(subjectName, subjectName), subjectInput.lastElementChild);
  }
}

// 「＋ 科目を追加・編集する」を選んだら、選んでいた科目に戻してから、設定画面を開きます。
let lastSubjectValue = "";
subjectInput.addEventListener("focus", () => {
  lastSubjectValue = subjectInput.value;
});
subjectInput.addEventListener("change", () => {
  if (subjectInput.value === manageSubjectsValue) {
    subjectInput.value = lastSubjectValue;
    openSettings(newSubjectName);
    return;
  }
  lastSubjectValue = subjectInput.value;
});

// =============================================================
// 記録の一覧
// =============================================================

/**
 * 記録の一覧を作ります（新しい日付が上。同じ日なら、あとに記録したものが上）。
 * 1件ごとに「日付・科目・メモ・時間・編集ボタン・削除ボタン」を並べます。
 */
function renderRecordList() {
  recordList.innerHTML = "";
  // [...records] でコピーしてから並べかえます（sort は元の配列の順番を変えてしまうため）。
  const sortedRecords = [...records].sort((first, second) => (
    second.date.localeCompare(first.date)
    || (second.createdAt || 0) - (first.createdAt || 0)
  ));

  emptyMessage.hidden = sortedRecords.length > 0;
  document.getElementById("recordCount").textContent = `${sortedRecords.length}件`;

  sortedRecords.forEach((record) => {
    const item = document.createElement("li");
    item.className = "study-record";

    // 左側：日付・科目・メモ
    const details = document.createElement("div");
    const topline = document.createElement("div");
    topline.className = "record-topline";

    const date = document.createElement("time");
    date.className = "record-date";
    date.dateTime = record.date;
    date.textContent = formatDate(record.date);

    const subject = document.createElement("strong");
    subject.className = "record-subject";
    // textContent に入れると、< > などもただの文字として表示されます（HTML として動かない＝安全）。
    subject.textContent = record.subject;
    topline.append(date, subject);

    const memo = document.createElement("p");
    memo.className = "record-memo";
    memo.textContent = record.memo || "メモなし";
    memo.classList.toggle("is-empty", !record.memo);
    details.append(topline, memo);

    // まん中：時間
    const duration = document.createElement("span");
    duration.className = "record-duration";
    duration.textContent = formatDuration(record.minutes);

    // 右側：編集・削除ボタン
    const actions = document.createElement("div");
    actions.className = "record-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "編集";
    editButton.setAttribute("aria-label", `${record.subject}の記録を編集`);
    editButton.addEventListener("click", () => startEditing(record));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-button";
    deleteButton.textContent = "削除";
    deleteButton.setAttribute("aria-label", `${record.subject}の記録を削除`);
    deleteButton.addEventListener("click", () => deleteRecord(record.id));
    actions.append(editButton, deleteButton);

    item.append(details, duration, actions);
    recordList.appendChild(item);
  });
}

/**
 * 記録を1件削除して、保存して、画面を作り直します。
 */
function deleteRecord(recordId) {
  records = records.filter((record) => record.id !== recordId);
  if (editingId === recordId) {
    cancelEditing();
  }
  saveRecords();
  renderAll();
  formMessage.textContent = "記録を削除しました";
}

// =============================================================
// 手で記録する欄（追加・編集）
// =============================================================

/**
 * 手で記録する欄を開いて、そこまで画面を動かします。
 */
function openManualEntry() {
  manualEntry.open = true;
  manualEntry.scrollIntoView({ behavior: "smooth", block: "start" });
}

/**
 * カレンダーの日を押したとき：その日付を入れて、手で記録する欄を開きます。
 */
function openManualEntryFor(dateText) {
  dateInput.value = dateText;
  openManualEntry();
  subjectInput.focus();
}

/**
 * 「編集」を押した記録の内容を、手で記録する欄に入れます。
 * 時間は「時間」単位で入力する欄なので、分を 60 で割って入れます（90分 → 1.5）。
 */
function startEditing(record) {
  editingId = record.id;
  dateInput.value = record.date;
  ensureSubjectOption(record.subject);
  subjectInput.value = record.subject;
  durationInput.value = String(record.minutes / 60);
  memoInput.value = record.memo || "";
  submitButton.textContent = "変更を保存";
  cancelEditButton.hidden = false;
  formMessage.textContent = "記録を編集しています";
  formTitle.textContent = "学習記録を編集";
  openManualEntry();
  subjectInput.focus();
}

/**
 * 編集をやめて、入力欄を「新しく記録する」状態に戻します。
 * clearMessage が false のときは、「学習を記録しました」などのメッセージを残します。
 */
function cancelEditing(clearMessage = true) {
  editingId = null;
  studyForm.reset();
  dateInput.value = todayText;
  submitButton.textContent = "記録を追加";
  cancelEditButton.hidden = true;
  if (clearMessage) {
    formMessage.textContent = "";
  }
  formTitle.textContent = "学習を記録";
}

cancelEditButton.addEventListener("click", () => cancelEditing());

// 「記録を追加」（編集中は「変更を保存」）：新しい記録を足すか、編集中の記録を書きかえます。
studyForm.addEventListener("submit", (event) => {
  event.preventDefault(); // フォーム送信でページが読み込み直されるのを止めます
  const recordData = {
    date: dateInput.value,
    subject: subjectInput.value.trim(),
    minutes: Math.round(Number(durationInput.value) * 60), // 時間 → 分
    memo: memoInput.value.trim()
  };

  if (editingId) {
    const record = records.find((item) => item.id === editingId);
    if (record) {
      Object.assign(record, recordData); // Object.assign：中身を上書きします
    }
    formMessage.textContent = "記録を更新しました";
  } else {
    records.push({ id: makeId(), ...recordData, createdAt: Date.now() });
    formMessage.textContent = "学習を記録しました";
  }

  saveRecords();
  renderAll();
  cancelEditing(false);
});
