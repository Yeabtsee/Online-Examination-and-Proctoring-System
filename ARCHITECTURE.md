# Online Examination & Proctoring System - Architecture Documentation

## Table of Contents
1. [System Overview](#system-overview)
2. [Technology Stack](#technology-stack)
3. [Project Structure](#project-structure)
4. [Database Schema](#database-schema)
5. [Backend Architecture](#backend-architecture)
6. [Frontend Architecture](#frontend-architecture)
7. [Authentication & Authorization](#authentication--authorization)
8. [Key Features](#key-features)
9. [API Reference](#api-reference)
10. [Data Flow](#data-flow)

---

## System Overview

This is a full-stack web application for conducting online exams with integrated proctoring capabilities. The system supports multiple user roles (students, instructors, proctors, admins) with role-based access control and verification workflows.

### Core Capabilities
- **Exam Management**: Create, edit, publish, and delete exams with multiple question types
- **Permission Sharing**: Instructors can share exams with other instructors (view/edit/publish permissions)
- **Proctoring**: Real-time monitoring of exam sessions with snapshot capture and event logging
- **Proctor Assignment**: Assign specific proctors to monitor specific exams
- **User Verification**: Admin-based role verification before users can perform role-specific actions
- **Grading**: Automatic grading for MCQ/True-False, manual grading for short answers
- **Results**: Comprehensive results and analytics for students and instructors

---

## Technology Stack

### Backend
- **Runtime**: Node.js (v20.18.1)
- **Framework**: Express.js
- **Database**: MySQL (with mysql2 driver)
- **Authentication**: JWT (jsonwebtoken)
- **Password Hashing**: bcryptjs
- **File Upload**: Multer
- **Environment**: dotenv

### Frontend
- **Framework**: React.js
- **Routing**: React Router (v6)
- **HTTP Client**: Axios
- **Styling**: Vanilla CSS

### Development Tools
- **Backend**: Nodemon for hot reload
- **Frontend**: Create React App (CRA)

---

## Project Structure

```
css2/
├── backend/
│   ├── config/
│   │   └── database.js              # MySQL connection configuration
│   ├── controllers/
│   │   ├── authController.js        # User authentication & registration
│   │   ├── examController.js        # Exam CRUD & permissions
│   │   ├── questionController.js    # Question CRUD operations
│   │   ├── attemptController.js     # Exam attempts & submissions
│   │   ├── proctoringController.js  # Proctoring events & monitoring
│   │   └── resultController.js      # Results & grading
│   ├── middleware/
│   │   ├── auth.js                  # JWT authentication & role authorization
│   │   └── checkVerified.js         # User verification check middleware
│   ├── routes/
│   │   ├── auth.js                  # Authentication routes
│   │   ├── exams.js                 # Exam management routes
│   │   ├── attempts.js              # Exam attempt routes
│   │   ├── proctoring.js            # Proctoring routes
│   │   └── results.js               # Results routes
│   ├── database/
│   │   └── schema.sql               # Database schema definition
│   ├── uploads/                     # Proctoring snapshots storage
│   ├── server.js                    # Express app entry point
│   ├── .env                         # Environment variables
│   └── package.json
│
├── frontend/
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── components/              # Reusable UI components
│   │   ├── context/
│   │   │   └── AuthContext.js       # Global authentication state
│   │   ├── pages/
│   │   │   ├── Login.js             # Login page
│   │   │   ├── Register.js          # Registration page
│   │   │   ├── Dashboard.js         # Role-based dashboard
│   │   │   ├── ExamList.js          # List exams (role-dependent)
│   │   │   ├── ExamCreate.js        # Create new exam
│   │   │   ├── ExamEdit.js          # Edit exam & questions
│   │   │   ├── ExamTake.js          # Student exam interface
│   │   │   ├── ResultList.js        # View results
│   │   │   ├── ResultDetail.js      # Detailed result view
│   │   │   ├── ProctorMonitor.js    # Live proctoring dashboard
│   │   │   ├── ManagePermissions.js # Instructor permissions management
│   │   │   ├── UserList.js          # Admin user management
│   │   │   └── UserProfile.js       # View/verify user profile
│   │   ├── App.js                   # Main app with routing
│   │   ├── App.css                  # Global styles
│   │   └── index.js                 # React entry point
│   └── package.json
│
└── ARCHITECTURE.md                  # This file
```

---

## Database Schema

### Users Table
```sql
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    role ENUM('student', 'instructor', 'admin', 'proctor') NOT NULL DEFAULT 'student',
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```
- **Purpose**: Store all user accounts
- **Key Fields**: 
  - `role`: Determines user permissions
  - `is_verified`: Admin must verify before role-specific actions allowed

### Exams Table
```sql
CREATE TABLE exams (
    id INT AUTO_INCREMENT PRIMARY KEY,
    instructor_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    duration INT NOT NULL,              -- Minutes
    start_time DATETIME NOT NULL,
    end_time DATETIME NOT NULL,
    is_published BOOLEAN DEFAULT FALSE,
    proctor_id INT NULL,                -- Assigned proctor
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (instructor_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (proctor_id) REFERENCES users(id) ON DELETE SET NULL
);
```
- **Purpose**: Store exam metadata
- **Key Fields**:
  - `instructor_id`: Exam owner
  - `is_published`: Only published exams visible to students
  - `proctor_id`: Restricts monitoring to assigned proctor

### Exam Permissions Table
```sql
CREATE TABLE exam_permissions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    exam_id INT NOT NULL,
    user_id INT NOT NULL,
    can_view BOOLEAN DEFAULT TRUE,
    can_edit BOOLEAN DEFAULT FALSE,
    can_publish BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_permission (exam_id, user_id)
);
```
- **Purpose**: Share exams between instructors
- **Permissions**:
  - `can_view`: Can see exam details
  - `can_edit`: Can modify exam/questions
  - `can_publish`: Can publish exam for students

### Questions Table
```sql
CREATE TABLE questions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    exam_id INT NOT NULL,
    question_text TEXT NOT NULL,
    question_type ENUM('multiple_choice', 'true_false', 'short_answer') NOT NULL,
    points INT DEFAULT 1,
    options JSON,                       -- For multiple choice
    correct_answer TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
);
```
- **Purpose**: Store exam questions
- **Question Types**:
  - `multiple_choice`: options = array of choices, correct_answer = index
  - `true_false`: correct_answer = 'true' or 'false'
  - `short_answer`: correct_answer = expected answer (for reference)

### Exam Attempts Table
```sql
CREATE TABLE exam_attempts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    exam_id INT NOT NULL,
    student_id INT NOT NULL,
    started_at DATETIME NOT NULL,
    submitted_at DATETIME,
    time_remaining INT,
    status ENUM('in_progress', 'submitted', 'auto_submitted', 'expired') DEFAULT 'in_progress',
    is_flagged BOOLEAN DEFAULT FALSE,
    flag_reason TEXT,
    total_score DECIMAL(10, 2),
    max_score DECIMAL(10, 2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_attempt (exam_id, student_id)
);
```
- **Purpose**: Track student exam sessions
- **Key Fields**:
  - `status`: Current attempt state
  - `is_flagged`: Proctor can flag suspicious activity
  - `total_score/max_score`: Set after grading

### Answers Table
```sql
CREATE TABLE answers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    attempt_id INT NOT NULL,
    question_id INT NOT NULL,
    answer_text TEXT,
    is_correct BOOLEAN,
    points_earned DECIMAL(10, 2) DEFAULT 0,
    graded_by INT,                      -- Instructor who graded
    graded_at DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (attempt_id) REFERENCES exam_attempts(id) ON DELETE CASCADE,
    FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
    FOREIGN KEY (graded_by) REFERENCES users(id) ON DELETE SET NULL
);
```
- **Purpose**: Store student answers
- **Grading**:
  - MCQ/True-False: Auto-graded on submission
  - Short answer: Manual grading by instructor

### Proctoring Events Table
```sql
CREATE TABLE proctoring_events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    attempt_id INT NOT NULL,
    event_type ENUM('camera_disabled', 'tab_switch', 'snapshot', 'page_visibility', 'window_blur') NOT NULL,
    event_data JSON,                    -- Snapshot path, timestamp, etc.
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (attempt_id) REFERENCES exam_attempts(id) ON DELETE CASCADE
);
```
- **Purpose**: Log proctoring events during exam
- **Event Types**:
  - `snapshot`: Student webcam capture
  - `tab_switch`, `page_visibility`, `window_blur`: Suspicious activity

---

## Backend Architecture

### Server Entry Point
**File**: `backend/server.js`
- Initializes Express app
- Configures CORS, JSON parsing, static file serving (`/uploads`)
- Mounts route handlers
- Starts server on port 5000

### Database Configuration
**File**: `backend/config/database.js`
- Creates MySQL connection pool using `mysql2/promise`
- Exports promise-based query interface

### Controllers

#### authController.js
Handles user authentication and management:

**Functions**:
- `register(req, res)`: Create new user account
  - Hashes password with bcryptjs
  - Sets `is_verified = FALSE` (except admins)
  - Returns JWT token
- `login(req, res)`: Authenticate user
  - Verifies password
  - Returns JWT with `id`, `email`, `role`, `is_verified`
- `getMe(req, res)`: Get current user profile
- `updateProfile(req, res)`: Update user name/email
- `getAllUsers(req, res)`: List all users (admin only)
- `getUserById(req, res)`: Get specific user (admin only)
- `getProctors(req, res)`: List all proctors (for assignment)
- `verifyUser(req, res)`: Set `is_verified = TRUE` (admin only)

#### examController.js
Handles exam lifecycle and permissions:

**Functions**:
- `getExams(req, res)`: List exams (role-dependent)
  - Students: Only published exams within time window
  - Instructors: Own exams + shared exams (via exam_permissions)
  - Admins: All exams
- `getExam(req, res)`: Get single exam details + permissions
- `createExam(req, res)`: Create new exam
  - Accepts `proctor_id` for assignment
  - Can set initial `permissions` array for sharing
- `updateExam(req, res)`: Modify exam
  - Owner or user with `can_edit` permission
  - Can update `proctor_id`
- `deleteExam(req, res)`: Remove exam (owner only)
- `publishExam(req, res)`: Set `is_published = TRUE`
  - Owner or user with `can_publish` permission
- `addPermission(req, res)`: Grant permission to another instructor
- `removePermission(req, res)`: Revoke permission
- `getPermissions(req, res)`: List permissions given for an exam
- `getReceivedPermissions(req, res)`: List permissions received by current user

#### questionController.js
Handles exam questions:

**Functions**:
- `getQuestions(req, res)`: List questions for an exam
- `addQuestion(req, res)`: Create new question
- `updateQuestion(req, res)`: Modify question
- `deleteQuestion(req, res)`: Remove question

#### attemptController.js
Handles student exam attempts:

**Functions**:
- `startAttempt(req, res)`: Begin exam
  - Creates `exam_attempts` record
  - Returns exam with questions
- `getAttempt(req, res)`: Get attempt details
- `saveAnswer(req, res)`: Save student answer
  - Auto-grades MCQ/True-False
- `submitAttempt(req, res)`: Finalize submission
  - Calculates total score
  - Sets status to 'submitted'

#### proctoringController.js
Handles proctoring functionality:

**Functions**:
- `uploadSnapshot(req, res)`: Save webcam snapshot
  - Uses Multer for file upload
  - Stores in `/uploads` directory
  - Logs as proctoring event
- `logEvent(req, res)`: Record proctoring event
  - Tab switches, window blur, etc.
- `getLiveAttempts(req, res)`: Get active exam sessions
  - For proctors: Filters by `proctor_id`
  - For instructors: Shows their exams
  - For admins: Shows all
- `getEvents(req, res)`: Retrieve proctoring events for an attempt
  - Includes permission checks (instructor/proctor/admin)
- `flagAttempt(req, res)`: Mark attempt as suspicious

#### resultController.js
Handles grading and results:

**Functions**:
- `getResults(req, res)`: List results
  - Students: Their own results
  - Instructors: Results for their exams
  - Admins: All results
- `getResultDetail(req, res)`: Get detailed result with answers
- `gradeAnswer(req, res)`: Manually grade short answer
  - Sets `is_correct`, `points_earned`, `graded_by`
  - Recalculates total score

### Middleware

#### auth.js
**Functions**:
- `authenticate(req, res, next)`: Verify JWT token
  - Extracts token from `Authorization: Bearer <token>` header
  - Decodes JWT and sets `req.user`
- `authorize(...roles)`: Check user role
  - Returns 403 if role doesn't match

#### checkVerified.js
**Functions**:
- `checkVerified(req, res, next)`: Verify user account is verified
  - Queries database for latest `is_verified` status
  - Admins bypass check
  - Returns 403 if not verified

### Routes

#### auth.js
```javascript
POST   /api/auth/register          // Register new user
POST   /api/auth/login             // Login
GET    /api/auth/me                // Get current user (auth)
PUT    /api/auth/profile           // Update profile (auth)
GET    /api/auth/proctors          // List proctors (auth)
GET    /api/auth/users             // List all users (admin)
GET    /api/auth/users/:id         // Get user by ID (admin)
PUT    /api/auth/users/:id/verify  // Verify user (admin)
```

#### exams.js
```javascript
GET    /api/exams                  // List exams (auth, role-based)
POST   /api/exams                  // Create exam (instructor, verified)
GET    /api/exams/available        // Available exams (student)
GET    /api/exams/:id              // Get exam details (auth)
PUT    /api/exams/:id              // Update exam (instructor/owner, verified)
DELETE /api/exams/:id              // Delete exam (instructor/owner, verified)
POST   /api/exams/:id/publish      // Publish exam (instructor, verified)

// Permission management
POST   /api/exams/permissions              // Add permission (instructor, verified)
DELETE /api/exams/permissions              // Remove permission (instructor, verified)
GET    /api/exams/permissions/received     // Get received permissions (instructor, verified)
GET    /api/exams/:exam_id/permissions     // Get given permissions (instructor, verified)

// Questions
POST   /api/exams/:examId/questions        // Add question (instructor, verified)
PUT    /api/exams/questions/:id            // Update question (instructor, verified)
DELETE /api/exams/questions/:id            // Delete question (instructor, verified)
```

#### attempts.js
```javascript
POST   /api/attempts/exams/:id/start  // Start exam (student, verified)
GET    /api/attempts/:id              // Get attempt (auth)
POST   /api/attempts/save-answer      // Save answer (student, verified)
POST   /api/attempts/:id/submit       // Submit exam (student, verified)
```

#### proctoring.js
```javascript
POST   /api/proctoring/snapshot          // Upload snapshot (student)
POST   /api/proctoring/event             // Log event (student)
GET    /api/proctoring/live              // Get live attempts (proctor/instructor/admin, verified)
POST   /api/proctoring/flag              // Flag attempt (proctor/instructor, verified)
GET    /api/proctoring/events/:attemptId // Get events (instructor/admin/proctor, verified)
```

#### results.js
```javascript
GET    /api/results                // List results (auth, role-based)
GET    /api/results/:id            // Get result detail (auth)
POST   /api/results/grade          // Grade answer (instructor)
```

---

## Frontend Architecture

### Context

#### AuthContext.js
**Purpose**: Global authentication state management

**State**:
- `user`: Current user object (id, email, name, role, is_verified)
- `token`: JWT token
- `loading`: Initial auth check status

**Functions**:
- `login(token, userData)`: Store token and user in state + localStorage
- `logout()`: Clear auth state and localStorage

**Usage**: Wrap entire app in `<AuthProvider>`, access via `useAuth()` hook

### Pages

#### Login.js
- Email/password form
- Calls `POST /api/auth/login`
- Stores token in AuthContext
- Redirects to dashboard

#### Register.js
- Registration form with role selection
- Calls `POST /api/auth/register`
- Auto-login after registration
- Redirects to dashboard

#### Dashboard.js
**Purpose**: Role-based home page

**Displays**:
- Verification warning (if unverified)
- Quick action buttons based on role:
  - **Student**: View exams, view results
  - **Instructor**: Create exam, manage exams, manage permissions, view results
  - **Proctor**: Monitor live exams
  - **Admin**: Manage users, view exams
- Statistics (exam counts, attempt counts)

#### ExamList.js
**Purpose**: Display exams based on user role

**For Students**:
- Shows published exams within time window
- "Take Exam" button (if not already attempted)

**For Instructors**:
- Shows own exams + shared exams
- Permission badges (View/Edit/Publish) for shared exams
- Edit/Publish/Delete buttons (permission-dependent)
- "Manage Permissions" button for owned exams

**For Admins**:
- Shows all exams
- Read-only view

#### ExamCreate.js
**Purpose**: Create new exam

**Fields**:
- Title, description, duration
- Start/end time
- Proctor assignment (dropdown)
- Initial permissions (share with other instructors)

**Flow**:
1. Fill form
2. Submit → `POST /api/exams`
3. Redirect to `ExamEdit.js` to add questions

#### ExamEdit.js
**Purpose**: Edit exam details and manage questions

**Sections**:
1. **Exam Details**: Title, description, times, proctor assignment
   - Disabled if user lacks `can_edit` permission
2. **Questions List**: Display all questions
3. **Add Question Form**: Create new question
   - Type selection (MCQ/True-False/Short Answer)
   - Options for MCQ
   - Correct answer
4. **Edit/Delete**: Modify or remove questions

**Permissions**:
- Admins: Read-only
- Non-owners: Require `can_edit` permission
- Published exams with attempts: Cannot edit

#### ExamTake.js
**Purpose**: Student exam interface

**Features**:
- Timer countdown
- Auto-submit on time expiry
- Save answer (auto-saves periodically)
- Proctoring integration:
  - Webcam snapshot capture (every 30s)
  - Tab switch detection
  - Window blur detection
- Navigation between questions
- Submit exam button

**Flow**:
1. Start exam → `POST /api/attempts/exams/:id/start`
2. Answer questions → `POST /api/attempts/save-answer`
3. Log proctoring events → `POST /api/proctoring/event`
4. Upload snapshots → `POST /api/proctoring/snapshot`
5. Submit → `POST /api/attempts/:id/submit`

#### ProctorMonitor.js
**Purpose**: Real-time exam monitoring for proctors

**Features**:
- List of active exam sessions (filtered by proctor assignment)
- For each attempt:
  - Student name/email
  - Exam title
  - Start time
  - Flagged status
- Monitor view:
  - Recent snapshots (last 5)
  - Proctoring events log
  - Flag attempt button

**Data Refresh**: Polls `GET /api/proctoring/live` every 10 seconds

#### ManagePermissions.js
**Purpose**: Instructor permission management

**Tabs**:
1. **Grant Permissions**:
   - Select owned exam
   - Enter instructor email
   - Select permissions (view/edit/publish)
   - Submit → `POST /api/exams/permissions`

2. **Given Permissions**:
   - List of permissions granted
   - Revoke button → `DELETE /api/exams/permissions`

3. **Received Permissions**:
   - List of permissions received from others
   - Shows exam title, grantor, permissions

#### ResultList.js
**Purpose**: Display exam results

**For Students**:
- Own results only
- Shows score, status, submission time

**For Instructors**:
- Results for their exams
- Grade button for ungraded short answers

**For Admins**:
- All results

#### ResultDetail.js
**Purpose**: Detailed result view

**Displays**:
- Student name, exam title
- Score breakdown
- All questions with:
  - Student answer
  - Correct answer
  - Points earned
- Grade button for short answers (instructors only)

**Grading**: `POST /api/results/grade` with `answerId`, `isCorrect`, `points`

#### UserList.js
**Purpose**: Admin user management

**Features**:
- Table of all users
- Filter by role
- View profile button → navigates to `UserProfile.js`

#### UserProfile.js
**Purpose**: View and verify user

**Displays**:
- User ID, name, email, role
- Verification status badge
- Join date

**Admin Actions**:
- "Verify User" button (if unverified)
- Calls `PUT /api/auth/users/:id/verify`
- Refreshes data after verification

---

## Authentication & Authorization

### Authentication Flow
1. **Registration**:
   - User submits credentials + role
   - Backend hashes password, creates user with `is_verified = FALSE`
   - Returns JWT token
   - Frontend stores token in localStorage + AuthContext

2. **Login**:
   - User submits credentials
   - Backend verifies password
   - Returns JWT token with `{id, email, role, is_verified}`
   - Frontend stores token

3. **Authenticated Requests**:
   - Frontend includes token in `Authorization: Bearer <token>` header
   - `authenticate` middleware verifies JWT
   - Sets `req.user` with decoded data

### Authorization Layers

#### Role-Based (authorize middleware)
```javascript
// Example: Only instructors
authorize('instructor')

// Example: Instructors or admins
authorize('instructor', 'admin')
```

#### Verification-Based (checkVerified middleware)
```javascript
// Requires user to be verified (queries DB)
checkVerified
```
- Admins bypass
- Returns 403 if unverified
- Used on all role-specific actions (create exam, take exam, monitor, etc.)

#### Resource-Based (controller logic)
- Exam ownership: Check `exam.instructor_id === userId`
- Permissions: Check `exam_permissions` table
- Attempt ownership: Check `attempt.student_id === userId`

### Complete Request Flow Example
```
Request: POST /api/exams
Headers: Authorization: Bearer <token>

1. authenticate middleware → Decode JWT → req.user = {id, role, ...}
2. authorize('instructor', 'admin') → Check req.user.role
3. checkVerified → Query DB → Check is_verified
4. createExam controller → Business logic → Insert exam
5. Response → JSON
```

---

## Key Features

### 1. Exam Sharing (Instructor Permissions)
**Implementation**:
- **Database**: `exam_permissions` table
- **Backend**: `examController.js` (addPermission, removePermission, getPermissions)
- **Frontend**: `ManagePermissions.js`

**Workflow**:
1. Instructor A creates exam
2. Instructor A grants permission to Instructor B via `ManagePermissions.js`
3. Backend creates `exam_permissions` record
4. Instructor B sees exam in `ExamList.js` with permission badges
5. Instructor B can edit/publish based on granted permissions

### 2. Proctor Assignment
**Implementation**:
- **Database**: `exams.proctor_id` column
- **Backend**: 
  - `authController.getProctors()` - List proctors
  - `examController` - Handle `proctor_id` in create/update
  - `proctoringController.getLiveAttempts()` - Filter by proctor
- **Frontend**: `ExamCreate.js`, `ExamEdit.js` (proctor dropdown)

**Workflow**:
1. Instructor creates/edits exam and assigns Proctor A
2. Backend saves `proctor_id`
3. When exam is active, only Proctor A sees it in `ProctorMonitor.js`
4. Other proctors cannot monitor this exam

### 3. User Verification
**Implementation**:
- **Database**: `users.is_verified` column
- **Middleware**: `checkVerified.js`
- **Backend**: `authController.verifyUser()`
- **Frontend**: `UserProfile.js` (verify button), `Dashboard.js` (warning banner)

**Workflow**:
1. User registers with role → `is_verified = FALSE`
2. User can login but gets 403 on role-specific actions
3. Admin views user profile → sees "Unverified" badge
4. Admin clicks "Verify User" → Backend sets `is_verified = TRUE`
5. User can now perform role-specific actions

### 4. Real-Time Proctoring
**Implementation**:
- **Database**: `proctoring_events` table
- **Backend**: `proctoringController.js`
- **Frontend**: `ExamTake.js` (event logging), `ProctorMonitor.js` (monitoring)

**Student Side (ExamTake.js)**:
- Webcam snapshot every 30 seconds → `POST /api/proctoring/snapshot`
- Tab switch detection → `POST /api/proctoring/event`
- Window blur detection → `POST /api/proctoring/event`
- Page visibility change → `POST /api/proctoring/event`

**Proctor Side (ProctorMonitor.js)**:
- Polls `GET /api/proctoring/live` every 10 seconds
- Views recent snapshots
- Views event log
- Can flag suspicious attempts

### 5. Automatic Grading
**Implementation**:
- **Backend**: `attemptController.saveAnswer()`, `attemptController.submitAttempt()`

**Logic**:
- **Multiple Choice**: Compare student answer index with `correct_answer`
- **True/False**: Compare student answer with `correct_answer`
- **Short Answer**: Mark as ungraded, requires manual grading

**Manual Grading**:
- Instructor views `ResultDetail.js`
- For each short answer, clicks "Grade" button
- Sets `is_correct` and `points_earned`
- Backend recalculates `total_score`

---

## API Reference

### Response Formats

**Success**:
```json
{
  "message": "Success message",
  "data": { ... }  // or "user", "exam", "results", etc.
}
```

**Error**:
```json
{
  "error": "Error message"
}
```

### Common Error Codes
- `400`: Bad request (validation errors)
- `401`: Unauthorized (no token or invalid token)
- `403`: Forbidden (insufficient permissions or unverified)
- `404`: Not found
- `500`: Server error

### Authentication Headers
All protected routes require:
```
Authorization: Bearer <jwt_token>
```

---

## Data Flow

### Student Taking Exam

```
1. Student clicks "Take Exam"
   └─> ExamTake.js
       └─> POST /api/attempts/exams/:id/start
           └─> attemptController.startAttempt()
               ├─> Create exam_attempts record
               ├─> Fetch exam + questions
               └─> Return to frontend

2. Student answers questions
   └─> ExamTake.js (auto-save every 30s)
       └─> POST /api/attempts/save-answer
           └─> attemptController.saveAnswer()
               ├─> Upsert answer record
               ├─> Auto-grade if MCQ/True-False
               └─> Return success

3. Proctoring events logged in parallel
   ├─> Snapshots: POST /api/proctoring/snapshot (Multer → uploads/)
   ├─> Tab switches: POST /api/proctoring/event
   └─> Window blurs: POST /api/proctoring/event

4. Student submits exam
   └─> POST /api/attempts/:id/submit
       └─> attemptController.submitAttempt()
           ├─> Calculate total_score
           ├─> Set status = 'submitted'
           └─> Return success
```

### Instructor Grading

```
1. Instructor views results
   └─> ResultList.js
       └─> GET /api/results
           └─> resultController.getResults()
               └─> Return attempts for instructor's exams

2. Instructor clicks result
   └─> ResultDetail.js
       └─> GET /api/results/:id
           └─> resultController.getResultDetail()
               ├─> Fetch attempt + answers + questions
               └─> Return detailed result

3. For ungraded short answers
   └─> Click "Grade" button
       └─> POST /api/results/grade
           └─> resultController.gradeAnswer()
               ├─> Update answer (is_correct, points_earned, graded_by)
               ├─> Recalculate total_score
               └─> Return success
```

### Proctor Monitoring

```
1. Proctor opens monitor
   └─> ProctorMonitor.js
       └─> GET /api/proctoring/live (every 10s)
           └─> proctoringController.getLiveAttempts()
               ├─> Filter by proctor_id if proctor role
               └─> Return active attempts

2. Proctor clicks "Monitor" on attempt
   └─> GET /api/proctoring/events/:attemptId
       └─> proctoringController.getEvents()
           ├─> Verify proctor is assigned to exam
           ├─> Fetch proctoring_events
           └─> Return events (snapshots + logs)

3. Proctor flags attempt
   └─> POST /api/proctoring/flag
       └─> proctoringController.flagAttempt()
           ├─> Verify proctor assignment
           ├─> Set is_flagged = TRUE
           └─> Return success
```

---

## Development Guidelines

### Adding New Features

#### 1. Database Changes
- Modify `backend/database/schema.sql`
- Create migration script if needed
- Run migration on database

#### 2. Backend Implementation
- Add controller functions in appropriate file
- Add routes in appropriate route file
- Add middleware if needed
- Protect routes with `authenticate`, `authorize`, `checkVerified` as needed

#### 3. Frontend Implementation
- Create page component in `src/pages/`
- Add route in `App.js`
- Add navigation links in relevant pages (Dashboard, etc.)
- Use `useAuth()` to access user data
- Use Axios for API calls

### Common Patterns

#### Protected Route (Backend)
```javascript
router.post('/endpoint', 
  authenticate,                    // Verify JWT
  authorize('role1', 'role2'),    // Check role
  checkVerified,                  // Check verification
  controllerFunction              // Business logic
);
```

#### API Call (Frontend)
```javascript
const response = await axios.get('/api/endpoint');
// Token automatically included via Axios interceptor in AuthContext
```

#### Role-Based UI
```jsx
{user?.role === 'instructor' && (
  <button>Instructor Only Action</button>
)}
```

### Environment Variables
**Backend** (`.env`):
```
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASS=yourpassword
DB_NAME=exam_system
JWT_SECRET=yoursecretkey
JWT_EXPIRE=7d
```

---

## Testing

### Manual Testing Workflow
1. Register users with different roles
2. Admin verifies non-admin users
3. Instructor creates exam with proctor assignment
4. Instructor shares exam with another instructor
5. Student takes exam
6. Proctor monitors exam
7. Instructor grades results

### Testing User Verification
```bash
# Register unverified user
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"pass123","name":"Test","role":"instructor"}'

# Try to create exam (should fail with 403)
curl -X POST http://localhost:5000/api/exams \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"title":"Test","duration":60,"start_time":"2026-01-02T10:00","end_time":"2026-01-02T11:00"}'

# Admin verifies user
curl -X PUT http://localhost:5000/api/auth/users/:id/verify \
  -H "Authorization: Bearer <admin_token>"

# Try again (should succeed)
```

---

## Deployment Considerations

### Backend
- Set environment variables
- Run database migrations
- Install dependencies: `npm install`
- Start: `npm start` or `node server.js`
- Consider process manager (PM2) for production

### Frontend
- Update API base URL in Axios configuration
- Build: `npm run build`
- Serve static files via nginx or hosting service
- Configure CORS on backend for frontend domain

### Database
- Create production database
- Run schema.sql
- Set up regular backups
- Configure connection pooling

---

## Troubleshooting

### Common Issues

**"Invalid token" errors**:
- Check JWT_SECRET matches between requests
- Verify token hasn't expired (default 7 days)
- Clear localStorage and re-login

**"Access denied" errors**:
- Verify user role matches required roles
- Check `is_verified` status
- Confirm resource ownership (exam, attempt, etc.)

**Proctoring not working**:
- Check webcam permissions in browser
- Verify uploads directory exists and is writable
- Check Multer configuration in proctoringController.js

**Exams not appearing**:
- Verify exam `is_published = TRUE`
- Check start/end times
- For shared exams, verify `exam_permissions` record exists

---

## Security Considerations

- Passwords hashed with bcryptjs (salt rounds: 10)
- JWT tokens with expiration
- Role-based access control at route level
- Resource ownership checks in controllers
- Input validation on all endpoints
- SQL injection prevented via parameterized queries
- File upload restrictions (size, type)
- CORS configuration for production

---

## Future Enhancements

Potential features to add:
- Email notifications (verification, exam published, results available)
- Bulk user import (CSV)
- Question banks / templates
- Exam analytics dashboard
- Export results to PDF/CSV
- Multi-language support
- Mobile app
- Video recording during exam (full session)
- AI-based cheating detection

---

**Document Version**: 1.0  
**Last Updated**: 2026-01-01  

