// =============================================================
// dashboard.js：「見る」ための表示（今日・今週・連続記録、グラフ、カレンダー、試験日）
// -------------------------------------------------------------
// 記録（records）から数字を計算して、画面に表示する関数をまとめています。
// ここの関数はデータを変えません。表示するだけです。
// =============================================================

const weekdayNames = ["日", "月", "火", "水", "木", "金", "土"];

// 今カレンダーに表示している月（1日）。「‹」「›」で前の月・次の月に切り替えます。
const shownMonth = new Date();
shownMonth.setDate(1);

// =============================================================
// 一番上の3つ：今日・今週・連続記録
// =============================================================

/**
 * 今日：勉強した時間と、「今日の一歩（5分）」ができたかを表示します。
 * classList.toggle("is-done", true / false)：条件に合わせて、CSS の印を付けたり外したりします。
 */
function renderToday() {
  const todayMinutes = getDayMinutes(todayText);
  const stepDone = todayMinutes >= habitStepMinutes;
  document.getElementById("todayTotal").textContent = formatDuration(todayMinutes);
  document.getElementById("todayCard").classList.toggle("is-done", stepDone);
  document.getElementById("todayStepText").textContent = stepDone
    ? "✓ 今日の一歩 クリア"
    : "今日はまだ。5分だけやってみよう";
}

/**
 * 今週：曜日ごとに、5分以上勉強した日を ● で表示し、目標の日数と比べます。
 * 「時間」ではなく「日数」で数えるのは、5分でも1日と数えて、習慣が続いている実感を持てるようにするためです。
 */
function renderWeekDots() {
  const weekDots = document.getElementById("weekDots");
  const [startYear, startMonth, startDay] = getWeekStartText().split("-").map(Number);
  let doneDays = 0;
  weekDots.innerHTML = "";

  for (let offset = 0; offset < 7; offset += 1) {
    // 週の始まりの日から offset 日後（Date は 32日 などを入れても、次の月に自動で直してくれます）
    const date = new Date(startYear, startMonth - 1, startDay + offset);
    const dateText = toDateText(date);
    const done = getDayMinutes(dateText) >= habitStepMinutes;
    if (done) {
      doneDays += 1;
    }

    const item = document.createElement("li");
    item.className = "week-dot";
    item.classList.toggle("is-done", done); // 勉強した日：塗りつぶす
    item.classList.toggle("is-today", dateText === todayText); // 今日：太い枠
    item.classList.toggle("is-future", dateText > todayText); // これからの日：うすく
    item.textContent = weekdayNames[date.getDay()];
    item.setAttribute("aria-label", `${weekdayNames[date.getDay()]}曜日、${done ? "勉強した" : "まだ"}`);
    weekDots.appendChild(item);
  }

  document.getElementById("weekRangeLabel").textContent = settings.weekStart === "sunday" ? "日曜から" : "月曜から";
  const goalDays = goals.weeklyDays;
  document.getElementById("weekCard").classList.toggle("is-done", doneDays >= goalDays);
  document.getElementById("weekDaysText").textContent = doneDays >= goalDays
    ? `${doneDays}日 / 週${goalDays}日　今週の目標クリア 🎉`
    : `${doneDays}日 / 週${goalDays}日　あと${goalDays - doneDays}日`;
}

/**
 * 連続記録：今日から1日ずつさかのぼって、記録がある日が何日続いているかを数えます。
 * 今日まだ勉強していないときは、昨日から数えます（朝に開いて「0日」になると悲しいため）。
 */
