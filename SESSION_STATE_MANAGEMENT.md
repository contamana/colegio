# Session State Management and Communication Bus

This document describes the real-time session state management and communication bus implementation for the quiz application.

## Overview

The system provides a comprehensive solution for managing quiz session state with real-time synchronization across multiple browser tabs and windows. It consists of four main components:

1. **SyncBus** - Cross-tab communication layer using BroadcastChannel with localStorage fallback
2. **SessionState** - Session state model representing the complete quiz state
3. **SessionStateManager** - State management and action dispatch system
4. **StateAPI** - High-level utility API for easy integration

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Application                          │
│                     (Admin/Client UI)                       │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│                       StateAPI                              │
│        (High-level utility methods for actions)             │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│                  SessionStateManager                        │
│          (Dispatch actions, manage state)                   │
└─────────────┬─────────────────────────┬─────────────────────┘
              │                         │
              ▼                         ▼
┌─────────────────────┐     ┌─────────────────────────────────┐
│      SyncBus        │     │       DatabaseService           │
│  (Cross-tab sync)   │     │   (SQL.js persistence)          │
└─────────────────────┘     └─────────────────────────────────┘
```

## Components

### 1. SyncBus (`sync-bus.js`)

**Purpose**: Provides cross-tab/window communication for state synchronization.

**Features**:
- Uses BroadcastChannel API for modern browsers
- Automatic fallback to localStorage events for older browsers
- Publish/subscribe pattern
- Message deduplication
- Tab-specific identifiers

**Usage**:

```javascript
// Get or create a sync bus
const syncBus = syncBusManager.getBus('default');

// Subscribe to specific message types
const unsubscribe = syncBus.subscribe('client:joined', (payload, metadata) => {
  console.log('Client joined:', payload);
});

// Subscribe to all messages
syncBus.subscribeAll((payload, metadata) => {
  console.log('Message received:', metadata.type, payload);
});

// Publish messages
syncBus.publish('client:joined', {
  clientId: 'client-123',
  username: 'John Doe'
});

// Cleanup
unsubscribe();
syncBus.close();
```

### 2. SessionState (`session-state.js`)

**Purpose**: Represents the complete state of a quiz session.

**State Model**:

```javascript
{
  sessionId: string,
  phase: SessionPhase,           // created, waiting, active, question, revealing, results, ended
  createdAt: number,
  startedAt: number | null,
  endedAt: number | null,
  
  questions: Array,              // Array of question objects
  currentQuestionIndex: number,  // -1 if no active question
  currentQuestion: Object | null,
  
  timer: {
    active: boolean,
    startedAt: number | null,
    duration: number,
    remaining: number,
    type: string | null          // 'question', 'countdown', etc.
  },
  
  clients: Map<clientId, {
    id: string,
    username: string,
    score: number,
    stars: number,
    status: ClientStatus,        // connected, disconnected, answering, answered, waiting
    joinedAt: number,
    lastActiveAt: number,
    answers: Map,
    hasAnsweredCurrent: boolean
  }>,
  
  metadata: {
    totalQuestions: number,
    completedQuestions: number,
    participantCount: number
  }
}
```

**Enums**:

```javascript
SessionPhase = {
  CREATED: 'created',
  WAITING: 'waiting',
  ACTIVE: 'active',
  QUESTION: 'question',
  REVEALING: 'revealing',
  RESULTS: 'results',
  ENDED: 'ended'
}

ClientStatus = {
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  ANSWERING: 'answering',
  ANSWERED: 'answered',
  WAITING: 'waiting'
}

ActionType = {
  SESSION_CREATED: 'session:created',
  SESSION_STARTED: 'session:started',
  SESSION_ENDED: 'session:ended',
  SESSION_RESET: 'session:reset',
  QUESTION_STARTED: 'question:started',
  QUESTION_REVEALED: 'question:revealed',
  QUESTION_COMPLETED: 'question:completed',
  CLIENT_JOINED: 'client:joined',
  CLIENT_LEFT: 'client:left',
  CLIENT_ANSWERED: 'client:answered',
  CLIENT_SCORE_UPDATED: 'client:score_updated',
  CLIENT_STATUS_CHANGED: 'client:status_changed',
  TIMER_STARTED: 'timer:started',
  TIMER_UPDATED: 'timer:updated',
  TIMER_EXPIRED: 'timer:expired',
  STATE_SYNC: 'state:sync'
}
```

**Methods**:

```javascript
const state = new SessionState(sessionId);

