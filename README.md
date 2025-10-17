# Educational Quiz Application with Real-Time Sync

A real-time quiz application with client workflow UI featuring login, waiting room, question presentation, and leaderboard functionality.

## Features

### Client Features
1. **Anonymous Login Flow** - Users can join quiz sessions with just a username and session ID
2. **Waiting Room** - Real-time participant count updates while waiting for quiz to start
3. **Question Presentation** - Interactive question screens with single-submission answer buttons
4. **Answer Feedback** - Per-question results showing correct/incorrect answers
5. **Final Leaderboard** - Complete ranking with personal position, score, and stars earned
6. **Graceful Reconnection** - Automatic state recovery after disconnection

### Technical Features
- Real-time synchronization using Socket.IO
- **Session State Management** with comprehensive state model
- **Cross-Tab Synchronization** using BroadcastChannel with localStorage fallback
- **Client-side SQL.js persistence layer** with localStorage and IndexedDB fallback
- **Event-driven architecture** with publish/subscribe pattern
- Persistent session storage for reconnection handling
- Comprehensive database schema for sessions, questions, clients, and submissions
- **State API** with 35+ utility methods for actions, subscriptions, and queries
- Mobile-responsive UI
- Clean, modern interface

## Installation

```bash
npm install
```

## Usage

### Start the Server

```bash
npm start
```

The server will start on port 3000 (or the PORT environment variable if set).

### Access the Application

- **Client Interface**: http://localhost:3000
- **Admin Interface**: http://localhost:3000/admin
- **State Management Demo**: http://localhost:3000/state-example.html
- **State Management Tests**: http://localhost:3000/test-state-management.html

### Running a Quiz Session

1. Open the admin interface at http://localhost:3000/admin
2. Click "Create New Session" to generate a session ID
3. (Optional) Add custom questions or use the sample questions
4. Share the client URL with participants (shown in the session info box)
5. Participants join by entering the session ID and their name
6. Click "Start Session" to move participants to the waiting room
7. Click "Show Next Question" to display a question
8. Wait for participants to answer
9. Click "Reveal Results" to show the correct answer and update scores
10. Repeat steps 7-9 for all questions
11. Click "End Session & Show Leaderboard" to display final rankings

## Architecture

### Server Components

- **Express Server** (`src/server/index.js`) - HTTP server and API endpoints
- **Session Manager** (`src/server/sessionManager.js`) - Manages quiz sessions, participants, and state
- **Socket.IO Integration** - Real-time bidirectional communication

### Client Components

- **Client Application** (`public/client.js`) - Quiz participant interface
- **Admin Panel** (`public/admin.js`) - Quiz management interface
- **Database Service** (`public/db-service.js`) - SQL.js persistence layer with automatic storage
- **Shared Constants** (`src/shared/constants.js`) - Event types and state definitions

### Communication Flow

```
Client → Socket.IO → Server → Session Manager → State Update → Socket.IO → All Clients
```

### Session States

- `LOBBY` - Initial state, accepting participants
- `WAITING` - Quiz starting, waiting room active
- `QUESTION` - Active question, accepting answers
- `QUESTION_RESULTS` - Showing question feedback
- `FINAL_RESULTS` - Quiz ended, showing leaderboard
- `ENDED` - Session completed

## API Endpoints

### REST API

- `POST /api/sessions` - Create a new session
- `GET /api/sessions/:sessionId` - Get session details
- `POST /api/sessions/:sessionId/start` - Start a session
- `POST /api/sessions/:sessionId/question/:questionIndex` - Show a question
- `POST /api/sessions/:sessionId/reveal` - Reveal question results
- `POST /api/sessions/:sessionId/end` - End session and show leaderboard

### Socket.IO Events

#### Client → Server
- `client:login` - Join a session
- `client:submit_answer` - Submit an answer
- `client:request_state` - Request current state
- `client:ping` - Keep-alive ping

