let currentFeed = 'all';
let currentTag = '';

function renderComposer() {
  const user = getUser();
  const card = document.getElementById('composer-card');
  const sideUser = document.getElementById('sidebar-user');
  const myProfileLink = document.getElementById('nav-my-profile');

  if (!user) {
    sideUser.innerHTML = `<div style="font-size:0.88rem; color:var(--muted);">Sign in to post, like, comment, and follow creators.</div>`;
    myProfileLink.href = 'auth.html';
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
        <div>
          <strong>Join the conversation on PulseNet</strong>
          <div style="font-size:0.86rem; color:var(--muted);">Share updates, follow devs, and explore posts.</div>
        </div>
        <a class="btn btn-primary" href="auth.html">Login / Create Account</a>
      </div>`;
    return;
  }

  sideUser.innerHTML = `
    <a href="profile.html?username=${encodeURIComponent(user.username)}" style="display:flex; gap:10px; align-items:center;">
      ${renderAvatar(user.name, user.avatarColor)}
      <div>
        <div style="font-weight:700;">${escapeHtml(user.name)}</div>
        <div style="font-size:0.82rem; color:var(--muted);">@${escapeHtml(user.username)}</div>
      </div>
    </a>`;
  myProfileLink.href = `profile.html?username=${encodeURIComponent(user.username)}`;

  card.innerHTML = `
    <form id="new-post-form">
      <textarea class="textarea" id="post-content" rows="3" required placeholder="What are you building or learning today?"></textarea>
      <div class="composer-actions">
        <input class="input" id="post-tag" type="text" placeholder="Optional tag (e.g. CodeAlpha)" style="max-width:220px;" />
        <button class="btn btn-primary" type="submit">Publish Post</button>
      </div>
    </form>`;

  document.getElementById('new-post-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const content = document.getElementById('post-content').value.trim();
    const tag = document.getElementById('post-tag').value.trim();
    if (!content) return;
    try {
      await apiFetch('/api/posts', {
        method: 'POST',
        body: JSON.stringify({ content, tag })
      });
      document.getElementById('post-content').value = '';
      document.getElementById('post-tag').value = '';
      showToast('Post published!', 'success');
      await loadFeed();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

async function loadFeed() {
  if (currentFeed === 'following' && !getUser()) {
    window.location.href = 'auth.html';
    return;
  }

  document.querySelectorAll('.feed-tab').forEach((t) =>
    t.classList.toggle('active', t.dataset.feed === currentFeed)
  );
  document.getElementById('nav-all').classList.toggle('active', currentFeed === 'all');
  document.getElementById('nav-following').classList.toggle('active', currentFeed === 'following');

  const banner = document.getElementById('active-tag-banner');
  if (currentTag) {
    banner.style.display = 'flex';
    banner.style.alignItems = 'center';
    banner.style.gap = '10px';
    banner.innerHTML = `<span class="tag-pill" style="margin:0;">Filtering: #${escapeHtml(currentTag)}</span>
      <button class="btn btn-secondary btn-sm" id="clear-tag-btn" type="button">Clear</button>`;
    document.getElementById('clear-tag-btn').addEventListener('click', () => {
      currentTag = '';
      loadFeed();
    });
  } else {
    banner.style.display = 'none';
  }

  const params = new URLSearchParams({ feed: currentFeed });
  if (currentTag) params.set('tag', currentTag);

  const { posts, trendingTags } = await apiFetch(`/api/posts?${params.toString()}`);
  const tagsBox = document.getElementById('trending-tags');
  tagsBox.innerHTML = trendingTags
    .map(
      (t) => `<button class="tag-pill" style="margin:0;" type="button" data-trend="${escapeHtml(t.tag)}">#${escapeHtml(t.tag)} (${t.count})</button>`
    )
    .join('');
  tagsBox.querySelectorAll('[data-trend]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentTag = btn.dataset.trend;
      loadFeed();
    });
  });

  const list = document.getElementById('feed-list');
  if (posts.length === 0) {
    list.innerHTML = `<div class="card" style="text-align:center; color:var(--muted);">No posts yet in this view. Try following more users or publishing a post!</div>`;
    return;
  }

  const viewer = getUser();
  list.innerHTML = posts.map((p) => buildPostHTML(p, viewer)).join('');
  wirePostEvents(list, {
    onRefresh: loadFeed,
    onTagClick: (tag) => {
      currentTag = tag;
      loadFeed();
    }
  });
}

async function loadSuggestions() {
  const box = document.getElementById('suggestions-list');
  const { users } = await apiFetch('/api/users/suggestions');
  box.innerHTML = users
    .map(
      (u) => `
      <div class="suggest-row">
        <a href="profile.html?username=${encodeURIComponent(u.username)}" style="display:flex; gap:10px; align-items:center; min-width:0;">
          ${renderAvatar(u.name, u.avatarColor, 'avatar-sm')}
          <div style="min-width:0;">
            <div style="font-weight:700; font-size:0.9rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(u.name)}</div>
            <div style="font-size:0.78rem; color:var(--muted);">@${escapeHtml(u.username)} · ${u.followersCount} followers</div>
          </div>
        </a>
        <button class="btn ${u.isFollowing ? 'btn-secondary' : 'btn-primary'} btn-sm" type="button" data-follow-id="${u.id}">
          ${u.isFollowing ? 'Following' : 'Follow'}
        </button>
      </div>`
    )
    .join('');

  box.querySelectorAll('[data-follow-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!getUser()) return (window.location.href = 'auth.html');
      try {
        await apiFetch(`/api/users/${btn.dataset.followId}/follow`, { method: 'POST' });
        await loadSuggestions();
        if (currentFeed === 'following') await loadFeed();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  renderNavbar('home');
  renderComposer();

  document.querySelectorAll('.feed-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentFeed = btn.dataset.feed;
      loadFeed();
    });
  });
  document.getElementById('nav-all').addEventListener('click', () => {
    currentFeed = 'all';
    currentTag = '';
    loadFeed();
  });
  document.getElementById('nav-following').addEventListener('click', () => {
    currentFeed = 'following';
    currentTag = '';
    loadFeed();
  });

  try {
    await Promise.all([loadFeed(), loadSuggestions()]);
  } catch (err) {
    showToast(err.message, 'error');
  }
});
