"use strict";

const STORAGE_KEY = "todo-list-ai.tasks.v1";
const form = document.querySelector("#task-form");
const input = document.querySelector("#task-input");
const inputError = document.querySelector("#input-error");
const filters = document.querySelectorAll("[data-filter]");
const list = document.querySelector("#task-list");
const template = document.querySelector("#task-template");
const counter = document.querySelector("#active-count");
const emptyState = document.querySelector("#empty-state");
const storageMessage = document.querySelector("#storage-message");
const defaultMessage = storageMessage.textContent;

const emptyMessages = {
  all: ["Задач пока нет", "Добавьте первую задачу в поле выше."],
  active: ["Нет активных задач", "Добавьте новую задачу в поле выше."],
  completed: ["Нет выполненных задач", "Отметьте задачу галочкой, и она появится здесь."],
};

let currentFilter = "all";
let tasks = loadTasks();

function showStorageMessage(warning) {
  storageMessage.parentElement.classList.toggle("warning", Boolean(warning));
  storageMessage.textContent = warning || defaultMessage;
}

function loadTasks() {
  let saved;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {
    showStorageMessage("Хранилище недоступно. Задачи будут видны только до перезагрузки.");
    return [];
  }

  if (saved === null) return [];

  let records;
  try {
    records = JSON.parse(saved);
  } catch {
    records = null;
  }

  if (!Array.isArray(records)) {
    showStorageMessage("Не удалось прочитать сохранённый список задач.");
    return [];
  }

  const ids = new Set();
  const validTasks = records.filter((task) => {
    if (
      !task ||
      typeof task.id !== "string" || !task.id.trim() || ids.has(task.id) ||
      typeof task.text !== "string" || !task.text.trim() ||
      typeof task.completed !== "boolean" ||
      typeof task.createdAt !== "string" || !Number.isFinite(Date.parse(task.createdAt))
    ) {
      return false;
    }

    ids.add(task.id);
    return true;
  });

  if (validTasks.length !== records.length) {
    showStorageMessage("Некоторые сохранённые задачи повреждены и были пропущены.");
  }
  return validTasks;
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    if (storageMessage.textContent !== defaultMessage) showStorageMessage();
  } catch {
    showStorageMessage("Не удалось сохранить изменения. Они могут пропасть после перезагрузки.");
  }
}

function createId() {
  return crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join("-");
}

function matchesFilter(task) {
  if (currentFilter === "active") return !task.completed;
  if (currentFilter === "completed") return task.completed;
  return true;
}

function updateSummary() {
  counter.textContent = tasks.filter((task) => !task.completed).length;
  const isEmpty = list.childElementCount === 0;
  list.hidden = isEmpty;
  emptyState.hidden = !isEmpty;
  if (isEmpty) {
    const [title, hint] = emptyMessages[currentFilter];
    document.querySelector("#empty-title").textContent = title;
    document.querySelector("#empty-hint").textContent = hint;
  }
}

function removeRow(row) {
  const neighbor = row.nextElementSibling || row.previousElementSibling;
  row.remove();
  const focusTarget = neighbor?.querySelector("input") || document.querySelector('.filters [aria-pressed="true"]');
  focusTarget.focus();
}

function createRow(task) {
  const row = template.content.firstElementChild.cloneNode(true);
  const checkbox = row.querySelector("input");
  const deleteButton = row.querySelector("button");

  row.querySelector("span").textContent = task.text;
  checkbox.checked = task.completed;
  deleteButton.setAttribute("aria-label", `Удалить задачу «${task.text}»`);

  checkbox.addEventListener("change", () => {
    task.completed = checkbox.checked;
    saveTasks();
    if (!matchesFilter(task)) removeRow(row);
    updateSummary();
  });

  deleteButton.addEventListener("click", () => {
    tasks = tasks.filter((item) => item.id !== task.id);
    saveTasks();
    removeRow(row);
    updateSummary();
  });

  return row;
}

function showTasks(filter) {
  currentFilter = filter;
  for (const button of filters) {
    button.setAttribute("aria-pressed", button.dataset.filter === filter);
  }
  list.replaceChildren(...tasks.filter(matchesFilter).map(createRow));
  updateSummary();
}

for (const button of filters) {
  button.addEventListener("click", () => showTasks(button.dataset.filter));
}

function clearInputError() {
  input.removeAttribute("aria-invalid");
  inputError.textContent = "";
}

input.addEventListener("input", clearInputError);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = input.value.trim();

  if (!text) {
    input.setAttribute("aria-invalid", "true");
    inputError.textContent = "Введите текст задачи.";
    input.focus();
    return;
  }

  tasks.unshift({
    id: createId(),
    text,
    completed: false,
    createdAt: new Date().toISOString(),
  });
  saveTasks();

  // В фильтре выполненных новая задача была бы скрыта.
  showTasks(currentFilter === "completed" ? "all" : currentFilter);
  clearInputError();
  input.value = "";
  input.focus();
});

function showDate() {
  const now = new Date();
  const weekday = now.toLocaleDateString("ru-RU", { weekday: "long" });
  document.querySelector("#weekday").textContent = weekday[0].toUpperCase() + weekday.slice(1) + ", ";
  document.querySelector("#date").textContent = now.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
  });
  document.querySelector("#today").dateTime = now.toISOString();
}

showDate();
showTasks(currentFilter);
