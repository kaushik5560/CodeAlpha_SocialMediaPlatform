const path = require('node:path');
const express = require('express');
const db = require('./db');
const { hashPassword, verifyPassword, signToken, optionalAuth, requireAuth } = require('./auth');

const app = express();
const PORT = process.env.PORT || 3002;
const AVATAR_COLORS = ['#4f46e5', '#0ea5e9', '#ec4899', '#059669', '#f59e0b', '#7c3aed'];

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function hydratePosts(rows, viewerId = 0) {
  const likeCountStmt = db.prepare('SELECT COUNT(*) AS c FROM likes WHERE post_id = ?');
  const viewerLikedStmt = db.prepare('SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?');
  const commentsStmt = db.prepare(`
    SELECT c.id, c.content, c.created_at, u.id AS user_id, u.name, u.username, u.avatar_color
    FROM comments c
    JOIN users u ON u.id = c.user_id
    WHERE c.post_id = ?
    ORDER BY c.id ASC
  `);

  return rows.map((row) => ({
    id: row.id,
    content: row.content,
    tag: row.tag,
    createdAt: row.created_at,
    author: {
      id: row.author_id,
      name: row.author_name,
      username: row.author_username,
      avatarColor: row.avatar_color
    },
    likesCount: likeCountStmt.get(row.id).c,
    likedByMe: viewerId ? Boolean(viewerLikedStmt.get(row.id, viewerId)) : false,
    comments: commentsStmt.all(row.id)
  }));
}

// --- Auth ---

