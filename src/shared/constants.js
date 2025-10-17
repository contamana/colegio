const SESSION_STATES = {
  LOBBY: 'LOBBY',
  WAITING: 'WAITING',
  QUESTION: 'QUESTION',
  QUESTION_RESULTS: 'QUESTION_RESULTS',
  FINAL_RESULTS: 'FINAL_RESULTS',
  ENDED: 'ENDED'
};

const CLIENT_EVENTS = {
  LOGIN: 'client:login',
  SUBMIT_ANSWER: 'client:submit_answer',
  REQUEST_STATE: 'client:request_state',
  PING: 'client:ping'
};

const SERVER_EVENTS = {
  LOGIN_SUCCESS: 'server:login_success',
  LOGIN_ERROR: 'server:login_error',
  STATE_UPDATE: 'server:state_update',
  SESSION_STATE_CHANGE: 'server:session_state_change',
  QUESTION_START: 'server:question_start',
  ANSWER_SUBMITTED: 'server:answer_submitted',
  QUESTION_RESULTS: 'server:question_results',
  FINAL_LEADERBOARD: 'server:final_leaderboard',
  RECONNECTED: 'server:reconnected',
  PONG: 'server:pong'
};

module.exports = {
  SESSION_STATES,
  CLIENT_EVENTS,
  SERVER_EVENTS
};
