// === НАСТРОЙКИ ===
const DB_URL = "ВАША-ССЫЛКА-FIREBASE";
const APP_PIN = "ВАШ-ПИН";
const ONESIGNAL_APP_ID = "adc49cdf-337f-463e-8d3f-01a1b14dfeb4";
const ONESIGNAL_API_KEY = "os_v2_app_vxcjzxztp5dd5dj7agq3ctp6wqbep35k7gveflmx6k5ifert6qxbbxabhz63mtwsv2ilynn3ldqj4nniu2odmoawpkckj2ub2helrea";
// =================

// 1. Вставьте вашу ссылку из Firebase (без слэша в конце):
const DB_URL = "https://potokzadach-default-rtdb.europe-west1.firebasedatabase.app";

// 2. Укажите ваш ПИН-код для входа:
const APP_PIN = "1234";
// =================

let tasks = [];
let currentCat = 'inbox';
let searchQuery = '';
let selectedArchIds = new Set();
let editingTaskId = null;
}

// --- БЛОК 1: ПИН-код ---
const pinScreen = document.getElementById('pinScreen');
const appScreen = document.getElementById('appScreen');
const pinInput = document.getElementById('pinInput');
const pinError = document.getElementById('pinError');

function unlockApp() {
  pinScreen.classList.add('hidden');
  appScreen.classList.remove('hidden');
  loadTasks();
}

if (localStorage.getItem('potok_auth') === APP_PIN) {
  unlockApp();
}

document.getElementById('pinBtn').addEventListener('click', checkPin);
pinInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') checkPin();
});

function checkPin() {
  if (pinInput.value === APP_PIN) {
    localStorage.setItem('potok_auth', APP_PIN);
    pinError.textContent = '';
    unlockApp();
  } else {
    pinError.textContent = 'Неверный ПИН-код';
    pinInput.value = '';
  }
}

// --- БЛОК 2: Тема День / Ночь ---
const themeBtn = document.getElementById('themeBtn');

function applyTheme(isLight) {
  document.body.classList.toggle('light-theme', isLight);
  themeBtn.textContent = isLight ? '🌙 Ночь' : '☀️ День';
}

let isLightTheme = localStorage.getItem('potok_theme') === 'light';
applyTheme(isLightTheme);

themeBtn.addEventListener('click', () => {
  isLightTheme = !isLightTheme;
  localStorage.setItem('potok_theme', isLightTheme ? 'light' : 'dark');
  applyTheme(isLightTheme);
});

// --- БЛОК 3: Загрузка, добавление и сохранение редактирования ---
const statusBar = document.getElementById('statusBar');
const taskList = document.getElementById('taskList');
const titleInput = document.getElementById('titleInput');
const commentInput = document.getElementById('commentInput');
const deadlineInput = document.getElementById('deadlineInput');
const remindSelect = document.getElementById('remindSelect');

async function loadTasks() {
  try {
    const res = await fetch(`${DB_URL}/tasks.json`);
    const data = await res.json();
    tasks = data ? Object.keys(data).map(id => ({ id, ...data[id] })) : [];
    tasks.sort((a, b) => b.created - a.created);
    statusBar.textContent = 'Синхронизировано: ' + new Date().toLocaleTimeString().slice(0, 5);
    render();
  } catch (e) {
    statusBar.textContent = 'Ошибка сети или неверный DB_URL';
  }
}

document.getElementById('taskForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = titleInput.value.trim();
  const comment = commentInput.value.trim();
  if (!title) return;

  const deadlineVal = deadlineInput.value ? new Date(deadlineInput.value).getTime() : null;
  const remindBefore = Number(remindSelect.value);

  const taskData = {
    title,
    comment,
    deadline: deadlineVal,
    remindBefore
  };

  if (editingTaskId) {
    await fetch(`${DB_URL}/tasks/${editingTaskId}.json`, {
      method: 'PATCH',
      body: JSON.stringify(taskData)
    });
    cancelEdit();
  } else {
    await fetch(`${DB_URL}/tasks.json`, {
      method: 'POST',
      body: JSON.stringify({ ...taskData, cat: 'inbox', created: Date.now() })
    });
    titleInput.value = '';
    commentInput.value = '';
    deadlineInput.value = '';
  }
  await schedulePush(title, comment, deadlineVal, remindBefore);
  loadTasks();
});

  loadTasks();
});
// --- БЛОК 4: Действия с задачами, Редактирование и Архив ---
async function moveTask(id, cat) {
  await fetch(`${DB_URL}/tasks/${id}.json`, {
    method: 'PATCH',
    body: JSON.stringify({ cat })
  });
  loadTasks();
}

async function doneTask(id) {
  await fetch(`${DB_URL}/tasks/${id}.json`, {
    method: 'PATCH',
    body: JSON.stringify({ cat: 'archived', completedAt: Date.now() })
  });
  loadTasks();
}

async function restoreTask(id) {
  selectedArchIds.delete(id);
  await fetch(`${DB_URL}/tasks/${id}.json`, {
    method: 'PATCH',
    body: JSON.stringify({ cat: 'inbox', completedAt: null })
  });
  loadTasks();
}