function renderStreak() {
  const studyDates = new Set(records.map((record) => record.date));
  const checkDate = new Date();
  if (!studyDates.has(todayText)) {
    checkDate.setDate(checkDate.getDate() - 1);
  }

  let streak = 0;
  while (studyDates.has(toDateText(checkDate))) {
    streak += 1;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  document.getElementById("streakValue").textContent = `🔥 ${streak}日`;
  // 途切れたときも責めない言葉にして、また始めやすくします。
  document.getElementById("streakMessage").textContent = streak > 0
    ? `${streak}日連続で勉強中！`
    : "今日の5分で、また始めよう";
}

// =============================================================
// 学習状況：科目ごとのグラフ・カレンダー
// =============================================================

/**
 * 科目ごとの学習時間を合計して、横向きの棒グラフにします（多い順）。
 * Map：「科目名 → 合計の分数」のように、名前と値を組にして入れる入れ物です。
 */
function renderSubjectChart() {
  const subjectChart = document.getElementById("subjectChart");
  const empty = document.getElementById("subjectChartEmpty");
  const totals = new Map();
  records.forEach((record) => {
    totals.set(record.subject, (totals.get(record.subject) || 0) + record.minutes);
  });
  // 合計の多い順に並べます（[科目名, 分数] の組の配列）
  const subjects = [...totals.entries()].sort((first, second) => second[1] - first[1]);
  subjectChart.innerHTML = "";
  empty.hidden = subjects.length > 0;
  if (subjects.length === 0) {
    return;
  }

  // 一番多い科目の棒を 100% として、ほかの棒の長さを決めます。
  const maximumMinutes = subjects[0][1];
  subjects.forEach(([subjectName, minutes]) => {
    const color = getSubjectColor(subjectName);
    const row = document.createElement("div");
    row.className = "subject-row";

    // 上の行：「● 科目名　1時間30分」
    const label = document.createElement("div");
    label.className = "subject-row-label";
    const name = document.createElement("strong");
    if (color) {
      const dot = document.createElement("span");
      dot.className = "subject-dot";
      dot.style.background = color;
      name.appendChild(dot);
    }
    name.append(subjectName);
    const duration = document.createElement("span");
    duration.textContent = formatDuration(minutes);
    label.append(name, duration);

    // 下の行：棒（role="progressbar" は、画面読み上げソフトに「進み具合の棒」と伝えるため）
    const track = document.createElement("div");
    track.className = "subject-track";
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", `${subjectName}の学習時間`);
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", String(maximumMinutes));
    track.setAttribute("aria-valuenow", String(minutes));
    const bar = document.createElement("span");
    bar.className = "subject-bar";
    bar.style.width = `${(minutes / maximumMinutes) * 100}%`;
    if (color) {
      bar.style.background = color;
    }
    track.appendChild(bar);

    row.append(label, track);
    subjectChart.appendChild(row);
  });
}

/**
 * カレンダーの曜日の見出し（日 月 火 …）を、週の始まりに合わせて並べます。
 */
function renderWeekdayRow() {
  const weekdayRow = document.getElementById("weekdayRow");
  weekdayRow.innerHTML = "";
  for (let index = 0; index < 7; index += 1) {
    const name = document.createElement("span");
    name.textContent = weekdayNames[(getWeekStartDay() + index) % 7];
    weekdayRow.appendChild(name);
  }
}

/**
 * 月のカレンダーを作ります。勉強した日は、時間の長さに合わせて色をこくします。
 * 見ている月の合計も、見出しの下に表示します。
 */
function renderCalendar() {
  const calendarGrid = document.getElementById("calendarGrid");
  const year = shownMonth.getFullYear();
  const month = shownMonth.getMonth();
  renderWeekdayRow();

  document.getElementById("calendarMonthLabel").textContent = new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "long"
  }).format(shownMonth);

  // 見ている月の合計（前の月・次の月に切り替えると、その月の合計になります）
  const monthText = `${year}-${String(month + 1).padStart(2, "0")}`;
  const monthMinutes = records
    .filter((record) => record.date.startsWith(monthText))
    .reduce((total, record) => total + record.minutes, 0);
  document.getElementById("calendarMonthTotal").textContent = `この月の合計 ${formatDuration(monthMinutes)}`;

  calendarGrid.innerHTML = "";

  // 1日の前に空けるマスの数（例：1日が水曜で、週が月曜始まりなら 2マス空ける）
  const firstWeekday = (new Date(year, month, 1).getDay() - getWeekStartDay() + 7) % 7;
  for (let blank = 0; blank < firstWeekday; blank += 1) {
    const emptyDay = document.createElement("span");
    emptyDay.className = "calendar-empty";
    calendarGrid.appendChild(emptyDay);
  }

  // new Date(年, 月 + 1, 0)：次の月の「0日」＝ この月の最後の日。月の日数がわかります。
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateText = toDateText(new Date(year, month, day));
    const minutes = getDayMinutes(dateText);
    const dayButton = document.createElement("button");
    dayButton.type = "button";
    dayButton.className = "calendar-day";
    dayButton.setAttribute("aria-label", `${dateText}${minutes ? `、学習時間${formatDuration(minutes)}` : "、学習記録なし"}`);

    // 勉強した時間で、色のこさを3段階に分けます。
    if (minutes > 0) {
      dayButton.classList.add("has-study");
      dayButton.title = formatDuration(minutes);
      if (minutes >= 180) {
        dayButton.classList.add("study-high");
      } else if (minutes >= 60) {
        dayButton.classList.add("study-medium");
      }
    }

    const dayNumber = document.createElement("span");
    dayNumber.className = "calendar-day-number";
    dayNumber.textContent = String(day);
    dayButton.appendChild(dayNumber);

    if (minutes > 0) {
      const duration = document.createElement("span");
      duration.className = "calendar-day-duration";
      duration.textContent = formatDuration(minutes);
      dayButton.appendChild(duration);
    }

    if (dateText > todayText) {
      // これからの日は押せないようにします。
      dayButton.disabled = true;
    } else {
      // 日を押すと、「手で記録する」の日付にその日を入れます（あとから書き足すときに便利）。
      dayButton.addEventListener("click", () => openManualEntryFor(dateText));
    }
    calendarGrid.appendChild(dayButton);
  }
}

