const TOKEN_KEY = 'pn_token';
const USER_KEY = 'pn_user';

function escapeHtml(v) {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getToken() { return localStorage.getItem(TOKEN_KEY) || ''; }
function getUser() {
  try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch { return null; }
}
function setSession(user, token) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  localStorage.setItem(TOKEN_KEY, token);
}
function clearSession() {
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(TOKEN_KEY);
}

async function apiFetch(url, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function showToast(msg, type = 'info') {
  let stack = document.getElementById('toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'toast-stack';
    stack.className = 'toast-stack';
    document.body.appendChild(stack);
  }
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function renderAvatar(name, color, sizeClass = '') {
  const initial = (name || '?')[0].toUpperCase();
  return `<div class="avatar ${sizeClass}" style="background:${escapeHtml(color || '#4f46e5')};">${escapeHtml(initial)}</div>`;
}

function formatTime(iso) {
  if (!iso) return '';
  return iso.replace('T', ' ').slice(0, 16);
}

function renderNavbar(active = 'home') {
  const nav = document.getElementById('site-navbar');
  if (!nav) return;
  const user = getUser();
  nav.innerHTML = `
    <div class="container navbar-inner">
      <a href="index.html" class="brand">
        <span class="brand-dot">P</span>
        <span>PulseNet</span>
      </a>
      <div class="nav-links">
        <a class="nav-link ${active === 'home' ? 'active' : ''}" href="index.html">Feed</a>
        ${
          user
            ? `
              <a class="nav-link ${active === 'profile' ? 'active' : ''}" href="profile.html?username=${encodeURIComponent(user.username)}">@${escapeHtml(user.username)}</a>
              <button class="btn btn-secondary btn-sm" id="logout-btn" type="button">Logout</button>
            `
            : `<a class="btn btn-primary btn-sm" href="auth.html">Login / Join</a>`
        }
      </div>
    </div>
  `;
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      clearSession();
      window.location.href = 'index.html';
    });
  }
}

function buildPostHTML(post, viewer) {
  const canDelete = viewer && viewer.id === post.author.id;
  return `
    <article class="card" id="post-${post.id}">
      <div class="post-head">
        <a href="profile.html?username=${encodeURIComponent(post.author.username)}" class="post-author">
          ${renderAvatar(post.author.name, post.author.avatarColor)}
          <div>
            <div class="post-author-name">${escapeHtml(post.author.name)}</div>
            <div class="post-author-meta">@${escapeHtml(post.author.username)} · ${escapeHtml(formatTime(post.createdAt))}</div>
          </div>
        </a>
        ${canDelete ? `<button class="btn btn-danger btn-sm" data-delete-post="${post.id}" type="button">Delete</button>` : ''}
      </div>
      <div class="post-content">${escapeHtml(post.content)}</div>
      ${post.tag ? `<button class="tag-pill" type="button" data-filter-tag="${escapeHtml(post.tag)}">#${escapeHtml(post.tag)}</button>` : ''}
      <div class="post-actions">
        <button class="action-btn ${post.likedByMe ? 'liked' : ''}" type="button" data-like-post="${post.id}">
          ${post.likedByMe ? '♥' : '♡'} <span id="like-count-${post.id}">${post.likesCount}</span> Like${post.likesCount === 1 ? '' : 's'}
        </button>
        <button class="action-btn" type="button" data-toggle-comments="${post.id}">
          💬 <span id="comment-count-${post.id}">${post.comments.length}</span> Comments
        </button>
      </div>
      <div class="comments-section" id="comments-box-${post.id}">
        <div id="comments-list-${post.id}">
          ${post.comments
            .map(
              (c) => `
              <div class="comment-item">
                ${renderAvatar(c.name, c.avatar_color, 'avatar-sm')}
                <div class="comment-bubble">
                  <a href="profile.html?username=${encodeURIComponent(c.username)}" style="font-weight:700;">${escapeHtml(c.name)}</a>
                  <span style="color:var(--muted); font-size:0.78rem;"> @${escapeHtml(c.username)}</span>
                  <div>${escapeHtml(c.content)}</div>
                </div>
              </div>`
            )
            .join('')}
        </div>
        ${
          viewer
            ? `<form class="comment-form" data-comment-form="${post.id}">
                 <input class="input" type="text" required placeholder="Write a comment..." />
                 <button class="btn btn-primary btn-sm" type="submit">Post</button>
               </form>`
            : `<div style="font-size:0.84rem; color:var(--muted); margin-top:6px;"><a href="auth.html" style="color:var(--primary); font-weight:600;">Log in</a> to like and comment.</div>`
        }
      </div>
    </article>
  `;
}

function wirePostEvents(container, { onRefresh, onTagClick } = {}) {
  const viewer = getUser();

  container.querySelectorAll('[data-like-post]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!viewer) return (window.location.href = 'auth.html');
      const postId = Number(btn.dataset.likePost);
      try {
        const res = await apiFetch(`/api/posts/${postId}/like`, { method: 'POST' });
        btn.classList.toggle('liked', res.likedByMe);
        btn.innerHTML = `${res.likedByMe ? '♥' : '♡'} <span id="like-count-${postId}">${res.likesCount}</span> Like${res.likesCount === 1 ? '' : 's'}`;
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  container.querySelectorAll('[data-delete-post]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const postId = Number(btn.dataset.deletePost);
      try {
        await apiFetch(`/api/posts/${postId}`, { method: 'DELETE' });
        showToast('Post deleted');
        if (onRefresh) onRefresh();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  container.querySelectorAll('[data-filter-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (onTagClick) onTagClick(btn.dataset.filterTag);
    });
  });

  container.querySelectorAll('[data-comment-form]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const postId = Number(form.dataset.commentForm);
      const input = form.querySelector('input');
      const content = input.value.trim();
      if (!content) return;
      try {
        const { comment } = await apiFetch(`/api/posts/${postId}/comments`, {
          method: 'POST',
          body: JSON.stringify({ content })
        });
        const list = document.getElementById(`comments-list-${postId}`);
        list.insertAdjacentHTML(
          'beforeend',
          `<div class="comment-item">
             ${renderAvatar(comment.name, comment.avatar_color, 'avatar-sm')}
             <div class="comment-bubble">
               <a href="profile.html?username=${encodeURIComponent(comment.username)}" style="font-weight:700;">${escapeHtml(comment.name)}</a>
               <span style="color:var(--muted); font-size:0.78rem;"> @${escapeHtml(comment.username)}</span>
               <div>${escapeHtml(comment.content)}</div>
             </div>
           </div>`
        );
        const countEl = document.getElementById(`comment-count-${postId}`);
        if (countEl) countEl.textContent = String(Number(countEl.textContent) + 1);
        input.value = '';
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}