async function deleteForever(id) {
  if (!confirm('Удалить задачу безвозвратно?')) return;
  selectedArchIds.delete(id);
  await fetch(`${DB_URL}/tasks/${id}.json`, { method: 'DELETE' });
  loadTasks();
}

function toggleArchSelect(id, checked) {
  if (checked) {
    selectedArchIds.add(id);
  } else {
    selectedArchIds.delete(id);
  }
  updateArchiveBar();
}

function updateArchiveBar() {
  const delBtn = document.getElementById('deleteSelectedBtn');
  const count = selectedArchIds.size;
  delBtn.textContent = `🗑 Удалить выбранные (${count})`;
  delBtn.disabled = count === 0;
}

document.getElementById('selectAllArch').addEventListener('change', (e) => {
  const archTasks = tasks.filter(t => t.cat === 'archived');
  if (e.target.checked) {
    archTasks.forEach(t => selectedArchIds.add(t.id));
  } else {
    selectedArchIds.clear();
  }
  render();
});

document.getElementById('deleteSelectedBtn').addEventListener('click', async () => {
  const count = selectedArchIds.size;
  if (count === 0) return;
  if (!confirm(`Удалить выбранные задачи (${count} шт.) навсегда?`)) return;

  for (const id of selectedArchIds) {
    await fetch(`${DB_URL}/tasks/${id}.json`, { method: 'DELETE' });
  }
  selectedArchIds.clear();
  document.getElementById('selectAllArch').checked = false;
  loadTasks();
});

function startEdit(id) {
  const t = tasks.find(item => item.id === id);
  if (!t) return;

  editingTaskId = id;
  titleInput.value = t.title || '';
  commentInput.value = t.comment || '';
  remindSelect.value = t.remindBefore !== undefined ? String(t.remindBefore) : '15';

  if (t.deadline) {
    const d = new Date(t.deadline);
    const localIso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    deadlineInput.value = localIso;
  } else {
    deadlineInput.value = '';
  }

  document.getElementById('submitBtn').textContent = '💾 Сохранить изменения';
  document.getElementById('cancelEditBtn').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  titleInput.focus();
}

function cancelEdit() {
  editingTaskId = null;
  titleInput.value = '';
  commentInput.value = '';
  deadlineInput.value = '';
  remindSelect.value = '15';
  document.getElementById('submitBtn').textContent = '+ Добавить во входящие';
  document.getElementById('cancelEditBtn').classList.add('hidden');
}

document.getElementById('cancelEditBtn').addEventListener('click', cancelEdit);

function toggleComment(id) {
  const el = document.getElementById('comm-' + id);
  if (el) el.classList.toggle('hidden');
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// --- БЛОК 5: Подсветка сроков, Поиск и Отрисовка ---
function getDeadlineInfo(task) {
  if (!task.deadline || task.cat === 'archived') return { cls: '', html: '' };
  const now = Date.now();
  const diffMin = (task.deadline - now) / 60000;
  const warnLimit = Math.max(task.remindBefore || 0, 60);

  const dateStr = new Date(task.deadline).toLocaleString('ru-RU', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
  });

  if (diffMin < 0) {
    return { cls: 'overdue', html: `<div class="task-deadline">🔴 Просрочено (срок: ${dateStr})</div>` };
  }
  if (diffMin <= warnLimit) {
    return { cls: 'due-soon', html: `<div class="task-deadline">🟠 Скоро срок: ${dateStr}</div>` };
  }
  return { cls: '', html: `<div class="task-deadline">⏰ Срок: ${dateStr}</div>` };
}

document.getElementById('searchInput').addEventListener('input', (e) => {
  searchQuery = e.target.value.trim().toLowerCase();
  render();
});

