const { v4: uuidv4 } = require('uuid');
const { SESSION_STATES } = require('../shared/constants');

class SessionManager {
  constructor() {
    this.sessions = new Map();
    this.clients = new Map();
    this.userSessions = new Map();
  }

  createSession(sessionId = null) {
    const id = sessionId || uuidv4();
    const session = {
      id,
      state: SESSION_STATES.LOBBY,
      participants: new Map(),
      currentQuestion: null,
      questionIndex: -1,
      questions: [],
      answers: new Map(),
      scores: new Map(),
      createdAt: Date.now()
    };
    this.sessions.set(id, session);
    return session;
  }

  getSession(sessionId) {
    return this.sessions.get(sessionId);
  }

  getAllSessions() {
    return Array.from(this.sessions.values());
  }

  addParticipant(sessionId, username, socketId) {
    const session = this.getSession(sessionId);
    if (!session) {
      return null;
    }

    const userId = uuidv4();
    const participant = {
      id: userId,
      username,
      socketId,
      joinedAt: Date.now(),
      currentAnswer: null,
      hasAnswered: false,
      score: 0,
      stars: 0
    };

    session.participants.set(userId, participant);
    session.scores.set(userId, 0);
    
    this.clients.set(socketId, { sessionId, userId });
    this.userSessions.set(userId, sessionId);

    return participant;
  }

  getParticipant(sessionId, userId) {
    const session = this.getSession(sessionId);
    return session ? session.participants.get(userId) : null;
  }

  updateParticipantSocket(userId, newSocketId) {
    const sessionId = this.userSessions.get(userId);
    if (!sessionId) return false;

    const session = this.getSession(sessionId);
    if (!session) return false;

    const participant = session.participants.get(userId);
    if (!participant) return false;

    const oldSocketId = participant.socketId;
    if (oldSocketId) {
      this.clients.delete(oldSocketId);
    }

    participant.socketId = newSocketId;
    this.clients.set(newSocketId, { sessionId, userId });

    return true;
  }

  getClientInfo(socketId) {
    return this.clients.get(socketId);
  }

  removeClient(socketId) {
    const clientInfo = this.clients.get(socketId);
    if (clientInfo) {
      const { sessionId, userId } = clientInfo;
      const session = this.getSession(sessionId);
      if (session) {
        const participant = session.participants.get(userId);
        if (participant) {
          participant.socketId = null;
        }
      }
    }
    this.clients.delete(socketId);
  }

  updateSessionState(sessionId, newState) {
    const session = this.getSession(sessionId);
    if (!session) return false;

    session.state = newState;
    return true;
  }

  startQuestion(sessionId, question, questionIndex) {
    const session = this.getSession(sessionId);
    if (!session) return false;

    session.state = SESSION_STATES.QUESTION;
    session.currentQuestion = question;
    session.questionIndex = questionIndex;
    session.answers.clear();

    session.participants.forEach(participant => {
      participant.hasAnswered = false;
      participant.currentAnswer = null;
    });

    return true;
  }

  submitAnswer(sessionId, userId, answerId) {
    const session = this.getSession(sessionId);
    if (!session) return { success: false, error: 'Session not found' };

    const participant = session.participants.get(userId);
    if (!participant) return { success: false, error: 'Participant not found' };

    if (participant.hasAnswered) {
      return { success: false, error: 'Already answered' };
    }

    if (session.state !== SESSION_STATES.QUESTION) {
      return { success: false, error: 'Not accepting answers' };
    }

    participant.hasAnswered = true;
    participant.currentAnswer = answerId;
    session.answers.set(userId, {
      answerId,
      timestamp: Date.now()
    });

    return { success: true };
  }

  revealResults(sessionId) {
    const session = this.getSession(sessionId);
    if (!session) return null;

    session.state = SESSION_STATES.QUESTION_RESULTS;

    const currentQuestion = session.currentQuestion;
    if (!currentQuestion) return null;

    const results = {
      questionId: currentQuestion.id,
      questionText: currentQuestion.text,
      correctAnswerId: currentQuestion.correctAnswer,
      answers: []
    };

    session.participants.forEach((participant, userId) => {
      const answer = session.answers.get(userId);
      if (answer && answer.answerId === currentQuestion.correctAnswer) {
        const points = 100;
        participant.score += points;
        session.scores.set(userId, participant.score);
        participant.stars += 1;
      }

      results.answers.push({
        userId,
        username: participant.username,
        answerId: answer ? answer.answerId : null,
        correct: answer ? answer.answerId === currentQuestion.correctAnswer : false,
        score: participant.score
      });
    });

    return results;
  }

  getFinalLeaderboard(sessionId) {
    const session = this.getSession(sessionId);
    if (!session) return null;

    const leaderboard = [];
    session.participants.forEach((participant, userId) => {
      leaderboard.push({
        userId,
        username: participant.username,
        score: participant.score,
        stars: participant.stars,
        rank: 0
      });
    });

    leaderboard.sort((a, b) => b.score - a.score);
    
    leaderboard.forEach((entry, index) => {
      entry.rank = index + 1;
    });

    return leaderboard;
  }

  getSessionState(sessionId, userId) {
    const session = this.getSession(sessionId);
    if (!session) return null;

    const participant = session.participants.get(userId);
    if (!participant) return null;

    return {
      sessionId: session.id,
      state: session.state,
      participant: {
        id: participant.id,
        username: participant.username,
        score: participant.score,
        stars: participant.stars,
        hasAnswered: participant.hasAnswered
      },
      currentQuestion: session.currentQuestion ? {
        id: session.currentQuestion.id,
        text: session.currentQuestion.text,
        options: session.currentQuestion.options,
        questionNumber: session.questionIndex + 1,
        totalQuestions: session.questions.length
      } : null,
      participantCount: session.participants.size
    };
  }
}

module.exports = SessionManager;
