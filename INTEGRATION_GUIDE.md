# Integration Guide for Session State Management

This guide shows how to integrate the session state management system into existing admin and client interfaces.

## Quick Start

### 1. Include Required Scripts

Add these scripts to your HTML files in this order:

```html
<!-- SQL.js for database -->
<script src="/node_modules/sql.js/dist/sql-wasm.js"></script>

<!-- Core services -->
<script src="db-service.js"></script>
<script src="sync-bus.js"></script>
<script src="session-state.js"></script>
<script src="state-api.js"></script>

<!-- Your application code -->
<script src="admin.js"></script>
<!-- or -->
<script src="client.js"></script>
```

### 2. Initialize in Application

```javascript
// Global initialization
let dbService;
let stateAPI;
let currentSessionId;

async function initStateManagement() {
  // Initialize database
  dbService = new DatabaseService();
  await dbService.initialize();
  
  // Create state management system
  const { api, manager, syncBus } = StateAPIFactory.create(dbService);
  stateAPI = api;
  
  // Connect database to sync bus
  dbService.setSyncBus(syncBus);
  
  console.log('State management initialized');
  return stateAPI;
}
```

## Admin Interface Integration

### Creating a Session

```javascript
// Replace existing session creation code
async function createSession() {
  const sessionId = generateSessionId();
  currentSessionId = sessionId;
  
  // Create in state manager
  const state = stateAPI.stateManager.createSession(sessionId);
  
  // Persist to database
  dbService.saveSession({
    id: sessionId,
    state: SessionPhase.CREATED,
    createdAt: Date.now(),
    questionCount: questions.length,
    currentQuestionIndex: -1
  });
  
  // Save questions
  questions.forEach((q, index) => {
    const questionData = {
      id: `q-${sessionId}-${index}`,
      sessionId: sessionId,
      questionIndex: index,
      text: q.text,
      options: q.options,
      correctAnswer: q.correctAnswer,
      createdAt: Date.now()
    };
    
    state.addQuestion(questionData);
    dbService.saveQuestion(questionData);
  });
  
  console.log('Session created:', sessionId);
}
```

### Starting a Session

```javascript
// Replace existing start session code
function startSession() {
  stateAPI.startSession(currentSessionId);
  dbService.updateSessionState(currentSessionId, SessionPhase.ACTIVE);
  
  // Update UI
  updateAdminUI();
}
```

### Starting a Question

```javascript
// Replace existing question start code
function startQuestion(questionIndex) {
  const timerDuration = 30000; // 30 seconds
  
  stateAPI.startQuestion(currentSessionId, questionIndex, timerDuration);
  dbService.updateSessionQuestionIndex(currentSessionId, questionIndex);
  
  // Update UI
  displayCurrentQuestion(questionIndex);
  startTimerUI(timerDuration);
}
```

### Revealing Answers

```javascript
// Replace existing reveal logic
function revealAnswer() {
  stateAPI.revealQuestion(currentSessionId);
  
  // Get current question
  const session = stateAPI.getSession(currentSessionId);
  const question = session.currentQuestion;
  
  // Display correct answer
  showCorrectAnswer(question.correctAnswer);
  
  // Calculate scores
  const submissions = dbService.getSubmissionsForQuestion(question.id);
  submissions.forEach(sub => {
    if (sub.is_correct) {
      const currentClient = dbService.getClient(sub.client_id);
      const newScore = currentClient.score + 10;
      const newStars = Math.floor(newScore / 20);
      
      stateAPI.updateClientScore(currentSessionId, sub.client_id, newScore, newStars);
      dbService.updateClientScore(sub.client_id, newScore, newStars);
    }
  });
}
```

### Monitoring Participants

```javascript
// Subscribe to client events
function setupParticipantMonitoring() {
  stateAPI.onClientJoined((action) => {
    const { clientId, clientData } = action.payload;
    console.log('Client joined:', clientData.username);
    updateParticipantList();
  });
  
  stateAPI.onClientLeft((action) => {
    const { clientId } = action.payload;
    console.log('Client left:', clientId);
    updateParticipantList();
  });
  
  stateAPI.onClientAnswered((action) => {
    const { clientId } = action.payload;
    console.log('Answer received from:', clientId);
    updateAnswerCount();
  });
}

function updateParticipantList() {
  const session = stateAPI.getSession(currentSessionId);
  const participantList = document.getElementById('participant-list');
  
  participantList.innerHTML = '';
  session.clients.forEach(client => {
    const li = document.createElement('li');
    li.textContent = `${client.username} - Score: ${client.score}`;
    if (client.hasAnsweredCurrent) {
      li.classList.add('answered');
    }
    participantList.appendChild(li);
  });
}

function updateAnswerCount() {
  const answeredCount = stateAPI.getAnsweredCount(currentSessionId);
  const session = stateAPI.getSession(currentSessionId);
  const total = session.clients.size;
  
  document.getElementById('answer-count').textContent = `${answeredCount}/${total} answered`;
}
```

