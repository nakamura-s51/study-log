// =============================================================
// timer.js：画面のタイマー（まずは5分 / 時間で知らせる）
// -------------------------------------------------------------
// このアプリで一番大事な機能です。考え方は次の3つです。
//   ① 始めるハードルを下げる：科目を選ばずに、ボタン1つですぐ始める
//   ② 勉強の流れを止めない ：知らせる時間（5分など）になっても止めず、音とメッセージだけで知らせる
//   ③ 記録はあとで      ：終わってから科目（前回の科目が選ばれている）とメモを入れて記録する
//
// 【状態（phase）】タイマーは、次のどれかの状態にあります。
//   null（なし）… 始める前
//   "running"   … 計測中（知らせる時間までは残り時間、そのあとは合計時間を表示）
//   "picking"   … 科目とメモを入れて記録する
//   "break"     … 休憩中（「時間で知らせる」のときだけ）
// 状態は localStorage に保存するので、ページを閉じても、開き直すと続きから表示できます。
// =============================================================

const quickMinutes = 5; // 「まずは5分」の分数

// ----- タイマーのカードの部品 -----
const timerCard = document.getElementById("quickStart");
const timerTitle = document.getElementById("quickStartTitle");
const timerMessage = document.getElementById("quickStartMessage");
const timerDisplay = document.getElementById("quickStartDisplay");
const timerStartButton = document.getElementById("quickStartButton");
const timerFinishButton = document.getElementById("quickFinishButton");
// 記録するときの部品
const subjectPicker = document.getElementById("quickSubjectPicker");
const subjectPickerList = document.getElementById("quickSubjectList");
const pickerMemoInput = document.getElementById("quickMemoInput");
const pickerSaveButton = document.getElementById("quickSaveButton");
const pickerDiscardButton = document.getElementById("quickDiscardButton");

// 今のタイマーの状態（上の「状態」の説明を参照）と、表示を更新するための setInterval の番号
let activeTimer = loadJson(quickStorageKey, null);
let timerIntervalId = null;
// 記録するときに選んでいる科目
let selectedSubject = "";

// ほめる言葉です。毎回同じにならないよう、この中からランダムに選びます。
const doneMessages = [
  "5分できました 🎉",
  "5分達成！ 始められたのがすごい ✨",
  "ナイス！ 最初の一歩をふみ出せました 👏",
  "5分クリア！ その調子です 🌱"
];
const savedMessages = [
  "よくがんばりました！",
  "今日の自分をほめてあげましょう 🌸",
  "小さな積み重ねが力になります 💪",
  "また明日も5分から始めましょう 😊"
];

// 前の版のタイマーで計測中だったら、新しいタイマーに引き継ぎます（知らせる時間は、もう過ぎた扱い）。
const oldTimer = loadJson(timerStorageKey, null);
if (!activeTimer && oldTimer && Number.isFinite(oldTimer.startedAt) && oldTimer.phase !== "break") {
  activeTimer = {
    phase: "running",
    startedAt: oldTimer.phaseStartedAt || oldTimer.startedAt,
    date: oldTimer.date || todayText,
    notifyMinutes: 0,
    notified: true,
    subject: oldTimer.subject,
    memo: oldTimer.memo || ""
  };
}
localStorage.removeItem(timerStorageKey);

// =============================================================
// 状態の保存と、時間の計算
// =============================================================

/**
 * タイマーの状態を保存します（null のときは消します）。
 */
function saveActiveTimer() {
  if (activeTimer) {
    saveJson(quickStorageKey, activeTimer);
  } else {
    localStorage.removeItem(quickStorageKey);
  }
}

/**
 * 今の設定で、何分たったら知らせるかを返します。
 */
function getNotifyMinutes() {
  return settings.cardTimer === "alarm" ? settings.focusMinutes : quickMinutes;
}