// Modify state
state.setPhase(SessionPhase.ACTIVE);
state.addQuestion(questionData);
state.setCurrentQuestion(index);
state.addClient(clientId, clientData);
state.updateClient(clientId, updates);
state.recordAnswer(clientId, questionId, answer);
state.startTimer(duration, type);
state.updateTimer();
state.stopTimer();

// Query state
const client = state.getClient(clientId);
const leaderboard = state.getLeaderboard();
const answeredCount = state.getAnsweredCount();

// Serialization
const json = state.toJSON();
const newState = SessionState.fromJSON(json);
```

### 3. SessionStateManager (`session-state.js`)

**Purpose**: Manages multiple session states and coordinates state changes with synchronization.

**Usage**:

```javascript
const stateManager = new SessionStateManager(syncBus, dbService);

// Create a session
const state = stateManager.createSession('session-123');

// Dispatch actions (automatically syncs and persists)
stateManager.dispatch({
  type: ActionType.SESSION_STARTED,
  sessionId: 'session-123'
});

stateManager.dispatch({
  type: ActionType.CLIENT_JOINED,
  sessionId: 'session-123',
  clientId: 'client-456',
  clientData: { username: 'John', score: 0, stars: 0 }
});

// Subscribe to actions
const unsubscribe = stateManager.subscribe(ActionType.CLIENT_JOINED, (action) => {
  console.log('Client joined:', action.payload);
});

// Subscribe to all actions
stateManager.subscribeToAll((action) => {
  console.log('Action dispatched:', action.type);
});

// Query state
const session = stateManager.getSession('session-123');
const currentSession = stateManager.getCurrentSession();

// Load from database
await stateManager.loadStateFromDB('session-123');

// Force sync
stateManager.syncState('session-123');
```

### 4. StateAPI (`state-api.js`)

**Purpose**: Provides high-level utility methods for common operations.

**Usage**:

```javascript
// Initialize
const { api, manager, syncBus } = StateAPIFactory.create(dbService);

// Session actions
api.startSession(sessionId);
api.endSession(sessionId);
api.resetSession(sessionId);

// Question actions
api.startQuestion(sessionId, questionIndex, timer);
api.revealQuestion(sessionId);
api.completeQuestion(sessionId);

// Client actions
api.joinClient(sessionId, clientId, clientData);
api.leaveClient(sessionId, clientId);
api.submitAnswer(sessionId, clientId, questionId, answer);
api.updateClientScore(sessionId, clientId, score, stars);
api.updateClientStatus(sessionId, clientId, status);

// Timer actions
api.startTimer(sessionId, duration, timerType);

// Event subscriptions
api.onSessionStarted((action) => console.log('Session started'));
api.onQuestionStarted((action) => console.log('Question started'));
api.onClientJoined((action) => console.log('Client joined'));
api.onClientAnswered((action) => console.log('Answer submitted'));
api.onAnyAction((action) => console.log('Any action:', action.type));

// Query methods
const session = api.getSession(sessionId);
const client = api.getClient(sessionId, clientId);
const leaderboard = api.getLeaderboard(sessionId);
const answeredCount = api.getAnsweredCount(sessionId);
const currentQuestion = api.getCurrentQuestion(sessionId);
const timer = api.getTimer(sessionId);

// Sync
api.syncState(sessionId);

// Cleanup
api.unsubscribeAll();
```

## Database Integration

The DatabaseService has been enhanced to broadcast changes via the SyncBus:

**Database Events**:
- `db:session_created` - New session created
- `db:session_updated` - Session updated
- `db:session_state_updated` - Session state changed
- `db:session_question_updated` - Current question changed
- `db:session_deleted` - Session deleted
- `db:client_joined` - New client joined
- `db:client_updated` - Client data updated
- `db:client_score_updated` - Client score updated
- `db:client_deleted` - Client left/deleted
- `db:question_created` - New question created
- `db:question_updated` - Question updated
- `db:answer_submitted` - Answer submitted
- `db:all_data_cleared` - All data cleared

**Integration**:

```javascript
// Initialize database with sync bus
const dbService = new DatabaseService();
await dbService.initialize();

const syncBus = syncBusManager.getBus('default');
dbService.setSyncBus(syncBus);

// Now all database operations will broadcast events
dbService.saveClient(clientData);  // Broadcasts db:client_joined
dbService.saveSubmission(data);    // Broadcasts db:answer_submitted
dbService.updateClientScore(id, score, stars);  // Broadcasts db:client_score_updated
```

## Complete Example

```javascript
// Initialize system
const dbService = new DatabaseService();
await dbService.initialize();

const syncBus = syncBusManager.getBus('default');
dbService.setSyncBus(syncBus);

const stateManager = new SessionStateManager(syncBus, dbService);
const stateAPI = new StateAPI(stateManager);

