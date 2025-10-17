/**
 * Database Layer using SQL.js
 * Handles all data persistence for the admin panel
 */

class Database {
  constructor() {
    this.db = null;
    this.SQL = null;
    this.initialized = false;
  }

  async initialize() {
    try {
      console.log('Initializing SQL.js...');
      this.SQL = await initSqlJs({
        locateFile: file => `assets/lib/${file}`
      });

      const savedData = localStorage.getItem('quiz_database');
      if (savedData) {
        const buf = this.base64ToBuffer(savedData);
        this.db = new this.SQL.Database(buf);
        console.log('Database restored from localStorage');
      } else {
        this.db = new this.SQL.Database();
        this.createSchema();
        console.log('New database created');
      }

      this.initialized = true;
      return true;
    } catch (error) {
      console.error('Database initialization error:', error);
      throw error;
    }
  }

  createSchema() {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        duration INTEGER DEFAULT 60,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        started_at DATETIME,
        ended_at DATETIME
      );
    `);

    this.db.run(`
      CREATE TABLE IF NOT EXISTS questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id INTEGER,
        question_text TEXT NOT NULL,
        answer_1 TEXT NOT NULL,
        answer_2 TEXT NOT NULL,
        answer_3 TEXT NOT NULL,
        correct_answer INTEGER NOT NULL,
        order_index INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (session_id) REFERENCES sessions(id)
      );
    `);

    this.db.run(`
      CREATE TABLE IF NOT EXISTS clients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_id TEXT UNIQUE NOT NULL,
        nickname TEXT NOT NULL,
        status TEXT DEFAULT 'waiting',
        connected_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    this.db.run(`
      CREATE TABLE IF NOT EXISTS answers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_id TEXT NOT NULL,
        question_id INTEGER NOT NULL,
        answer_index INTEGER NOT NULL,
        is_correct INTEGER NOT NULL,
        answered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (client_id) REFERENCES clients(client_id),
        FOREIGN KEY (question_id) REFERENCES questions(id)
      );
    `);

    this.db.run(`
      CREATE TABLE IF NOT EXISTS scores (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_id TEXT NOT NULL,
        session_id INTEGER,
        total_score INTEGER DEFAULT 0,
        correct_answers INTEGER DEFAULT 0,
        total_answers INTEGER DEFAULT 0,
        stars INTEGER DEFAULT 0,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (client_id) REFERENCES clients(client_id),
        FOREIGN KEY (session_id) REFERENCES sessions(id)
      );
    `);

    this.db.run(`
      CREATE TABLE IF NOT EXISTS config (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log('Database schema created');
  }

  save() {
    if (!this.db) return;
    
    try {
      const data = this.db.export();
      const buffer = this.bufferToBase64(data);
      localStorage.setItem('quiz_database', buffer);
      console.log('Database saved to localStorage');
    } catch (error) {
      console.error('Error saving database:', error);
    }
  }

  bufferToBase64(buffer) {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  base64ToBuffer(base64) {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  // Session Methods
  createSession(name, duration) {
    const stmt = this.db.prepare('INSERT INTO sessions (name, duration) VALUES (?, ?)');
    stmt.run([name, duration]);
    stmt.free();
    
    const result = this.db.exec('SELECT last_insert_rowid() as id');
    this.save();
    return result[0].values[0][0];
  }

  getSession(id) {
    const result = this.db.exec('SELECT * FROM sessions WHERE id = ?', [id]);
    return result.length > 0 ? this.resultToObject(result[0]) : null;
  }

  getCurrentSession() {
    const result = this.db.exec(`
      SELECT * FROM sessions 
      WHERE status IN ('active', 'pending') 
      ORDER BY created_at DESC 
      LIMIT 1
    `);
    return result.length > 0 ? this.resultToObject(result[0]) : null;
  }

  updateSessionStatus(id, status) {
    const timestamp = status === 'active' ? 'started_at' : status === 'completed' ? 'ended_at' : null;
    let sql = 'UPDATE sessions SET status = ?';
    const params = [status];
    
    if (timestamp) {
      sql += `, ${timestamp} = CURRENT_TIMESTAMP`;
    }
    
    sql += ' WHERE id = ?';
    params.push(id);
    
    this.db.run(sql, params);
    this.save();
  }

  // Question Methods
  addQuestion(sessionId, questionData) {
    const stmt = this.db.prepare(`
      INSERT INTO questions (session_id, question_text, answer_1, answer_2, answer_3, correct_answer, order_index)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run([
      sessionId,
      questionData.question_text,
      questionData.answer_1,
      questionData.answer_2,
      questionData.answer_3,
      questionData.correct_answer,
      questionData.order_index || 0
    ]);
    
    stmt.free();
    this.save();
  }

  getQuestions(sessionId) {
    const result = this.db.exec(`
      SELECT * FROM questions 
      WHERE session_id = ? 
      ORDER BY order_index ASC
    `, [sessionId]);
    
    return result.length > 0 ? this.resultToObjects(result[0]) : [];
  }

  getQuestion(id) {
    const result = this.db.exec('SELECT * FROM questions WHERE id = ?', [id]);
    return result.length > 0 ? this.resultToObject(result[0]) : null;
  }

  updateQuestion(id, questionData) {
    this.db.run(`
      UPDATE questions 
      SET question_text = ?, answer_1 = ?, answer_2 = ?, answer_3 = ?, correct_answer = ?
      WHERE id = ?
    `, [
      questionData.question_text,
      questionData.answer_1,
      questionData.answer_2,
      questionData.answer_3,
      questionData.correct_answer,
      id
    ]);
    
    this.save();
  }

  deleteQuestion(id) {
    this.db.run('DELETE FROM questions WHERE id = ?', [id]);
    this.save();
  }

  // Client Methods
  addClient(clientId, nickname) {
    try {
      this.db.run(`
        INSERT OR REPLACE INTO clients (client_id, nickname, status, last_seen)
        VALUES (?, ?, 'waiting', CURRENT_TIMESTAMP)
      `, [clientId, nickname]);
      
      this.save();
    } catch (error) {
      console.error('Error adding client:', error);
    }
  }

  getClients() {
    const result = this.db.exec(`
      SELECT * FROM clients 
      ORDER BY connected_at DESC
    `);
    
    return result.length > 0 ? this.resultToObjects(result[0]) : [];
  }

  updateClientStatus(clientId, status) {
    this.db.run(`
      UPDATE clients 
      SET status = ?, last_seen = CURRENT_TIMESTAMP
      WHERE client_id = ?
    `, [status, clientId]);
    
    this.save();
  }

  // Answer Methods
  recordAnswer(clientId, questionId, answerIndex, isCorrect) {
    this.db.run(`
      INSERT INTO answers (client_id, question_id, answer_index, is_correct)
      VALUES (?, ?, ?, ?)
    `, [clientId, questionId, answerIndex, isCorrect ? 1 : 0]);
    
    this.save();
  }

  getAnswersForQuestion(questionId) {
    const result = this.db.exec(`
      SELECT a.*, c.nickname 
      FROM answers a
      JOIN clients c ON a.client_id = c.client_id
      WHERE a.question_id = ?
      ORDER BY a.answered_at ASC
    `, [questionId]);
    
    return result.length > 0 ? this.resultToObjects(result[0]) : [];
  }

  // Score Methods
  updateScore(clientId, sessionId, correctAnswers, totalAnswers) {
    const score = correctAnswers * 10;
    const stars = Math.min(5, Math.floor(correctAnswers / 2));
    
    this.db.run(`
      INSERT OR REPLACE INTO scores (client_id, session_id, total_score, correct_answers, total_answers, stars)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [clientId, sessionId, score, correctAnswers, totalAnswers, stars]);
    
    this.save();
  }

  getLeaderboard(sessionId) {
    const result = this.db.exec(`
      SELECT s.*, c.nickname
      FROM scores s
      JOIN clients c ON s.client_id = c.client_id
      WHERE s.session_id = ?
      ORDER BY s.total_score DESC, s.correct_answers DESC
    `, [sessionId]);
    
    return result.length > 0 ? this.resultToObjects(result[0]) : [];
  }

  // Config Methods
  setConfig(key, value) {
    this.db.run(`
      INSERT OR REPLACE INTO config (key, value, updated_at)
      VALUES (?, ?, CURRENT_TIMESTAMP)
    `, [key, value]);
    
    this.save();
  }

  getConfig(key) {
    const result = this.db.exec('SELECT value FROM config WHERE key = ?', [key]);
    return result.length > 0 && result[0].values.length > 0 ? result[0].values[0][0] : null;
  }

  // Reset Methods
  resetSession() {
    this.db.run('DELETE FROM answers');
    this.db.run('DELETE FROM scores');
    this.db.run('UPDATE clients SET status = "waiting"');
    this.db.run('UPDATE sessions SET status = "pending", started_at = NULL, ended_at = NULL');
    this.save();
  }

  resetAll() {
    this.db.run('DELETE FROM sessions');
    this.db.run('DELETE FROM questions');
    this.db.run('DELETE FROM clients');
    this.db.run('DELETE FROM answers');
    this.db.run('DELETE FROM scores');
    this.save();
  }

  // Helper Methods
  resultToObject(result) {
    if (!result || !result.columns || !result.values || result.values.length === 0) {
      return null;
    }
    
    const obj = {};
    result.columns.forEach((col, index) => {
      obj[col] = result.values[0][index];
    });
    
    return obj;
  }

  resultToObjects(result) {
    if (!result || !result.columns || !result.values) {
      return [];
    }
    
    return result.values.map(row => {
      const obj = {};
      result.columns.forEach((col, index) => {
        obj[col] = row[index];
      });
      return obj;
    });
  }
}

// Export as global
window.Database = Database;
