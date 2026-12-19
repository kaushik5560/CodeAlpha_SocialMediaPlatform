document.addEventListener('DOMContentLoaded', () => {
  renderNavbar('');
  const tabLogin = document.getElementById('tab-login');
  const tabReg = document.getElementById('tab-register');
  const loginForm = document.getElementById('login-form');
  const regForm = document.getElementById('reg-form');

  const switchTab = (mode) => {
    const isLogin = mode === 'login';
    tabLogin.classList.toggle('active', isLogin);
    tabReg.classList.toggle('active', !isLogin);
    loginForm.style.display = isLogin ? 'flex' : 'none';
    regForm.style.display = isLogin ? 'none' : 'flex';
  };

  tabLogin.addEventListener('click', () => switchTab('login'));
  tabReg.addEventListener('click', () => switchTab('register'));

  document.getElementById('fill-demo').addEventListener('click', () => {
    switchTab('login');
    document.getElementById('login-email').value = 'demo@codealpha.tech';
    document.getElementById('login-password').value = 'demo123';
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { user, token } = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: document.getElementById('login-email').value.trim(),
          password: document.getElementById('login-password').value
        })
      });
      setSession(user, token);
      window.location.href = 'index.html';
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  regForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { user, token } = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('reg-name').value.trim(),
          username: document.getElementById('reg-username').value.trim(),
          email: document.getElementById('reg-email').value.trim(),
          password: document.getElementById('reg-password').value
        })
      });
      setSession(user, token);
      window.location.href = 'index.html';
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
});
