const API = 'http://localhost:5000/api/tasks';
const token = localStorage.getItem('token');
if (!token) location.href = 'login.html';
const user = JSON.parse(localStorage.getItem('user') || '{}');
document.getElementById('userName').textContent = user.name ? `Hi, ${user.name}` : '';
const list = document.getElementById('taskList');
const empty = document.getElementById('emptyState');
let tasks = [], activeFilter = 'all';
const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
async function request(url = API, options = {}) {
  const res = await fetch(url, { ...options, headers: { ...headers, ...(options.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}
function render() {
  const search = document.getElementById('search').value.toLowerCase();
  const filtered = tasks.filter(t => (activeFilter === 'all' || (activeFilter === 'pending' && !t.completed) || (activeFilter === 'completed' && t.completed)) && `${t.title} ${t.subject}`.toLowerCase().includes(search));
  list.innerHTML = '';
  filtered.forEach(task => {
    const card = document.createElement('article'); card.className = 'task-card' + (task.completed ? ' done' : '');
    const due = task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No deadline';
    card.innerHTML = `<input class="task-check" type="checkbox" ${task.completed ? 'checked' : ''} aria-label="Mark completed"><div class="task-info"><h3></h3><p></p><div class="task-meta"><span class="priority ${task.priority.toLowerCase()}"></span><span class="priority-text"></span><span>Due: ${due}</span></div></div><button class="delete-btn" aria-label="Delete task">×</button>`;
    card.querySelector('h3').textContent = task.title;
    card.querySelector('p').textContent = task.subject || 'Other';
    card.querySelector('.priority-text').textContent = task.priority;
    card.querySelector('.task-check').addEventListener('change', async e => { try { await request(`${API}/${task._id}`, { method: 'PUT', body: JSON.stringify({ completed: e.target.checked }) }); await loadTasks(); } catch (err) { alert(err.message); } });
    card.querySelector('.delete-btn').addEventListener('click', async () => { if (!confirm('Delete this task?')) return; try { await request(`${API}/${task._id}`, { method: 'DELETE' }); await loadTasks(); } catch (err) { alert(err.message); } });
    list.appendChild(card);
  });
  empty.style.display = filtered.length ? 'none' : 'block';
  document.getElementById('totalCount').textContent = tasks.length;
  document.getElementById('pendingCount').textContent = tasks.filter(t => !t.completed).length;
  document.getElementById('completedCount').textContent = tasks.filter(t => t.completed).length;
}
async function loadTasks() { try { tasks = await request(); render(); } catch (err) { alert(err.message); } }
document.getElementById('taskForm').addEventListener('submit', async e => {
  e.preventDefault();
  const task = { title: document.getElementById('title').value.trim(), subject: document.getElementById('subject').value, dueDate: document.getElementById('dueDate').value || null, priority: document.getElementById('priority').value };
  try { await request(API, { method: 'POST', body: JSON.stringify(task) }); e.target.reset(); await loadTasks(); } catch (err) { alert(err.message); }
});
document.getElementById('search').addEventListener('input', render);
document.querySelectorAll('.filter').forEach(btn => btn.addEventListener('click', () => { activeFilter = btn.dataset.filter; document.querySelectorAll('.filter').forEach(b => b.classList.toggle('active', b === btn)); render(); }));
document.getElementById('logoutBtn').addEventListener('click', () => { localStorage.removeItem('token'); localStorage.removeItem('user'); location.href = 'login.html'; });
loadTasks();
