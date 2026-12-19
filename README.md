# CodeAlpha_SocialMediaPlatform — PulseNet

A full-stack mini Social Media Platform built for **CodeAlpha Full Stack Development Internship — Task 2**.

## Features
- **User Profiles:** Dedicated profile pages with avatar, bio, location, follower/following/post counts, and edit profile support
- **Posts & Comments:** Create posts with optional hashtags, delete your own posts, and add comments inline
- **Like & Follow System:** Toggle likes with live counters, follow/unfollow users, and switch between **All Posts** and **Following** feeds
- **Trending Tags:** Filter feed posts by clicking any hashtag or trending tag
- **Authentication:** Secure registration & login with salted `scrypt` password hashing and HMAC-signed tokens

## Tech Stack
- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Node.js, Express.js
- **Database:** SQLite (`node:sqlite`) — tables for `users`, `posts`, `comments`, `likes`, and `followers`

## Getting Started
```bash
npm install
npm start
```
Open **http://localhost:3002** in your browser.

### Demo Credentials
- **Email:** `demo@codealpha.tech` (`aarav`) — Password: `demo123`
- Additional seeded accounts: `priya@codealpha.tech`, `rohan@codealpha.tech`, `ananya@codealpha.tech` (all password: `demo123`)

## API Endpoints
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Log in |
| GET | `/api/posts` | Get feed (`?feed=all\|following&tag=...`) |
| POST | `/api/posts` | Create post (Auth) |
| DELETE | `/api/posts/:id` | Delete own post (Auth) |
| POST | `/api/posts/:id/like` | Toggle like (Auth) |
| POST | `/api/posts/:id/comments` | Add comment (Auth) |
| GET | `/api/users/suggestions` | List users to follow |
| GET | `/api/users/:username` | View profile & posts |
| PUT | `/api/users/me` | Update own profile (Auth) |
| POST | `/api/users/:id/follow` | Toggle follow (Auth) |
