const params = new URLSearchParams(window.location.search);
const username = params.get('username') || (getUser() ? getUser().username : 'aarav');

async function loadProfile() {
  const root = document.getElementById('profile-root');
  const postsEl = document.getElementById('profile-posts');
  try {
    const { profile, posts } = await apiFetch(`/api/users/${encodeURIComponent(username)}`);
    document.title = `${profile.name} (@${profile.username}) — PulseNet`;

    root.innerHTML = `
      <div class="card profile-card">
        <div class="profile-banner"></div>
        <div class="profile-body">
          <div class="profile-top">
            ${renderAvatar(profile.name, profile.avatarColor, 'avatar-lg')}
            <div>
              ${
                profile.isMe
                  ? `<button class="btn btn-secondary btn-sm" id="edit-profile-btn" type="button">Edit Profile</button>`
                  : `<button class="btn ${profile.isFollowing ? 'btn-secondary' : 'btn-primary'} btn-sm" id="follow-profile-btn" type="button">
                       ${profile.isFollowing ? 'Following' : 'Follow'}
                     </button>`
              }
            </div>
          </div>
          <h1 style="font-size:1.5rem;">${escapeHtml(profile.name)}</h1>
          <div style="color:var(--muted); font-size:0.9rem; margin-bottom:8px;">
            @${escapeHtml(profile.username)} ${profile.location ? `· 📍 ${escapeHtml(profile.location)}` : ''}
          </div>
          <p>${escapeHtml(profile.bio || 'No bio added yet.')}</p>
          <div class="profile-stats">
            <div><strong>${profile.postsCount}</strong> <span>Posts</span></div>
            <div><strong id="followers-num">${profile.followersCount}</strong> <span>Followers</span></div>
            <div><strong>${profile.followingCount}</strong> <span>Following</span></div>
          </div>
          <div id="edit-form-wrap" style="display:none; margin-top:16px; border-top:1px solid var(--border); padding-top:14px;">
            <form id="edit-profile-form" style="display:flex; flex-direction:column; gap:10px;">
              <input class="input" id="edit-name" value="${escapeHtml(profile.name)}" required placeholder="Display Name" />
              <input class="input" id="edit-location" value="${escapeHtml(profile.location || '')}" placeholder="Location" />
              <textarea class="textarea" id="edit-bio" rows="2" placeholder="Short bio">${escapeHtml(profile.bio || '')}</textarea>
              <div style="display:flex; gap:8px;">
                <button class="btn btn-primary btn-sm" type="submit">Save Changes</button>
                <button class="btn btn-secondary btn-sm" id="cancel-edit-btn" type="button">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    `;

    const followBtn = document.getElementById('follow-profile-btn');
    if (followBtn) {
      followBtn.addEventListener('click', async () => {
        if (!getUser()) return (window.location.href = 'auth.html');
        try {
          const res = await apiFetch(`/api/users/${profile.id}/follow`, { method: 'POST' });
          followBtn.textContent = res.isFollowing ? 'Following' : 'Follow';
          followBtn.className = `btn ${res.isFollowing ? 'btn-secondary' : 'btn-primary'} btn-sm`;
          document.getElementById('followers-num').textContent = String(res.followersCount);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    const editBtn = document.getElementById('edit-profile-btn');
    if (editBtn) {
      const wrap = document.getElementById('edit-form-wrap');
      editBtn.addEventListener('click', () => (wrap.style.display = 'block'));
      document.getElementById('cancel-edit-btn').addEventListener('click', () => (wrap.style.display = 'none'));
      document.getElementById('edit-profile-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const { user } = await apiFetch('/api/users/me', {
            method: 'PUT',
            body: JSON.stringify({
              name: document.getElementById('edit-name').value.trim(),
              location: document.getElementById('edit-location').value.trim(),
              bio: document.getElementById('edit-bio').value.trim()
            })
          });
          const saved = getUser();
          if (saved) setSession({ ...saved, name: user.name }, getToken());
          showToast('Profile updated!', 'success');
          loadProfile();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    if (posts.length === 0) {
      postsEl.innerHTML = `<div class="card" style="color:var(--muted); text-align:center;">No posts yet.</div>`;
    } else {
      postsEl.innerHTML = posts.map((p) => buildPostHTML(p, getUser())).join('');
      wirePostEvents(postsEl, {
        onRefresh: loadProfile,
        onTagClick: () => (window.location.href = 'index.html')
      });
    }
  } catch (err) {
    root.innerHTML = `<div class="card">${escapeHtml(err.message)}</div>`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderNavbar('profile');
  loadProfile();
});
