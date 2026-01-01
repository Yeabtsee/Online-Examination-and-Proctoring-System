# Online Examination & Proctoring System

A production-ready online examination system with basic proctoring capabilities.

## Tech Stack

- **Frontend**: React 18 with React Router
- **Backend**: Node.js + Express
- **Database**: MySQL
- **Authentication**: JWT (JSON Web Tokens)

## Project Structure

```
css2/
├── backend/          # Express API server
├── frontend/         # React application
└── README.md
```

## Features

### Phase 1 (Current)
- User authentication (Student, Instructor, Admin)
- Exam creation and management
- Online exam taking with timer
- Basic proctoring (webcam, snapshots, tab switching detection)
- Auto-grading for objective questions
- Manual grading interface

## Setup Instructions

### Backend Setup

1. Navigate to backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Configure database in `config/database.js`:
   - Update MySQL connection credentials

4. Run database migrations:
```bash
npm run migrate
```

5. Start the server:
```bash
npm start
```

Server runs on `http://localhost:5000`

### Frontend Setup

1. Navigate to frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm start
```

Application runs on `http://localhost:3000`

## API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user

### Exams (Instructor)
- `GET /api/exams` - List all exams
- `POST /api/exams` - Create exam
- `GET /api/exams/:id` - Get exam details
- `PUT /api/exams/:id` - Update exam
- `DELETE /api/exams/:id` - Delete exam
- `POST /api/exams/:id/publish` - Publish exam

### Exam Taking (Student)
- `GET /api/exams/available` - Get available exams
- `POST /api/exams/:id/start` - Start exam attempt
- `GET /api/attempts/:id` - Get attempt details
- `POST /api/attempts/:id/submit` - Submit exam

### Proctoring
- `POST /api/proctoring/snapshot` - Upload snapshot
- `POST /api/proctoring/event` - Log proctoring event

### Results
- `GET /api/results` - Get results (role-based)
- `POST /api/results/:attemptId/grade` - Grade attempt (Instructor)

## Database Schema

See `backend/database/schema.sql` for complete schema definition.

## Design Decisions

1. **JWT Authentication**: Stateless, scalable, works well with REST APIs
2. **Separated Concerns**: Clear MVC structure in backend, component-based frontend
3. **RESTful API**: Standard HTTP methods and status codes
4. **Proctoring Events**: Event-based logging for extensibility
5. **Auto-submit**: Timer-based submission prevents time manipulation

## Future Enhancements (Phase 2+)

- AI-based cheating detection
- Screen recording
- Audio monitoring
- Advanced analytics
- Question banks
- Exam templates