app.post('/api/auth/register', (req, res) => {
  const name = String(req.body.name || '').trim();
  const username = String(req.body.username || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (name.length < 2) return res.status(400).json({ error: 'Name must be at least 2 characters.' });
  if (username.length < 3) {
    return res.status(400).json({ error: 'Username must be at least 3 letters/numbers.' });
  }
  if (!email.includes('@')) return res.status(400).json({ error: 'Enter a valid email.' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });

  const conflict = db
    .prepare('SELECT id FROM users WHERE email = ? OR username = ?')
    .get(email, username);
  if (conflict) {
    return res.status(409).json({ error: 'Email or username is already taken.' });
  }

  const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const info = db
    .prepare(
      'INSERT INTO users (name, username, email, password_hash, bio, avatar_color) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(name, username, email, hashPassword(password), 'Hey there! New on PulseNet.', avatarColor);

  const user = { id: Number(info.lastInsertRowid), name, username, email, avatarColor };
  return res.status(201).json({ user, token: signToken(user) });
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!row || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  const user = {
    id: row.id,
    name: row.name,
    username: row.username,
    email: row.email,
    avatarColor: row.avatar_color
  };
  return res.json({ user, token: signToken(user) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const row = db
    .prepare('SELECT id, name, username, email, bio, location, avatar_color FROM users WHERE id = ?')
    .get(req.user.id);
  if (!row) return res.status(404).json({ error: 'User not found.' });
  return res.json({ user: row });
});

// --- Users & Profiles ---

app.get('/api/users/suggestions', optionalAuth, (req, res) => {
  const viewerId = req.user ? req.user.id : 0;
  const rows = db
    .prepare('SELECT id, name, username, bio, avatar_color FROM users WHERE id != ? ORDER BY id ASC')
    .all(viewerId);
  const followerCount = db.prepare('SELECT COUNT(*) AS c FROM followers WHERE following_id = ?');
  const isFollowingStmt = db.prepare(
    'SELECT 1 FROM followers WHERE follower_id = ? AND following_id = ?'
  );

  const users = rows.map((u) => ({
    id: u.id,
    name: u.name,
    username: u.username,
    bio: u.bio,
    avatarColor: u.avatar_color,
    followersCount: followerCount.get(u.id).c,
    isFollowing: viewerId ? Boolean(isFollowingStmt.get(viewerId, u.id)) : false
  }));

  return res.json({ users });
});

app.get('/api/users/:username', optionalAuth, (req, res) => {
  const username = String(req.params.username || '').trim().toLowerCase();
  const viewerId = req.user ? req.user.id : 0;

  const user = db
    .prepare(
      'SELECT id, name, username, bio, location, avatar_color, created_at FROM users WHERE username = ?'
    )
    .get(username);
  if (!user) return res.status(404).json({ error: 'Profile not found.' });

  const followersCount = db
    .prepare('SELECT COUNT(*) AS c FROM followers WHERE following_id = ?')
    .get(user.id).c;
  const followingCount = db
    .prepare('SELECT COUNT(*) AS c FROM followers WHERE follower_id = ?')
    .get(user.id).c;
  const postsCount = db.prepare('SELECT COUNT(*) AS c FROM posts WHERE user_id = ?').get(user.id).c;
  const isFollowing = viewerId
    ? Boolean(
        db
          .prepare('SELECT 1 FROM followers WHERE follower_id = ? AND following_id = ?')
          .get(viewerId, user.id)
      )
    : false;

  const postRows = db
    .prepare(
      `SELECT p.id, p.content, p.tag, p.created_at,
              u.id AS author_id, u.name AS author_name, u.username AS author_username, u.avatar_color
       FROM posts p
       JOIN users u ON u.id = p.user_id
       WHERE p.user_id = ?
       ORDER BY p.id DESC`
    )
    .all(user.id);

  return res.json({
    profile: {
      ...user,
      avatarColor: user.avatar_color,
      followersCount,
      followingCount,
      postsCount,
      isFollowing,
      isMe: viewerId === user.id
    },
    posts: hydratePosts(postRows, viewerId)
  });
});

app.put('/api/users/me', requireAuth, (req, res) => {
  const name = String(req.body.name || '').trim();
  const bio = String(req.body.bio || '').trim().slice(0, 220);
  const location = String(req.body.location || '').trim().slice(0, 60);
  if (name.length < 2) return res.status(400).json({ error: 'Name must be at least 2 characters.' });

  db.prepare('UPDATE users SET name = ?, bio = ?, location = ? WHERE id = ?').run(
    name,
    bio,
    location,
    req.user.id
  );
  const updated = db
    .prepare('SELECT id, name, username, bio, location, avatar_color FROM users WHERE id = ?')
    .get(req.user.id);
  return res.json({ user: updated });
});

app.post('/api/users/:id/follow', requireAuth, (req, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId === req.user.id) {
    return res.status(400).json({ error: 'Invalid follow request.' });
  }
  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(targetId);
  if (!target) return res.status(404).json({ error: 'User not found.' });

  const existing = db
    .prepare('SELECT 1 FROM followers WHERE follower_id = ? AND following_id = ?')
    .get(req.user.id, targetId);

  if (existing) {
    db.prepare('DELETE FROM followers WHERE follower_id = ? AND following_id = ?').run(
      req.user.id,
      targetId
    );
  } else {
    db.prepare('INSERT INTO followers (follower_id, following_id) VALUES (?, ?)').run(
      req.user.id,
      targetId
    );
  }

  const followersCount = db
    .prepare('SELECT COUNT(*) AS c FROM followers WHERE following_id = ?')
    .get(targetId).c;

  return res.json({ isFollowing: !existing, followersCount });
});

// --- Posts, Likes & Comments ---

app.get('/api/posts', optionalAuth, (req, res) => {
  const viewerId = req.user ? req.user.id : 0;
  const feed = String(req.query.feed || 'all');
  const tag = String(req.query.tag || '').trim();

  const clauses = [];
  const params = [];

  if (feed === 'following' && viewerId) {
    clauses.push(
      '(p.user_id = ? OR p.user_id IN (SELECT following_id FROM followers WHERE follower_id = ?))'
    );
    params.push(viewerId, viewerId);
  }
  if (tag) {
    clauses.push('LOWER(p.tag) = ?');
    params.push(tag.toLowerCase());
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT p.id, p.content, p.tag, p.created_at,
              u.id AS author_id, u.name AS author_name, u.username AS author_username, u.avatar_color
       FROM posts p
       JOIN users u ON u.id = p.user_id
       ${where}
       ORDER BY p.id DESC`
    )
    .all(...params);

  const tagRows = db
    .prepare(
      "SELECT tag, COUNT(*) AS count FROM posts WHERE tag != '' GROUP BY tag ORDER BY count DESC LIMIT 6"
    )
    .all();

  return res.json({ posts: hydratePosts(rows, viewerId), trendingTags: tagRows });
});

app.post('/api/posts', requireAuth, (req, res) => {
  const content = String(req.body.content || '').trim();
  const tag = String(req.body.tag || '')
    .trim()
    .replace(/^#/, '')
    .slice(0, 24);
  if (content.length < 2) {
    return res.status(400).json({ error: 'Post content cannot be empty.' });
  }

  const info = db
    .prepare('INSERT INTO posts (user_id, content, tag) VALUES (?, ?, ?)')
    .run(req.user.id, content.slice(0, 800), tag);

  const row = db
    .prepare(
      `SELECT p.id, p.content, p.tag, p.created_at,
              u.id AS author_id, u.name AS author_name, u.username AS author_username, u.avatar_color
       FROM posts p
       JOIN users u ON u.id = p.user_id
       WHERE p.id = ?`
    )
    .get(Number(info.lastInsertRowid));

  return res.status(201).json({ post: hydratePosts([row], req.user.id)[0] });
});

app.delete('/api/posts/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const post = db.prepare('SELECT id, user_id FROM posts WHERE id = ?').get(id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  if (post.user_id !== req.user.id) {
    return res.status(403).json({ error: 'You can only delete your own posts.' });
  }
  db.prepare('DELETE FROM posts WHERE id = ?').run(id);
  return res.json({ deleted: true });
});

app.post('/api/posts/:id/like', requireAuth, (req, res) => {
  const postId = Number(req.params.id);
  const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(postId);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  const existing = db
    .prepare('SELECT 1 FROM likes WHERE user_id = ? AND post_id = ?')
    .get(req.user.id, postId);
  if (existing) {
    db.prepare('DELETE FROM likes WHERE user_id = ? AND post_id = ?').run(req.user.id, postId);
  } else {
    db.prepare('INSERT INTO likes (user_id, post_id) VALUES (?, ?)').run(req.user.id, postId);
  }
  const likesCount = db.prepare('SELECT COUNT(*) AS c FROM likes WHERE post_id = ?').get(postId).c;
  return res.json({ likedByMe: !existing, likesCount });
});

app.post('/api/posts/:id/comments', requireAuth, (req, res) => {
  const postId = Number(req.params.id);
  const content = String(req.body.content || '').trim();
  if (!content) return res.status(400).json({ error: 'Comment cannot be empty.' });

  const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(postId);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  const info = db
    .prepare('INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)')
    .run(postId, req.user.id, content.slice(0, 350));

  const comment = db
    .prepare(
      `SELECT c.id, c.content, c.created_at, u.id AS user_id, u.name, u.username, u.avatar_color
       FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.id = ?`
    )
    .get(Number(info.lastInsertRowid));

  return res.status(201).json({ comment });
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'CodeAlpha_SocialMediaPlatform' });
});

app.listen(PORT, () => {
  console.log(`PulseNet Social Media Platform running at http://localhost:${PORT}`);
});