### Displaying Leaderboard

```javascript
function showLeaderboard() {
  stateAPI.completeQuestion(currentSessionId);
  
  const leaderboard = stateAPI.getLeaderboard(currentSessionId);
  const leaderboardDiv = document.getElementById('leaderboard');
  
  leaderboardDiv.innerHTML = '<h2>Leaderboard</h2>';
  const ol = document.createElement('ol');
  
  leaderboard.forEach(entry => {
    const li = document.createElement('li');
    li.innerHTML = `
      <span class="username">${entry.username}</span>
      <span class="score">${entry.score} points</span>
      <span class="stars">${'⭐'.repeat(entry.stars)}</span>
    `;
    ol.appendChild(li);
  });
  
  leaderboardDiv.appendChild(ol);
}
```

## Client Interface Integration

### Joining a Session

```javascript
// Replace existing login/join code
async function joinSession(username, sessionId) {
  const clientId = generateClientId();
  
  // Join via state API
  stateAPI.joinClient(sessionId, clientId, {
    username,
    score: 0,
    stars: 0
  });
  
  // Persist to database
  dbService.saveClient({
    id: clientId,
    sessionId,
    username,
    score: 0,
    stars: 0,
    joinedAt: Date.now(),
    lastActiveAt: Date.now()
  });
  
  // Save to localStorage for reconnection
  localStorage.setItem('clientId', clientId);
  localStorage.setItem('sessionId', sessionId);
  localStorage.setItem('username', username);
  
  return clientId;
}
```

### Listening for Questions

```javascript
// Subscribe to question events
function setupQuestionListeners() {
  stateAPI.onQuestionStarted((action) => {
    const { questionIndex } = action.payload;
    const session = stateAPI.getSession(action.payload.sessionId);
    const question = session.currentQuestion;
    
    displayQuestion(question);
    
    // Start timer if present
    if (session.timer.active) {
      startClientTimer(session.timer.duration);
    }
  });
  
  stateAPI.onQuestionRevealed((action) => {
    const session = stateAPI.getSession(action.payload.sessionId);
    const question = session.currentQuestion;
    
    showCorrectAnswer(question.correctAnswer);
    disableAnswerButtons();
  });
}

function displayQuestion(question) {
  const questionDiv = document.getElementById('question');
  questionDiv.innerHTML = `
    <h2>${question.text}</h2>
    <div class="options">
      ${question.options.map(opt => `
        <button class="option-btn" data-id="${opt.id}" onclick="selectAnswer('${opt.id}')">
          ${opt.text}
        </button>
      `).join('')}
    </div>
  `;
}
```

### Submitting Answers

```javascript
// Replace existing answer submission
async function selectAnswer(answerId) {
  const clientId = localStorage.getItem('clientId');
  const sessionId = localStorage.getItem('sessionId');
  const session = stateAPI.getSession(sessionId);
  const question = session.currentQuestion;
  
  // Check if already answered
  const client = stateAPI.getClient(sessionId, clientId);
  if (client.hasAnsweredCurrent) {
    console.log('Already answered this question');
    return;
  }
  
  // Submit via state API
  stateAPI.submitAnswer(sessionId, clientId, question.id, { answerId });
  
  // Persist to database
  const isCorrect = answerId === question.correctAnswer;
  dbService.saveSubmission({
    clientId,
    questionId: question.id,
    answerId,
    isCorrect,
    submittedAt: Date.now(),
    pointsEarned: isCorrect ? 10 : 0
  });
  
  // Update UI
  highlightSelectedAnswer(answerId);
  disableAnswerButtons();
  showFeedback('Answer submitted!');
}
```

### Displaying Score

```javascript
// Subscribe to score updates
function setupScoreListener() {
  const clientId = localStorage.getItem('clientId');
  const sessionId = localStorage.getItem('sessionId');
  
  stateAPI.onClientScoreUpdated((action) => {
    if (action.payload.clientId === clientId) {
      updateScoreDisplay(action.payload.score, action.payload.stars);
    }
  });
}

function updateScoreDisplay(score, stars) {
  document.getElementById('score').textContent = score;
  document.getElementById('stars').textContent = '⭐'.repeat(stars);
}
```

### Viewing Leaderboard

