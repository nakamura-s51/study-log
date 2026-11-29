// =============================================================
// main.js：ページを開いたときに、最初に動く処理
// -------------------------------------------------------------
// ほかのファイルで「関数を作る」「ボタンに動きを付ける」準備が終わったあとに、
// 一番最後に読み込んで、画面を作ります。
//
// 【ファイルの読み込み順（index.html の <script> の順番）】
//   utils.js → data.js → settings.js → dashboard.js → records.js
//   → backup.js → todo.js → timer.js → main.js
// あとのファイルは、前のファイルで作った変数や関数を使えます。
// 逆に、前のファイルの中で「すぐに」あとのファイルの関数を使うことはできません
// （ボタンを押したときなど、あとで動く処理の中なら使えます）。
// =============================================================

/**
 * 記録が変わったときに、記録を使っている表示を全部作り直します。
 * （一覧・今日・今週・連続記録・試験日・グラフ・カレンダー）
 */
function renderAll() {
  renderRecordList();
  renderToday();
  renderWeekDots();
  renderStreak();
  renderExamCountdown();
  renderSubjectChart();
  renderCalendar();
}

// ----- ここから、ページを開いたときの処理 -----
applyTheme(settings.theme); // テーマ（色）
applyTextSize(settings.textSize); // 文字の大きさ
restoreDashboardOrder(); // ブロックの並び順
renderSubjectOptions(); // 科目の選択肢
renderTodos(); // ToDo
renderAll(); // 記録を使う表示
restoreTimer(); // 計測中なら、タイマーの続き