// 「‹」「›」で、表示する月を切り替えます。
document.getElementById("previousMonth").addEventListener("click", () => {
  shownMonth.setMonth(shownMonth.getMonth() - 1);
  renderCalendar();
});
document.getElementById("nextMonth").addEventListener("click", () => {
  shownMonth.setMonth(shownMonth.getMonth() + 1);
  renderCalendar();
});

// =============================================================
// 試験日
// =============================================================

/**
 * 試験日までの日数を表示します。
 * Date.UTC で「時刻のない日付」どうしを引き算すると、時差やサマータイムの影響を受けずに日数を数えられます。
 * 86400000 は、1日のミリ秒（24時間 × 60分 × 60秒 × 1000）です。
 */
function renderExamCountdown() {
  const countdown = document.getElementById("examCountdown");
  if (!goals.examDate) {
    countdown.textContent = "試験日を設定すると、ここでカウントダウンします";
    return;
  }

  const today = new Date();
  const [examYear, examMonth, examDay] = goals.examDate.split("-").map(Number);
  const examUtc = Date.UTC(examYear, examMonth - 1, examDay);
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const daysLeft = Math.round((examUtc - todayUtc) / 86400000);
  const examName = goals.examName.trim() || "試験";
  const examLabel = examName.endsWith("試験") ? examName : `${examName}試験`;

  if (daysLeft > 0) {
    countdown.textContent = `${examLabel}まであと ${daysLeft} 日`;
  } else if (daysLeft === 0) {
    countdown.textContent = `${examLabel}は今日です！`;
  } else {
    countdown.textContent = `${examLabel}から ${Math.abs(daysLeft)} 日経過しました`;
  }
}

// 「目標・試験日を変更する」ボタンで、設定画面を開いて、週の目標の入力欄にカーソルを置きます。
document.getElementById("openGoalSettingsButton").addEventListener("click", () => {
  openSettings(settingsWeeklyGoalInput);
});

// =============================================================
// ブロックの並び順（↑ ↓ ボタン）
// =============================================================
// 「記録」「学習状況」「目標・ToDo」「一覧」の大きなブロックは、好きな順番に並べかえられます。

/**
 * 大きなブロックを、画面に並んでいる順で返します。
 * data-dashboard-block="..." が付いた部品が、並べかえできるブロックです。
 */
function getDashboardBlocks() {
  return [...document.querySelectorAll(".app > [data-dashboard-block]")];
}

/**
 * 保存しておいた順番に、ブロックを並べ直します（ページを開いたときに使います）。
 * appendChild は、すでにある部品に使うと「一番うしろへ移動」になります。
 */
function restoreDashboardOrder() {
  const dashboardBlocks = getDashboardBlocks();
  const blockById = new Map(dashboardBlocks.map((block) => [block.dataset.dashboardBlock, block]));
  const savedOrder = loadJson(blockOrderStorageKey, []);
  const knownIds = dashboardBlocks.map((block) => block.dataset.dashboardBlock);
  const orderedIds = [
    ...savedOrder.filter((id) => blockById.has(id)), // 保存してある順番
    ...knownIds.filter((id) => !savedOrder.includes(id)) // 新しく増えたブロックは、うしろに
  ];
  orderedIds.forEach((id) => document.querySelector(".app").appendChild(blockById.get(id)));
  updateBlockOrderButtons();
}

/**
 * 一番上のブロックの「↑」と、一番下のブロックの「↓」は、押せないようにします。
 */
function updateBlockOrderButtons() {
  const blocks = getDashboardBlocks();
  blocks.forEach((block, index) => {
    block.querySelectorAll("[data-move-direction]").forEach((button) => {
      button.disabled = button.dataset.moveDirection === "up"
        ? index === 0
        : index === blocks.length - 1;
    });
  });
}

// ↑ ↓ ボタンで、となりのブロックと入れかえて、順番を保存します。
document.querySelectorAll("[data-move-block]").forEach((button) => {
  button.addEventListener("click", () => {
    const blocks = getDashboardBlocks();
    const currentIndex = blocks.findIndex((block) => block.dataset.dashboardBlock === button.dataset.moveBlock);
    const nextIndex = currentIndex + (button.dataset.moveDirection === "up" ? -1 : 1);
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= blocks.length) {
      return;
    }

    // [a, b] = [b, a]：2つの値を入れかえる書き方です。
    [blocks[currentIndex], blocks[nextIndex]] = [blocks[nextIndex], blocks[currentIndex]];
    blocks.forEach((block) => document.querySelector(".app").appendChild(block));
    saveJson(blockOrderStorageKey, blocks.map((block) => block.dataset.dashboardBlock));
    updateBlockOrderButtons();
    blocks[nextIndex].querySelector("[data-move-direction]").focus();
  });
});