```javascript
function displayLeaderboard() {
  const sessionId = localStorage.getItem('sessionId');
  const clientId = localStorage.getItem('clientId');
  const leaderboard = stateAPI.getLeaderboard(sessionId);
  
  const leaderboardDiv = document.getElementById('leaderboard');
  leaderboardDiv.innerHTML = '<h2>Final Results</h2>';
  
  const ol = document.createElement('ol');
  leaderboard.forEach(entry => {
    const li = document.createElement('li');
    li.className = entry.id === clientId ? 'current-user' : '';
    li.innerHTML = `
      <span class="rank">#${entry.rank}</span>
      <span class="username">${entry.username}</span>
      <span class="score">${entry.score} points</span>
    `;
    ol.appendChild(li);
  });
  
  leaderboardDiv.appendChild(ol);
}
```

### Reconnection Handling

```javascript
// Check for existing session on load
async function handleReconnection() {
  const clientId = localStorage.getItem('clientId');
  const sessionId = localStorage.getItem('sessionId');
  const username = localStorage.getItem('username');
  
  if (clientId && sessionId && username) {
    try {
      // Try to load session from database
      await stateAPI.stateManager.loadStateFromDB(sessionId);
      
      // Update client status
      stateAPI.updateClientStatus(sessionId, clientId, ClientStatus.CONNECTED);
      
      // Sync state across tabs
      stateAPI.syncState(sessionId);
      
      // Navigate to appropriate screen based on state
      const session = stateAPI.getSession(sessionId);
      navigateToStateScreen(session.phase);
      
      console.log('Reconnected successfully');
    } catch (error) {
      console.error('Reconnection failed:', error);
      // Fall back to login screen
      showLoginScreen();
    }
  } else {
    showLoginScreen();
  }
}
```

## Cross-Tab Synchronization

The system automatically handles cross-tab synchronization. No additional code needed!

```javascript
// Tab 1: Admin starts question
stateAPI.startQuestion(sessionId, 0, 30000);

// Tab 2: Client automatically receives update
// (via onQuestionStarted subscription)

// Tab 3: Another admin tab automatically sees the change
// (via onQuestionStarted subscription)
```

## State Queries

```javascript
// Get current session state
const session = stateAPI.getSession(sessionId);
console.log('Current phase:', session.phase);
console.log('Participants:', session.clients.size);

// Get specific client
const client = stateAPI.getClient(sessionId, clientId);
console.log('Client score:', client.score);
console.log('Has answered:', client.hasAnsweredCurrent);

// Get answer statistics
const answeredCount = stateAPI.getAnsweredCount(sessionId);
const totalClients = session.clients.size;
console.log(`${answeredCount}/${totalClients} have answered`);

// Get current question
const question = stateAPI.getCurrentQuestion(sessionId);
console.log('Current question:', question.text);

// Get timer state
const timer = stateAPI.getTimer(sessionId);
if (timer.active) {
  console.log(`Time remaining: ${timer.remaining}ms`);
}
```

## Best Practices

1. **Initialize once**: Call `initStateManagement()` once at application startup
2. **Set up subscriptions early**: Subscribe to events during initialization
3. **Use StateAPI methods**: Don't modify state directly
4. **Persist important changes**: Save to database after state changes
5. **Handle errors**: Wrap database and state operations in try-catch
6. **Clean up**: Unsubscribe when components unmount
7. **Test cross-tab sync**: Open multiple tabs during development
8. **Use localStorage**: Save client data for reconnection

## Migration from Existing Code

### Before (Socket.IO only)

```javascript
socket.on('server:question_start', (data) => {
  displayQuestion(data.question);
});

socket.emit('client:submit_answer', {
  questionId: qId,
  answerId: aId
});
```

### After (State Management + Socket.IO)

```javascript
// Subscribe to state changes (works across tabs)
stateAPI.onQuestionStarted((action) => {
  const question = action.payload.currentQuestion;
  displayQuestion(question);
});

// Submit answer (updates local state + broadcasts)
stateAPI.submitAnswer(sessionId, clientId, qId, { answerId: aId });
dbService.saveSubmission({...});

// Socket.IO can still be used for server communication
// State management handles client-side synchronization
```

## Troubleshooting

### State not syncing across tabs
- Verify BroadcastChannel is supported or localStorage fallback is working
- Check browser console for errors
- Ensure all tabs are on the same origin

### Database not persisting
- Check if `dbService.initialize()` was called
- Verify SQL.js library is loaded
- Check browser storage quotas

### Events not firing
- Verify subscriptions are set up before actions are dispatched
- Check that correct session ID is used
- Ensure StateAPI is initialized

## Examples

See these files for complete examples:
- `public/state-example.html` - Interactive demo with all features
- `test-state-management.html` - Automated tests
- `SESSION_STATE_MANAGEMENT.md` - Complete API documentation

## Next Steps

1. Replace existing session management with StateAPI
2. Add event subscriptions for real-time updates
3. Test cross-tab synchronization
4. Add reconnection handling
5. Remove redundant Socket.IO events (if any)
6. Test with multiple clients
7. Deploy and monitor
