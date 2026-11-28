// =============================================================
// todo.js：やることリスト（ToDo）
// -------------------------------------------------------------
// 1件の ToDo の形：{ id, text: "単語テスト", done: false }
// =============================================================

const todoForm = document.getElementById("todoForm");
const todoInput = document.getElementById("todoInput");
const todoList = document.getElementById("todoList");

/**
 * ToDo の一覧を作ります（チェックボックス・内容・削除ボタン）。
 * チェックや削除をしたら、保存して、一覧を作り直します。
 */
function renderTodos() {
  const empty = document.getElementById("todoEmptyMessage");
  todoList.innerHTML = "";
  empty.hidden = todos.length > 0;
  const incompleteCount = todos.filter((todo) => !todo.done).length;
  document.getElementById("todoCount").textContent = `未完了 ${incompleteCount}件`;

  todos.forEach((todo) => {
    const item = document.createElement("li");
    item.className = "todo-item";
    item.classList.toggle("is-done", Boolean(todo.done));

    // <label> でチェックボックスと文字を囲むと、文字を押してもチェックできます。
    const label = document.createElement("label");
    label.className = "todo-check-label";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(todo.done);
    checkbox.setAttribute("aria-label", `${todo.text}を完了にする`);
    checkbox.addEventListener("change", () => {
      todo.done = checkbox.checked;
      saveTodos();
      renderTodos();
    });
    const text = document.createElement("span");
    text.textContent = todo.text;
    label.append(checkbox, text);

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "todo-delete";
    deleteButton.textContent = "削除";
    deleteButton.setAttribute("aria-label", `${todo.text}を削除`);
    deleteButton.addEventListener("click", () => {
      todos = todos.filter((itemToKeep) => itemToKeep.id !== todo.id);
      saveTodos();
      renderTodos();
    });

    item.append(label, deleteButton);
    todoList.appendChild(item);
  });
}

// ToDo を追加します。
todoForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = todoInput.value.trim();
  if (!text) {
    return;
  }
  todos.push({ id: makeId(), text, done: false });
  saveTodos();
  todoForm.reset();
  renderTodos();
  todoInput.focus(); // 続けて入力できるように、入力欄にカーソルを戻します
});