/**
 * 始めてから何秒たったかを返します。
 * 記録する画面では、止めた時刻（stoppedAt）で計算するので、数字が増えません。
 * Date.now() は「今の時刻」をミリ秒（1000分の1秒）で表した数です。
 */
function getElapsedSeconds() {
  const endAt = activeTimer.stoppedAt || Date.now();
  return Math.max(0, Math.floor((endAt - activeTimer.startedAt) / 1000));
}

/**
 * 記録する分数です（四捨五入、最低1分）。
 */
function getElapsedMinutes() {
  return Math.max(1, Math.round(getElapsedSeconds() / 60));
}

/**
 * 前回記録した科目を返します（記録がなければ、設定の一番上の科目）。
 * 毎回同じ科目を勉強する人が、「記録する」を押すだけで済むようにするためです。
 */
function getLastSubject() {
  const latest = [...records].sort((first, second) => (second.createdAt || 0) - (first.createdAt || 0))[0];
  if (latest && settings.subjects.some((subject) => subject.name === latest.subject)) {
    return latest.subject;
  }
  return settings.subjects[0] ? settings.subjects[0].name : "";
}

// =============================================================
// 表示
// =============================================================

/**
 * 今の状態に合わせて、カード全体の表示を切り替えます。
 * data-phase を付けると、style.css で状態ごとに色を変えられます（例：知らせたあとは金色）。
 */
function renderTimerCard() {
  const phase = activeTimer ? activeTimer.phase : null;
  timerCard.dataset.phase = phase === "running" && activeTimer.notified ? "notified" : (phase || "idle");

  // hidden = true で見えなくなります。状態ごとに、出すボタンを切り替えます。
  timerStartButton.hidden = phase !== null;
  timerFinishButton.hidden = phase !== "running" && phase !== "break";
  timerDisplay.hidden = phase === null || phase === "picking";
  subjectPicker.hidden = phase !== "picking";

  if (phase === null) {
    renderIdle();
  } else if (phase === "running") {
    renderRunning();
  } else if (phase === "break") {
    renderBreak();
  } else {
    timerMessage.textContent = `${formatDuration(getElapsedMinutes())} 勉強しました。何を勉強しましたか？`;
    renderSubjectPicker();
  }
}

/**
 * 始める前：設定（まずは5分 / 時間で知らせる）に合わせて、タイトルとボタンの文字を変えます。
 */
function renderIdle() {
  if (settings.cardTimer === "alarm") {
    timerTitle.textContent = "集中タイマー";
    timerStartButton.textContent = `▶ ${settings.focusMinutes}分 集中する`;
    timerMessage.textContent = `${settings.focusMinutes}分たったら知らせます。科目は終わってから選べます`;
    return;
  }
  timerTitle.textContent = "まずは5分だけ";
  timerStartButton.textContent = "▶ 5分だけやってみる";
  timerMessage.textContent = "科目は、終わってから選べます";
}

/**
 * 計測中：知らせる時間までは残り時間（05:00 → 00:00）、そのあとは合計時間（05:01, 05:02 …）を表示します。
 * 知らせる時間になったら、1回だけ音とメッセージで知らせます。タイマーは止めません。
 */
function renderRunning() {
  const elapsed = getElapsedSeconds();
  const notifySeconds = activeTimer.notifyMinutes * 60;
  const isQuick = activeTimer.notifyMinutes === quickMinutes;
  timerFinishButton.textContent = "終了して記録する";

  if (!activeTimer.notified && elapsed >= notifySeconds) {
    // notified を true にして保存するので、ページを開き直しても、2回知らせることはありません。
    activeTimer.notified = true;
    activeTimer.doneMessage = isQuick ? pickMessage(doneMessages) : `${activeTimer.notifyMinutes}分たちました 🎉`;
    saveActiveTimer();
    playTimerSound();
    timerCard.dataset.phase = "notified";
  }

  if (!activeTimer.notified) {
    timerDisplay.textContent = formatShortClock(notifySeconds - elapsed);
    timerMessage.textContent = isQuick ? "いい調子！ まずは5分" : "集中しています";
    return;
  }

  timerDisplay.textContent = formatShortClock(elapsed);
  timerMessage.textContent = isQuick
    ? `${activeTimer.doneMessage || doneMessages[0]} このまま続けよう`
    : `${activeTimer.doneMessage || ""} 区切りのいいところで休憩しましょう`;
}

