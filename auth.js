const form = document.getElementById('authForm');
const message = document.getElementById('message');
const isRegister = location.pathname.endsWith('register.html');
if (localStorage.getItem('token')) location.href = 'index.html';
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  message.textContent = 'Please wait...';
  const payload = { email: document.getElementById('email').value, password: document.getElementById('password').value };
  if (isRegister) payload.name = document.getElementById('name').value;
  try {
    const response = await fetch('http://localhost:5000/api/auth/' + (isRegister ? 'register' : 'login'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Something went wrong');
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    location.href = 'index.html';
  } catch (err) { message.textContent = err.message || 'Could not connect to server. Is the backend running?'; }
});
