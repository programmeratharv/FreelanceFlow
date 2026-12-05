
# FreelanceFlow 🚀

A full-stack freelance project management platform designed to help freelancers manage their clients, projects, tasks, time tracking, and invoices in one place.

## ✨ Features

- **Dashboard Analytics** — View business statistics, revenue, project status, and upcoming deadlines.
- **Client Management** — Create, view, edit, and delete client records.
- **Project Management** — Organize projects and track their progress.
- **Task Management** — Create tasks, set priorities, and manage deadlines.
- **Time Tracking** — Track working hours with timers or manual time entries.
- **Invoice Management** — Create, update, and manage invoices.
- **Authentication** — User registration and login with protected API routes.

## 🛠️ Tech Stack

### Frontend
- React.js
- CSS
- Axios
- Vite

### Backend
- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT Authentication

## 📁 Project Structure

```text
FreelanceFlow/
├── backend/
│   ├── config/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   └── server.js
│
├── frontend/
│   └── src/
│       ├── api/
│       └── components/
│
├── .gitignore
└── README.md
```

## ⚙️ Installation

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd FreelanceFlow
```

### 2. Install backend dependencies

```bash
cd backend
npm install
```

### 3. Configure backend environment variables

Create a `.env` file inside the backend folder and add the required database connection, authentication secret, and port settings.

### 4. Start the backend

```bash
npm run dev
```

### 5. Install frontend dependencies

Open another terminal:

```bash
cd frontend
npm install
```

### 6. Start the frontend

```bash
npm run dev
```

## 🔐 Security

Never commit `.env` files, database credentials, or authentication secrets to GitHub.

## 👨‍💻 Author

**Atharv Srivastava**

- GitHub: https://github.com/programmeratharv

---

Built with ❤️ using React, Node.js, Express, and MongoDB.
