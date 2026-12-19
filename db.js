const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { hashPassword } = require('./auth');

const db = new DatabaseSync(path.join(__dirname, 'social.db'));
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    avatar_color TEXT NOT NULL DEFAULT '#4f46e5',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    tag TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS likes (
    user_id INTEGER NOT NULL,
    post_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, post_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS followers (
    follower_id INTEGER NOT NULL,
    following_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (follower_id, following_id),
    FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

function seed() {
  const count = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (count > 0) return;

  const insertUser = db.prepare(`
    INSERT INTO users (name, username, email, password_hash, bio, location, avatar_color)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const aaravId = Number(
    insertUser.run(
      'Aarav Verma',
      'aarav',
      'demo@codealpha.tech',
      hashPassword('demo123'),
      'Full Stack Developer intern at @CodeAlpha. Building fast web apps with Node.js & SQLite.',
      'Lucknow, India',
      '#4f46e5'
    ).lastInsertRowid
  );

  const priyaId = Number(
    insertUser.run(
      'Priya Nair',
      'priya',
      'priya@codealpha.tech',
      hashPassword('demo123'),
      'UI/UX Engineer passionate about design systems, accessibility, and clean CSS.',
      'Bengaluru, India',
      '#ec4899'
    ).lastInsertRowid
  );

  const rohanId = Number(
    insertUser.run(
      'Rohan Mehta',
      'rohan',
      'rohan@codealpha.tech',
      hashPassword('demo123'),
      'Backend engineer exploring APIs, WebSockets, and distributed systems.',
      'Pune, India',
      '#0ea5e9'
    ).lastInsertRowid
  );

  const ananyaId = Number(
    insertUser.run(
      'Ananya Gupta',
      'ananya',
      'ananya@codealpha.tech',
      hashPassword('demo123'),
      'CS student sharing daily coding progress, open-source tips, and internship notes.',
      'Delhi, India',
      '#059669'
    ).lastInsertRowid
  );

  const insertPost = db.prepare('INSERT INTO posts (user_id, content, tag) VALUES (?, ?, ?)');
  const p1 = Number(
    insertPost.run(
      aaravId,
      'Just finished building my E-commerce Store and now diving into a mini Social Media Platform for my @CodeAlpha Full Stack Internship! Express.js + SQLite makes local prototyping so fast.',
      'CodeAlpha'
    ).lastInsertRowid
  );
  const p2 = Number(
    insertPost.run(
      priyaId,
      'Design tip of the day: consistent spacing (8px grid) and generous whitespace instantly make any web app look 10x cleaner — even without heavy shadows or gradients.',
      'UIDesign'
    ).lastInsertRowid
  );
  const p3 = Number(
    insertPost.run(
      rohanId,
      'Always parameterize your SQL queries and hash passwords with scrypt/bcrypt + unique salts. Security basics are non-negotiable even in college projects!',
      'Backend'
    ).lastInsertRowid
  );
  const p4 = Number(
    insertPost.run(
      ananyaId,
      'Tip for fellow interns: record a crisp 90-second demo video explaining your architecture before posting on LinkedIn. Recruiters love seeing real working flows.',
      'Career'
    ).lastInsertRowid
  );

  const insertComment = db.prepare(
    'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)'
  );
  insertComment.run(p1, priyaId, 'Looks super clean! Excited to see the follow system in action.');
  insertComment.run(p1, rohanId, 'Nice stack choice — zero native dependency headaches with Node SQLite.');
  insertComment.run(p2, aaravId, 'Bookmarking this for my portfolio redesign this weekend!');
  insertComment.run(p3, ananyaId, 'So true! Parameterized queries save so many headaches.');

  const insertLike = db.prepare('INSERT INTO likes (user_id, post_id) VALUES (?, ?)');
  insertLike.run(priyaId, p1);
  insertLike.run(rohanId, p1);
  insertLike.run(ananyaId, p1);
  insertLike.run(aaravId, p2);
  insertLike.run(ananyaId, p2);
  insertLike.run(aaravId, p3);
  insertLike.run(priyaId, p4);

  const insertFollow = db.prepare('INSERT INTO followers (follower_id, following_id) VALUES (?, ?)');
  insertFollow.run(aaravId, priyaId);
  insertFollow.run(aaravId, rohanId);
  insertFollow.run(priyaId, aaravId);
  insertFollow.run(rohanId, aaravId);
  insertFollow.run(ananyaId, priyaId);
}

seed();

module.exports = db;