#### Server → Client
- `server:login_success` - Login confirmed
- `server:login_error` - Login failed
- `server:reconnected` - Reconnection successful
- `server:state_update` - State change notification
- `server:session_state_change` - Session state changed
- `server:question_start` - New question started
- `server:answer_submitted` - Answer recorded
- `server:question_results` - Question results available
- `server:final_leaderboard` - Final rankings available
- `server:pong` - Ping response

## Data Persistence

The application uses a client-side SQL.js database for comprehensive data persistence:

### Persistence Features
- **Automatic Initialization**: Database created or loaded on startup
- **Dual Storage Strategy**: localStorage (primary) with IndexedDB fallback
- **Schema Migrations**: Version-controlled database schema
- **Comprehensive Storage**: Sessions, questions, clients, and answer submissions
- **Auto-save**: Database state persisted after each operation

See [SQLJS_PERSISTENCE_README.md](SQLJS_PERSISTENCE_README.md) for complete documentation.

## Reconnection Handling

The application handles disconnections gracefully:

1. Client state is saved to SQL.js database (or localStorage as fallback)
2. On reconnection, client automatically attempts to rejoin the session
3. Server updates the socket ID for the existing participant
4. Client receives current state and continues from where they left off
5. Disconnection overlay is shown while reconnecting
6. Full quiz history available in database after session ends

## Scoring System

- Correct answer: +100 points and +1 star
- Incorrect answer: No points
- Final ranking based on total score

## Development

### Project Structure

```
project/
├── src/
│   ├── server/
│   │   ├── index.js           # Main server file
│   │   └── sessionManager.js  # Session management logic
│   └── shared/
│       └── constants.js       # Shared constants
├── public/
│   ├── index.html            # Client interface
│   ├── client.js             # Client logic
│   ├── db-service.js         # SQL.js persistence layer
│   ├── styles.css            # Client styles
│   ├── admin.html            # Admin interface
│   ├── admin.js              # Admin logic
│   └── admin-styles.css      # Admin styles
├── package.json
├── README.md
└── SQLJS_PERSISTENCE_README.md  # Database documentation
```

### Adding New Features

To add new features:

1. Update constants in `src/shared/constants.js` if adding new events
2. Update session manager in `src/server/sessionManager.js` for server logic
3. Add Socket.IO event handlers in `src/server/index.js`
4. Update client logic in `public/client.js`
5. Update UI components in `public/index.html` and `public/styles.css`

## Session State Management

This application includes a comprehensive session state management system with real-time cross-tab synchronization:

### Key Features
- **Cross-tab synchronization** using BroadcastChannel (with localStorage fallback)
- **Complete state model** tracking admin control flow, questions, timers, and client statuses
- **Event-driven architecture** with 14 action types and pub/sub pattern
- **Database integration** with automatic event broadcasting
- **StateAPI** with 35+ utility methods for easy integration

### Documentation
- **[SESSION_STATE_MANAGEMENT.md](SESSION_STATE_MANAGEMENT.md)** - Complete API reference
- **[STATE_BUS_IMPLEMENTATION.md](STATE_BUS_IMPLEMENTATION.md)** - Implementation details
- **[INTEGRATION_GUIDE.md](INTEGRATION_GUIDE.md)** - Integration examples
- **[QUICKSTART_STATE_BUS.md](QUICKSTART_STATE_BUS.md)** - Quick start guide

### Demo & Tests
- Open `http://localhost:3000/state-example.html` for interactive demo
- Open `http://localhost:3000/test-state-management.html` for automated tests (19 tests)
- Try opening multiple tabs to see cross-tab synchronization in action

## Browser Support

- Modern browsers with ES6+ support
- WebAssembly support required for SQL.js (Chrome 57+, Firefox 52+, Safari 11+, Edge 16+)
- BroadcastChannel support recommended (Chrome 54+, Firefox 38+, Safari 15.4+, Edge 79+)
- Automatic fallback to localStorage events for older browsers
- WebSocket support required for Socket.IO
- localStorage or IndexedDB support required for persistence

## License

MIT
