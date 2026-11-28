// =============================================================
// utils.js：どこからでも使う「小さな道具」の関数
// -------------------------------------------------------------
// 日付や時間を、画面に出す文字の形に変える関数などをまとめています。
// ほかのファイルの関数を使わない（このファイルだけで完結する）ので、
// 一番最初に読み込みます。
// =============================================================

/**
 * 重ならない ID（記録・科目・ToDo を見分けるための名前）を作ります。
 * 例："m4k2x9-a8f3k1"
 * 今の時刻（Date.now）と、ランダムな文字（Math.random）を組み合わせるので、
 * 同じ ID がたまたま2つできることは、ほぼありません。
 */
function makeId() {
  // toString(36)：数字を 0〜9 と a〜z を使った短い文字にします。
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Date（日付のデータ）を「2026-11-28」の形の文字にします。
 * 記録の保存や、日付どうしの比べ合いに使います。
 * この形なら、文字のまま大小を比べても日付の順番になります（"2026-11-01" < "2026-11-28"）。
 */
function toDateText(date) {
  const year = date.getFullYear();
  // getMonth() は 0〜11 なので +1 します。padStart(2, "0") で「1」を「01」にします。
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * 分数を「1時間30分」のような文字にします。
 * 例：0 → "0時間"、45 → "45分"、60 → "1時間"、90 → "1時間30分"
 */
function formatDuration(minutes) {
  if (minutes === 0) {
    return "0時間";
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60; // % は「割ったあまり」
  if (hours === 0) {
    return `${remainingMinutes}分`;
  }
  if (remainingMinutes === 0) {
    return `${hours}時間`;
  }
  return `${hours}時間${remainingMinutes}分`;
}

/**
 * 「2026-11-28」を「2026年11月28日(土)」のような画面用の文字にします。
 * Intl.DateTimeFormat は、国や言語に合わせた日付の書き方をしてくれる仕組みです。
 */
function formatDate(dateText) {
  const [year, month, day] = dateText.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short"
  }).format(date);
}

/**
 * 秒数を「01:02:03」（時:分:秒）の形にします。
 */
function formatClock(totalSeconds) {
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

/**
 * 秒数を「05:00」（分:秒）の形にします。60分をこえたら「01:02:03」にします。
 * タイマーの表示に使います。
 */
function formatShortClock(totalSeconds) {
  if (totalSeconds >= 3600) {
    return formatClock(totalSeconds);
  }
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

/**
 * 配列の中から1つをランダムに選びます（ほめる言葉を選ぶときに使います）。
 * Math.random() は 0 以上 1 未満の数なので、配列の長さをかけて切り捨てると、
 * 0 〜（長さ - 1）の番号になります。
 */
function pickMessage(messages) {
  return messages[Math.floor(Math.random() * messages.length)];
}

/**
 * <select> の選択肢 <option> を1つ作ります。
 * value：保存される値、text：画面に見える文字
 */
function createOption(value, text) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = text;
  return option;
}

/**
 * 文字の内容から「ファイル」を作って、ダウンロードさせます。
 * Blob：ファイルの中身を入れておく入れ物
 * URL.createObjectURL：その入れ物を指す、一時的な URL を作ります
 * 見えない <a> リンクを作ってクリックすると、ダウンロードが始まります。
 */
function downloadFile(filename, content, mimeType) {
  const file = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // 使い終わった一時的な URL は、少し待ってから片付けます。
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * CSV で特別な意味を持つ文字（" , 改行）が入っているときは、"..." で囲みます。
 * 中の " は "" と2つ重ねて書く決まりです。
 * ?? は「左が null か undefined なら右を使う」という意味です。
 */
function escapeCsv(value) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * CSV の文字を、表（行の配列の配列）にします。
 * "..." で囲まれた中のカンマや改行は、区切りではなく文字として扱います。
 * 例：'a,"b,c"\n1,2' → [["a", "b,c"], ["1", "2"]]
 */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let insideQuotes = false; // 今 "..." の中にいるかどうか
  // ﻿ は Excel 向けに先頭に付ける目印（BOM）。読むときは取り除きます。
  const source = text.replace(/^﻿/, "");

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (character === '"') {
      if (insideQuotes && source[index + 1] === '"') {
        // "" は、文字としての " 1つ
        cell += '"';
        index += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (character === "," && !insideQuotes) {
      // 区切りのカンマ：1つのマスが終わり
      row.push(cell);
      cell = "";
    } else if (character === "\n" && !insideQuotes) {
      // 改行：1行が終わり（Windows の改行 \r\n の \r は取り除く）
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }

  // 最後の行が改行で終わっていないときも、取りこぼさないようにします。
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows;
}