function render() {
  ['inbox', 'fast', 'today', 'later', 'archived'].forEach(c => {
    document.getElementById('c-' + c).textContent = tasks.filter(t => t.cat === c).length;
  });

  const archiveBar = document.getElementById('archiveBar');
  const isSearch = searchQuery.length > 0;

  if (currentCat === 'archived' && !isSearch) {
    archiveBar.classList.remove('hidden');
    updateArchiveBar();
  } else {
    archiveBar.classList.add('hidden');
  }

  let filtered = [];
  if (isSearch) {
    filtered = tasks.filter(t =>
      (t.title || '').toLowerCase().includes(searchQuery) ||
      (t.comment || '').toLowerCase().includes(searchQuery)
    );
  } else {
    filtered = tasks.filter(t => t.cat === currentCat);
  }

  if (filtered.length === 0) {
    taskList.innerHTML = `<div class="empty">${isSearch ? 'По запросу ничего не найдено 🔍' : 'В этом разделе пока пусто 👌'}</div>`;
    return;
  }

  const catNames = { inbox: 'Входящие', fast: '2 мин', today: 'Сегодня', later: 'Очередь', archived: 'Архив' };

  taskList.innerHTML = filtered.map(t => {
    const safeTitle = escapeHtml(t.title || '');
    const safeComment = escapeHtml(t.comment || '');
    const hasComment = safeComment.length > 0;
    const isArch = t.cat === 'archived';
    const dl = getDeadlineInfo(t);

    return `
      <div class="task-card ${dl.cls}">
        <div class="task-header">
          ${isArch && !isSearch ? `<input type="checkbox" class="arch-check" ${selectedArchIds.has(t.id) ? 'checked' : ''} onchange="toggleArchSelect('${t.id}', this.checked)">` : ''}
          <div class="task-title" onclick="toggleComment('${t.id}')">
            ${safeTitle} ${hasComment ? '<span style="font-size:12px; opacity:0.7;">📝</span>' : ''}
            ${isSearch ? `<span style="font-size:11px; opacity:0.6; margin-left:6px;">[${catNames[t.cat]}]</span>` : ''}
          </div>
          ${!isArch ? `<button class="done-btn" onclick="doneTask('${t.id}')" title="Выполнено"></button>` : ''}
        </div>
        ${dl.html}
        ${hasComment ? `<div id="comm-${t.id}" class="task-comment hidden">${safeComment}</div>` : ''}
        <div class="actions">
          ${isArch ? `
            <button class="tag-btn b-restore" onclick="restoreTask('${t.id}')">↩️ Восстановить</button>
            <button class="tag-btn b-delete" onclick="deleteForever('${t.id}')">🗑 Удалить</button>
          ` : `
            ${t.cat !== 'fast' ? `<button class="tag-btn b-fast" onclick="moveTask('${t.id}', 'fast')">⚡ 2 мин</button>` : ''}
            ${t.cat !== 'today' ? `<button class="tag-btn b-today" onclick="moveTask('${t.id}', 'today')">🔥 Сегодня</button>` : ''}
            ${t.cat !== 'later' ? `<button class="tag-btn b-later" onclick="moveTask('${t.id}', 'later')">⏳ Очередь</button>` : ''}
            <button class="tag-btn b-edit" onclick="startEdit('${t.id}')">✏️ Изменить</button>
          `}
        </div>
      </div>
    `;
  }).join('');
}

document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentCat = btn.dataset.cat;
    render();
  });
});

setInterval(() => {
  if (!appScreen.classList.contains('hidden')) loadTasks();
}, 10000);

// --- БЛОК 6: Прием текста из меню "Поделиться" (Android) и буфера (Windows) ---
function handleIncomingShare() {
  const params = new URLSearchParams(window.location.search);
  const sharedText = params.get('text') || '';
  const sharedUrl = params.get('url') || '';
  const sharedTitle = params.get('title') || '';

  const parts = [sharedTitle, sharedText, sharedUrl].filter(Boolean);
  if (parts.length > 0) {
    commentInput.value = parts.join('\n');
    window.history.replaceState({}, document.title, window.location.pathname);
    titleInput.focus();
  }
}

handleIncomingShare();

document.getElementById('pasteBtn').addEventListener('click', async () => {
  try {
    const text = await navigator.clipboard.readText();
    if (!text) {
      alert('Буфер обмена пуст');
      return;
    }
    commentInput.value = commentInput.value
      ? commentInput.value + '\n' + text
      : text;
    titleInput.focus();
  } catch (e) {
    alert('Браузер заблокировал авточтение буфера. Нажмите в поле комментария и вставьте через Ctrl+V.');
  }
});
// --- БЛОК 7: Push-уведомления OneSignal ---
window.OneSignalDeferred = window.OneSignalDeferred || [];
OneSignalDeferred.push(async function(OneSignal) {
  await OneSignal.init({
    appId: ONESIGNAL_APP_ID,
    serviceWorkerParam: { scope: "/potok-zadach/" },
    serviceWorkerPath: "sw.js",
    allowLocalhostAsSecureOrigin: true
  });

  const notifyBtn = document.getElementById('notifyBtn');
  function updateNotifyBtn() {
    const granted = OneSignal.Notifications.permission;
    notifyBtn.textContent = granted ? '🔔 Вкл' : '🔕 Включить пуши';
  }
  updateNotifyBtn();

  notifyBtn.addEventListener('click', async () => {
    await OneSignal.Notifications.requestPermission();
    updateNotifyBtn();
  });
});

async function schedulePush(title, comment, deadlineMs, remindBeforeMin) {
  if (!deadlineMs || !ONESIGNAL_API_KEY) return;
  const sendAtMs = deadlineMs - (remindBeforeMin * 60000);
  if (sendAtMs <= Date.now()) return;

  try {
    await fetch("https://onesignal.com", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Key ${ONESIGNAL_API_KEY}`
      },
      body: JSON.stringify({
        app_id: ONESIGNAL_APP_ID,
        included_segments: ["Total Subscriptions"],
        headings: { en: "⏰ Напоминание о задаче", ru: "⏰ Напоминание о задаче" },
        contents: { en: title, ru: comment ? `${title} — ${comment.slice(0, 80)}` : title },
        send_after: new Date(sendAtMs).toUTCString()
      })
    });
  } catch (e) {
    console.error("Ошибка планирования пуша:", e);
  }
}