// Create session
const sessionId = 'quiz-session-1';
stateManager.createSession(sessionId);

// Save to database
dbService.saveSession({
  id: sessionId,
  state: SessionPhase.CREATED,
  createdAt: Date.now(),
  questionCount: 3,
  currentQuestionIndex: -1
});

// Subscribe to events
stateAPI.onClientJoined((action) => {
  console.log('New client:', action.payload.clientData.username);
  updateParticipantList();
});

stateAPI.onQuestionStarted((action) => {
  console.log('Question started:', action.payload.questionIndex);
  displayQuestion(action.payload.questionIndex);
});

stateAPI.onClientAnswered((action) => {
  console.log('Answer submitted by:', action.payload.clientId);
  updateAnswerCount();
});

// Admin actions
stateAPI.startSession(sessionId);
stateAPI.startQuestion(sessionId, 0, 30000); // 30 seconds

// Client actions
const clientId = 'client-' + Date.now();
stateAPI.joinClient(sessionId, clientId, {
  username: 'Alice',
  score: 0,
  stars: 0
});

// Save to database
dbService.saveClient({
  id: clientId,
  sessionId: sessionId,
  username: 'Alice',
  score: 0,
  stars: 0,
  joinedAt: Date.now(),
  lastActiveAt: Date.now()
});

// Submit answer
stateAPI.submitAnswer(sessionId, clientId, 'question-1', { answerId: 'b' });

// Save submission to database
dbService.saveSubmission({
  clientId: clientId,
  questionId: 'question-1',
  answerId: 'b',
  isCorrect: true,
  submittedAt: Date.now(),
  pointsEarned: 10
});

// Update score
stateAPI.updateClientScore(sessionId, clientId, 10, 1);
dbService.updateClientScore(clientId, 10, 1);

// Query state
const session = stateAPI.getSession(sessionId);
const leaderboard = stateAPI.getLeaderboard(sessionId);
const answeredCount = stateAPI.getAnsweredCount(sessionId);

console.log('Session phase:', session.phase);
console.log('Leaderboard:', leaderboard);
console.log('Answered:', answeredCount, '/', session.clients.size);
```

## Cross-Tab Synchronization

The system automatically synchronizes state across all open tabs/windows of the application:

1. **Automatic Sync**: Any state change in one tab is immediately broadcast to all other tabs
2. **Database Changes**: Database operations also trigger sync events
3. **Reconnection**: Tabs can request state sync after reconnection
4. **No Server Required**: All synchronization happens client-side

**Testing Cross-Tab Sync**:

1. Open `state-example.html` in multiple browser tabs
2. Create a session in one tab
3. Join clients in different tabs
4. Observe real-time updates across all tabs
5. Check the event log to see broadcast messages

## Best Practices

1. **Always use StateAPI** for actions instead of direct state manipulation
2. **Subscribe to events** at application initialization
3. **Enable database sync** by calling `dbService.setSyncBus(syncBus)`
4. **Handle disconnections** gracefully by requesting state sync on reconnect
5. **Clean up subscriptions** when components unmount
6. **Use action types** from the ActionType enum for consistency
7. **Persist to database** after state changes for durability
8. **Request state sync** periodically for long-running sessions

## Browser Compatibility

- **BroadcastChannel**: Supported in Chrome 54+, Firefox 38+, Safari 15.4+, Edge 79+
- **localStorage events**: Supported in all modern browsers (fallback mechanism)
- **SQL.js**: Requires WebAssembly support (all modern browsers)

## Performance Considerations

- State changes are batched and synchronized efficiently
- Database saves are asynchronous and don't block the UI
- Event subscribers run independently to prevent blocking
- Timer updates can be throttled for better performance
- Large states are serialized lazily

## Demo

Open `public/state-example.html` in a browser to see an interactive demo of the session state management system. The demo includes:

- Session creation and control
- Question management
- Client simulation
- Real-time event log
- State visualization
- Cross-tab synchronization test

## Files

- `public/sync-bus.js` - BroadcastChannel synchronization layer
- `public/session-state.js` - Session state model and manager
- `public/state-api.js` - High-level utility API
- `public/db-service.js` - Database service with sync integration
- `public/state-example.html` - Interactive demo
- `SESSION_STATE_MANAGEMENT.md` - This documentation

## Future Enhancements

Potential improvements for future development:

1. Conflict resolution for concurrent edits
2. State versioning and history
3. Optimistic updates with rollback
4. State compression for large sessions
5. WebSocket server sync for multi-device support
6. State persistence to cloud storage
7. Real-time analytics and monitoring
8. State snapshots and time-travel debugging