/**
 * 休憩中：残り時間を表示し、0 になったら知らせて、始める前に戻ります。
 */
function renderBreak() {
  const elapsed = Math.max(0, Math.floor((Date.now() - activeTimer.breakStartedAt) / 1000));
  const remaining = Math.max(0, activeTimer.breakMinutes * 60 - elapsed);
  timerDisplay.textContent = formatShortClock(remaining);
  timerMessage.textContent = "休憩中。体を伸ばしましょう ☕";
  timerFinishButton.textContent = "休憩を終える";
  if (remaining === 0) {
    playTimerSound();
    resetTimer("休憩おわり！ 次も気軽に始めましょう");
  }
}

/**
 * 記録するとき：科目のボタンを並べます。選んでいる科目は色を変えます。
 * role="radio" と aria-checked で、画面読み上げソフトにも「1つだけ選ぶボタン」と伝わります。
 * --subject-color：CSS の変数に科目の色を入れて、ボタンの左の線をその色にします。
 */
function renderSubjectPicker() {
  subjectPickerList.innerHTML = "";
  settings.subjects.forEach((subject) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "quick-subject";
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", String(subject.name === selectedSubject));
    button.style.setProperty("--subject-color", subject.color);
    button.textContent = subject.name;
    button.addEventListener("click", () => {
      selectedSubject = subject.name;
      renderSubjectPicker();
    });
    subjectPickerList.appendChild(button);
  });
  pickerSaveButton.disabled = !selectedSubject;
}

/**
 * 表示の更新を始めます（0.25秒ごと）。
 * setInterval(関数, ミリ秒)：決まった間隔で、何度も関数を動かします。
 * 1秒ごとだと、表示が1秒近くずれることがあるので、少し短い間隔にしています。
 */
function startTicking() {
  clearInterval(timerIntervalId);
  timerIntervalId = window.setInterval(renderTimerCard, 250);
}

/**
 * 表示の更新を止めます。
 */
function stopTicking() {
  clearInterval(timerIntervalId);
  timerIntervalId = null;
}

// =============================================================
// ボタンを押したときの動き
// =============================================================

/**
 * 「▶ 5分だけやってみる」（または「▶ 25分 集中する」）：何も選ばずに、すぐ始めます。
 */
function startTimer() {
  // iPhone は、ボタンを押したときに音の準備をしておかないと、あとで音が鳴らないため、ここで準備します。
  if (settings.soundEnabled) {
    getAudioContext();
  }
  activeTimer = {
    phase: "running",
    startedAt: Date.now(),
    date: toDateText(new Date()),
    notifyMinutes: getNotifyMinutes(),
    notified: false
  };
  saveActiveTimer();
  renderTimerCard();
  startTicking();
}

/**
 * 「終了して記録する」：時間を止めて、科目を選ぶ画面にします（前回の科目を最初から選んでおく）。
 * 休憩中は、このボタンが「休憩を終える」になります。
 */
function finishTimer() {
  if (activeTimer.phase === "break") {
    resetTimer("休憩を終えました。次も気軽に始めましょう");
    return;
  }
  stopTicking();
  activeTimer.stoppedAt = Date.now();
  activeTimer.phase = "picking";
  saveActiveTimer();
  selectedSubject = activeTimer.subject || getLastSubject();
  pickerMemoInput.value = activeTimer.memo || "";
  renderTimerCard();
}

/**
 * 「記録する」：選んだ科目とメモで、学習記録として保存します。
 * 「時間で知らせる」のときは、続けて休憩の時間を数えます。
 */
