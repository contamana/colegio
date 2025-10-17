# Learning Playoffs - Admin Workflow

Educational quiz application with comprehensive admin workflow for managing sessions, questions, and real-time client interactions.

## Features

### 1. Admin Authentication
- Secure login screen with predefined credentials
- Session management with expiration
- Protected admin routes

**Default Credentials:**
- Username: `admin`
- Password: `admin123`

### 2. Session Configuration
- Create named quiz sessions
- Configure question duration (10-300 seconds)
- Session status tracking (pending, active, completed)
- Persistent session state

### 3. Question Management
- Create questions with three answer options
- Mark correct answer with visual indicators
- Real-time question list with previews
- Edit and delete capabilities
- Questions persisted in SQL.js database

### 4. Real-time Client Roster
- Live display of connected clients
- Status indicators (waiting, answering, answered)
- Client avatars and connection timestamps
- Mock client generator for testing

### 5. Session Control
- Start/stop session controls
- Dispatch questions to clients
- Live countdown timer for each question
- Automatic vote locking on timeout
- Real-time voting status (total, answered, pending)

### 6. Results View
- Per-question results with answer distribution
- Client-by-client answer tracking
- Correctness indicators
- Star awards for correct answers
- Detailed results table

### 7. Leaderboard
- Final session rankings
- Score calculation based on correct answers
- Star rating system (up to 5 stars)
- Accuracy percentage
- Winner highlighting

### 8. Session Reset
- Clear answers and scores
- Reset client statuses
- Preserve questions for reuse
- Confirmation dialogs for safety

## Tech Stack

- **Frontend:** Vanilla JavaScript (ES6+), HTML5, CSS3
- **Database:** SQL.js (SQLite in browser)
- **Storage:** LocalStorage for persistence
- **Sync:** Event-based system (simulated real-time)

## File Structure

```
/
├── index.html              # Login page
├── admin.html              # Admin dashboard
├── assets/
│   ├── css/
│   │   └── admin.css       # Styles
│   ├── js/
│   │   ├── auth.js         # Authentication logic
│   │   ├── database.js     # SQL.js database layer
│   │   ├── sync-service.js # Real-time sync simulation
│   │   └── admin.js        # Main admin controller
│   └── lib/
│       ├── sql-wasm.js     # SQL.js library
│       └── sql-wasm.wasm   # WebAssembly binary
├── .gitignore
├── LICENSE
└── README.md
```

## Usage

### Getting Started

1. Open `index.html` in a web browser
2. Login with default credentials (admin / admin123)
3. Create a new session in the "Session Configuration" tab
4. Add questions in the "Questions" tab
5. View clients in the "Client Roster" tab (use "Add Mock Clients" for testing)
6. Start the session in "Session Control" tab
7. Dispatch questions and monitor voting
8. View results and leaderboard

### Creating a Session

1. Navigate to "Session Configuration" tab
2. Enter a session name (e.g., "Math Quiz - Week 1")
3. Set question duration in seconds (default: 60)
4. Click "Create Session"

### Adding Questions

1. Navigate to "Questions" tab
2. Enter question text
3. Enter three answer options
4. Select the radio button next to the correct answer
5. Click "Add Question"

### Running a Session

1. Navigate to "Session Control" tab
2. Click "Start Session"
3. Click "Dispatch" next to a question to send it to clients
4. Monitor the countdown timer and voting status
5. After timeout, click "View Results" to see answers
6. Click "End Session" when complete

### Viewing Results

- **Per-Question:** Click "View Results" next to any dispatched question
- **Final Leaderboard:** Navigate to "Leaderboard" tab after session ends

## Database Schema

### Tables

**sessions**
- id, name, duration, status, created_at, started_at, ended_at

**questions**
- id, session_id, question_text, answer_1, answer_2, answer_3, correct_answer, order_index, created_at

**clients**
- id, client_id, nickname, status, connected_at, last_seen

**answers**
- id, client_id, question_id, answer_index, is_correct, answered_at

**scores**
- id, client_id, session_id, total_score, correct_answers, total_answers, stars, updated_at

**config**
- key, value, updated_at

## Architecture

### Authentication Flow
1. User enters credentials on `index.html`
2. Validated against predefined credentials
3. Session token stored in localStorage
4. Token validated on `admin.html` load
5. Automatic redirect if unauthorized

### Database Layer
- SQL.js provides SQLite database in browser
- All data persisted to localStorage on changes
- Schema automatically created on first run
- Export/import functionality for data portability

### Sync Service
- Event-based communication system
- LocalStorage events for cross-tab sync
- Polling for real-time updates (2-second interval)
- Custom event emitters for component communication

### Admin Controller
- Central orchestrator for all admin functions
- Tab-based navigation
- Real-time UI updates
- Form validation and error handling

## Development

### Running Locally

Simply open `index.html` in a modern web browser. No build step or server required.

Supported browsers:
- Chrome 57+
- Firefox 52+
- Safari 11+
- Edge 16+

### Testing

Use the "Add Mock Clients" button to simulate connected clients for testing the roster, voting, and results features.

### Extending

To add new features:

1. **Database:** Add tables/columns in `database.js` `createSchema()`
2. **Sync:** Add event types in `sync-service.js`
3. **UI:** Add tabs/sections in `admin.html`
4. **Logic:** Add methods in `admin.js` `AdminController`

## Security Notes

This is a demonstration application. For production use:

1. Replace hardcoded credentials with proper authentication
2. Add server-side validation
3. Implement real WebSocket/SSE for sync
4. Add CSRF protection
5. Sanitize all user inputs
6. Use HTTPS
7. Implement proper session management
8. Add rate limiting

## License

Apache License 2.0 - See LICENSE file

## Contributing

This is an educational project. Feel free to fork and enhance!

## Future Enhancements

- Multi-admin support
- Question bank/templates
- Export results to CSV/PDF
- Image support in questions
- Timer customization per question
- Real WebSocket integration
- Client-side application
- Analytics dashboard
- Question difficulty levels
- Team-based scoring
