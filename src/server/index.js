const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const SessionManager = require('./sessionManager');
const { CLIENT_EVENTS, SERVER_EVENTS, SESSION_STATES } = require('../shared/constants');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const sessionManager = new SessionManager();

app.use(express.static(path.join(__dirname, '../../public')));
app.use('/node_modules', express.static(path.join(__dirname, '../../node_modules')));
app.use(express.json());

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../../public/index.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, '../../public/admin.html'));
});

app.get('/test-db', (req, res) => {
  res.sendFile(path.join(__dirname, '../../test-db-service.html'));
});

app.post('/api/sessions', (req, res) => {
  const session = sessionManager.createSession();
  res.json({ sessionId: session.id });
});

app.get('/api/sessions/:sessionId', (req, res) => {
  const session = sessionManager.getSession(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }
  res.json(session);
});

app.post('/api/sessions/:sessionId/start', (req, res) => {
  const { questions } = req.body;
  const session = sessionManager.getSession(req.params.sessionId);
  
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  session.questions = questions || [];
  session.state = SESSION_STATES.WAITING;

  io.to(req.params.sessionId).emit(SERVER_EVENTS.SESSION_STATE_CHANGE, {
    state: SESSION_STATES.WAITING,
    participantCount: session.participants.size
  });

  res.json({ success: true });
});

app.post('/api/sessions/:sessionId/question/:questionIndex', (req, res) => {
  const { sessionId, questionIndex } = req.params;
  const session = sessionManager.getSession(sessionId);

  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const qIndex = parseInt(questionIndex);
  if (qIndex < 0 || qIndex >= session.questions.length) {
    return res.status(400).json({ error: 'Invalid question index' });
  }

  const question = session.questions[qIndex];
  sessionManager.startQuestion(sessionId, question, qIndex);

  io.to(sessionId).emit(SERVER_EVENTS.QUESTION_START, {
    question: {
      id: question.id,
      text: question.text,
      options: question.options,
      questionNumber: qIndex + 1,
      totalQuestions: session.questions.length
    }
  });

  res.json({ success: true });
});

app.post('/api/sessions/:sessionId/reveal', (req, res) => {
  const results = sessionManager.revealResults(req.params.sessionId);
  
  if (!results) {
    return res.status(404).json({ error: 'Session not found' });
  }

  io.to(req.params.sessionId).emit(SERVER_EVENTS.QUESTION_RESULTS, results);

  res.json({ success: true, results });
});

app.post('/api/sessions/:sessionId/end', (req, res) => {
  const session = sessionManager.getSession(req.params.sessionId);
  
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  session.state = SESSION_STATES.FINAL_RESULTS;
  const leaderboard = sessionManager.getFinalLeaderboard(req.params.sessionId);

  io.to(req.params.sessionId).emit(SERVER_EVENTS.FINAL_LEADERBOARD, {
    leaderboard
  });

  res.json({ success: true, leaderboard });
});

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on(CLIENT_EVENTS.LOGIN, async (data) => {
    const { sessionId, username, userId } = data;

    if (!sessionId || !username) {
      socket.emit(SERVER_EVENTS.LOGIN_ERROR, {
        error: 'Session ID and username are required'
      });
      return;
    }

    let session = sessionManager.getSession(sessionId);
    if (!session) {
      session = sessionManager.createSession(sessionId);
    }

    if (userId) {
      const existingParticipant = sessionManager.getParticipant(sessionId, userId);
      if (existingParticipant) {
        sessionManager.updateParticipantSocket(userId, socket.id);
        socket.join(sessionId);

        const state = sessionManager.getSessionState(sessionId, userId);
        socket.emit(SERVER_EVENTS.RECONNECTED, {
          participant: existingParticipant,
          state
        });

        io.to(sessionId).emit(SERVER_EVENTS.STATE_UPDATE, {
          participantCount: session.participants.size,
          participants: Array.from(session.participants.values()).map(p => ({
            id: p.id,
            username: p.username,
            score: p.score
          }))
        });

        console.log('Client reconnected:', username, userId);
        return;
      }
    }

    const participant = sessionManager.addParticipant(sessionId, username, socket.id);
    
    if (!participant) {
      socket.emit(SERVER_EVENTS.LOGIN_ERROR, {
        error: 'Failed to join session'
      });
      return;
    }

    socket.join(sessionId);

    const state = sessionManager.getSessionState(sessionId, participant.id);
    socket.emit(SERVER_EVENTS.LOGIN_SUCCESS, {
      participant: {
        id: participant.id,
        username: participant.username,
        score: participant.score,
        stars: participant.stars
      },
      state
    });

    io.to(sessionId).emit(SERVER_EVENTS.STATE_UPDATE, {
      participantCount: session.participants.size,
      participants: Array.from(session.participants.values()).map(p => ({
        id: p.id,
        username: p.username,
        score: p.score
      }))
    });

    console.log('Client logged in:', username, participant.id);
  });

  socket.on(CLIENT_EVENTS.SUBMIT_ANSWER, (data) => {
    const { answerId } = data;
    const clientInfo = sessionManager.getClientInfo(socket.id);

    if (!clientInfo) {
      socket.emit('error', { message: 'Not logged in' });
      return;
    }

    const { sessionId, userId } = clientInfo;
    const result = sessionManager.submitAnswer(sessionId, userId, answerId);

    if (result.success) {
      socket.emit(SERVER_EVENTS.ANSWER_SUBMITTED, {
        answerId,
        success: true
      });

      const session = sessionManager.getSession(sessionId);
      io.to(sessionId).emit(SERVER_EVENTS.STATE_UPDATE, {
        answeredCount: session.answers.size,
        totalParticipants: session.participants.size
      });
    } else {
      socket.emit('error', { message: result.error });
    }
  });

  socket.on(CLIENT_EVENTS.REQUEST_STATE, () => {
    const clientInfo = sessionManager.getClientInfo(socket.id);
    if (!clientInfo) {
      socket.emit('error', { message: 'Not logged in' });
      return;
    }

    const { sessionId, userId } = clientInfo;
    const state = sessionManager.getSessionState(sessionId, userId);
    
    if (state) {
      socket.emit(SERVER_EVENTS.STATE_UPDATE, state);
    }
  });

  socket.on(CLIENT_EVENTS.PING, () => {
    socket.emit(SERVER_EVENTS.PONG, { timestamp: Date.now() });
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
    sessionManager.removeClient(socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Client interface: http://localhost:${PORT}`);
  console.log(`Admin interface: http://localhost:${PORT}/admin`);
});