function saveTimerRecord() {
  if (!selectedSubject) {
    return;
  }
  const minutes = getElapsedMinutes();
  const subject = selectedSubject;
  records.push({
    id: makeId(),
    date: activeTimer.date,
    subject,
    minutes,
    memo: pickerMemoInput.value.trim(),
    createdAt: Date.now()
  });
  saveRecords();
  renderAll();
  pickerMemoInput.value = "";
  const savedMessage = `${subject}を${formatDuration(minutes)}記録しました。${pickMessage(savedMessages)}`;

  if (settings.cardTimer === "alarm") {
    activeTimer = { phase: "break", breakStartedAt: Date.now(), breakMinutes: settings.breakMinutes };
    saveActiveTimer();
    renderTimerCard();
    startTicking();
    formMessage.textContent = savedMessage;
    return;
  }
  resetTimer(savedMessage);
}

/**
 * タイマーを「始める前」に戻して、メッセージを表示します。
 */
function resetTimer(message) {
  stopTicking();
  activeTimer = null;
  saveActiveTimer();
  renderTimerCard();
  if (message) {
    timerMessage.textContent = message;
  }
}

timerStartButton.addEventListener("click", startTimer);
timerFinishButton.addEventListener("click", finishTimer);
pickerSaveButton.addEventListener("click", saveTimerRecord);
// 「記録しないで閉じる」
pickerDiscardButton.addEventListener("click", () => {
  pickerMemoInput.value = "";
  resetTimer();
});

// 記録する画面で書いたメモは、ページを開き直しても消えないよう、書くたびに保存します。
pickerMemoInput.addEventListener("input", () => {
  if (activeTimer && activeTimer.phase === "picking") {
    activeTimer.memo = pickerMemoInput.value;
    saveActiveTimer();
  }
});

/**
 * ページを開いたときに、保存していた状態から続きを表示します（main.js から呼びます）。
 */
function restoreTimer() {
  if (activeTimer && activeTimer.phase === "picking") {
    selectedSubject = activeTimer.subject || getLastSubject();
    pickerMemoInput.value = activeTimer.memo || "";
  }
  renderTimerCard();
  if (activeTimer && (activeTimer.phase === "running" || activeTimer.phase === "break")) {
    startTicking();
  }
}

// =============================================================
// 音
// =============================================================

// 音を鳴らすための部品（AudioContext）は、1つだけ作って使い回します。
let sharedAudioContext = null;

/**
 * 音を鳴らす部品を返します（なければ作ります）。
 * 古い Safari では名前が webkitAudioContext なので、どちらかある方を使います。
 */
function getAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    return null;
  }
  if (!sharedAudioContext) {
    sharedAudioContext = new AudioContextClass();
  }
  if (sharedAudioContext.state === "suspended") {
    sharedAudioContext.resume();
  }
  return sharedAudioContext;
}

/**
 * 「ピッ、ピッ、ピッ」と3回、短い音を鳴らします（設定で音がオンのときだけ）。
 * 音のファイルを使わずに、ブラウザの中で音を作っています。
 *   oscillator（発振器）：決まった高さ（880Hz）の音を出す
 *   gain（音量）        ：すっと大きくして、すっと小さくする（プツッという音を防ぐ）
 * スマホでは、ふるえ（vibrate）でも知らせます。
 */
function playTimerSound() {
  if (!settings.soundEnabled) {
    return;
  }
  const audioContext = getAudioContext();
  if (!audioContext) {
    return;
  }

  [0, 0.5, 1].forEach((delay) => {
    const startAt = audioContext.currentTime + delay;
    const oscillator = audioContext.createOscillator();
    const volume = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 880;
    volume.gain.setValueAtTime(0.0001, startAt);
    volume.gain.exponentialRampToValueAtTime(0.2, startAt + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.3);
    oscillator.connect(volume);
    volume.connect(audioContext.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + 0.32);
  });
  if (navigator.vibrate) {
    navigator.vibrate([200, 100, 200]);
  }
}
