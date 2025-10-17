/**
 * Database Service Module for SQL.js persistence
 * Provides client-side SQLite database with localStorage and IndexedDB fallback
 */

class DatabaseService {
  constructor(syncBus = null) {
    this.db = null;
    this.SQL = null;
    this.isInitialized = false;
    this.DB_NAME = 'quiz_app_db';
    this.DB_VERSION = 1;
    this.STORAGE_KEY = 'sqljs_quiz_db';
    this.useIndexedDB = false;
    this.syncBus = syncBus;
    this.enableSync = !!syncBus;
  }

  setSyncBus(syncBus) {
    this.syncBus = syncBus;
    this.enableSync = !!syncBus;
  }

  async initialize() {
    if (this.isInitialized) {
      return;
    }

    try {
      await this.loadSQLJS();
      await this.loadDatabase();
      await this.runMigrations();
      this.isInitialized = true;
      console.log('Database initialized successfully');
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw error;
    }
  }

  async loadSQLJS() {
    if (!window.initSqlJs) {
      throw new Error('SQL.js not loaded. Make sure to include the SQL.js library.');
    }

    this.SQL = await initSqlJs({
      locateFile: file => `/node_modules/sql.js/dist/${file}`
    });
  }

  async loadDatabase() {
    let dbData = null;

    try {
      dbData = await this.loadFromLocalStorage();
    } catch (error) {
      console.warn('Failed to load from localStorage, trying IndexedDB:', error);
      this.useIndexedDB = true;
      dbData = await this.loadFromIndexedDB();
    }

    if (dbData) {
      this.db = new this.SQL.Database(dbData);
      console.log('Existing database loaded');
    } else {
      this.db = new this.SQL.Database();
      console.log('New database created');
    }
  }

  loadFromLocalStorage() {
    try {
      const dataStr = localStorage.getItem(this.STORAGE_KEY);
      if (dataStr) {
        const data = JSON.parse(dataStr);
        return new Uint8Array(data);
      }
    } catch (error) {
      console.error('Error loading from localStorage:', error);
      throw error;
    }
    return null;
  }

  async loadFromIndexedDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);

      request.onerror = () => reject(request.error);

      request.onsuccess = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('database')) {
          db.close();
          resolve(null);
          return;
        }

        const transaction = db.transaction(['database'], 'readonly');
        const store = transaction.objectStore('database');
        const getRequest = store.get('data');

        getRequest.onsuccess = () => {
          db.close();
          resolve(getRequest.result ? new Uint8Array(getRequest.result) : null);
        };

        getRequest.onerror = () => {
          db.close();
          reject(getRequest.error);
        };
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('database')) {
          db.createObjectStore('database');
        }
      };
    });
  }

  async saveDatabase() {
    if (!this.db) {
      return;
    }

    try {
      const data = this.db.export();
      
      if (this.useIndexedDB) {
        await this.saveToIndexedDB(data);
      } else {
        try {
          this.saveToLocalStorage(data);
        } catch (error) {
          console.warn('Failed to save to localStorage, switching to IndexedDB:', error);
          this.useIndexedDB = true;
          await this.saveToIndexedDB(data);
        }
      }
    } catch (error) {
      console.error('Failed to save database:', error);
      throw error;
    }
  }

  saveToLocalStorage(data) {
    const dataArray = Array.from(data);
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(dataArray));
  }

  async saveToIndexedDB(data) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);

      request.onerror = () => reject(request.error);

      request.onsuccess = (event) => {
        const db = event.target.result;
        const transaction = db.transaction(['database'], 'readwrite');
        const store = transaction.objectStore('database');
        const putRequest = store.put(data, 'data');

        putRequest.onsuccess = () => {
          db.close();
          resolve();
        };

        putRequest.onerror = () => {
          db.close();
          reject(putRequest.error);
        };
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('database')) {
          db.createObjectStore('database');
        }
      };
    });
  }

  async runMigrations() {
    await this.createMigrationTable();
    
    const migrations = [
      { version: 1, name: 'initial_schema', fn: this.migration001_initialSchema.bind(this) },
    ];

    for (const migration of migrations) {
      if (!this.isMigrationApplied(migration.version)) {
        console.log(`Running migration ${migration.version}: ${migration.name}`);
        await migration.fn();
        this.recordMigration(migration.version, migration.name);
        await this.saveDatabase();
      }
    }
  }

  createMigrationTable() {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at INTEGER NOT NULL
      )
    `);
  }

  isMigrationApplied(version) {
    const result = this.db.exec(`
      SELECT version FROM schema_migrations WHERE version = ?
    `, [version]);
    return result.length > 0 && result[0].values.length > 0;
  }

  recordMigration(version, name) {
    this.db.run(`
      INSERT INTO schema_migrations (version, name, applied_at)
      VALUES (?, ?, ?)
    `, [version, name, Date.now()]);
  }

  migration001_initialSchema() {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        state TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        started_at INTEGER,
        ended_at INTEGER,
        question_count INTEGER DEFAULT 0,
        current_question_index INTEGER DEFAULT -1
      )
    `);

    this.db.run(`
      CREATE TABLE IF NOT EXISTS questions (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        question_index INTEGER NOT NULL,
        text TEXT NOT NULL,
        options TEXT NOT NULL,
        correct_answer TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
        UNIQUE(session_id, question_index)
      )
    `);

    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_questions_session 
      ON questions(session_id, question_index)
    `);

    this.db.run(`
      CREATE TABLE IF NOT EXISTS clients (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        username TEXT NOT NULL,
        score INTEGER DEFAULT 0,
        stars INTEGER DEFAULT 0,
        joined_at INTEGER NOT NULL,
        last_active_at INTEGER NOT NULL,
        FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
      )
    `);

    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_clients_session 
      ON clients(session_id)
    `);

    this.db.run(`
      CREATE TABLE IF NOT EXISTS submissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_id TEXT NOT NULL,
        question_id TEXT NOT NULL,
        answer_id TEXT NOT NULL,
        is_correct INTEGER NOT NULL,
        submitted_at INTEGER NOT NULL,
        points_earned INTEGER DEFAULT 0,
        FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
        FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
        UNIQUE(client_id, question_id)
      )
    `);

    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_submissions_client 
      ON submissions(client_id)
    `);

    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_submissions_question 
      ON submissions(question_id)
    `);

    console.log('Initial schema created successfully');
  }

  saveSession(sessionData) {
    const { id, state, createdAt, startedAt = null, endedAt = null, questionCount = 0, currentQuestionIndex = -1 } = sessionData;
    
    const isNew = !this.getSession(id);
    
    this.db.run(`
      INSERT OR REPLACE INTO sessions 
      (id, state, created_at, started_at, ended_at, question_count, current_question_index)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [id, state, createdAt, startedAt, endedAt, questionCount, currentQuestionIndex]);

    this.saveDatabase();
    
    if (this.enableSync && this.syncBus) {
      if (isNew) {
        this.syncBus.publish('db:session_created', {
          sessionId: id,
          sessionData
        });
      } else {
        this.syncBus.publish('db:session_updated', {
          sessionId: id,
          sessionData
        });
      }
    }
  }

  getSession(sessionId) {
    const result = this.db.exec(`
      SELECT * FROM sessions WHERE id = ?
    `, [sessionId]);

    if (result.length === 0 || result[0].values.length === 0) {
      return null;
    }

    const row = result[0].values[0];
    const columns = result[0].columns;
    
    return this.rowToObject(columns, row);
  }

  updateSessionState(sessionId, state) {
    this.db.run(`
      UPDATE sessions SET state = ? WHERE id = ?
    `, [state, sessionId]);

    this.saveDatabase();
    
    if (this.enableSync && this.syncBus) {
      this.syncBus.publish('db:session_state_updated', {
        sessionId,
        state
      });
    }
  }

  updateSessionQuestionIndex(sessionId, questionIndex) {
    this.db.run(`
      UPDATE sessions SET current_question_index = ? WHERE id = ?
    `, [questionIndex, sessionId]);

    this.saveDatabase();
    
    if (this.enableSync && this.syncBus) {
      this.syncBus.publish('db:session_question_updated', {
        sessionId,
        questionIndex
      });
    }
  }

  saveQuestion(questionData) {
    const { id, sessionId, questionIndex, text, options, correctAnswer, createdAt } = questionData;
    const optionsJson = JSON.stringify(options);

    const isNew = !this.getQuestion(id);

    this.db.run(`
      INSERT OR REPLACE INTO questions 
      (id, session_id, question_index, text, options, correct_answer, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [id, sessionId, questionIndex, text, optionsJson, correctAnswer, createdAt]);

    this.saveDatabase();
    
    if (this.enableSync && this.syncBus) {
      if (isNew) {
        this.syncBus.publish('db:question_created', {
          questionId: id,
          sessionId,
          questionData
        });
      } else {
        this.syncBus.publish('db:question_updated', {
          questionId: id,
          sessionId,
          questionData
        });
      }
    }
  }

  getQuestionsForSession(sessionId) {
    const result = this.db.exec(`
      SELECT * FROM questions WHERE session_id = ? ORDER BY question_index
    `, [sessionId]);

    if (result.length === 0) {
      return [];
    }

    return result[0].values.map(row => {
      const obj = this.rowToObject(result[0].columns, row);
      obj.options = JSON.parse(obj.options);
      return obj;
    });
  }

  getQuestion(questionId) {
    const result = this.db.exec(`
      SELECT * FROM questions WHERE id = ?
    `, [questionId]);

    if (result.length === 0 || result[0].values.length === 0) {
      return null;
    }

    const obj = this.rowToObject(result[0].columns, result[0].values[0]);
    obj.options = JSON.parse(obj.options);
    return obj;
  }

  saveClient(clientData) {
    const { id, sessionId, username, score = 0, stars = 0, joinedAt, lastActiveAt } = clientData;

    const isNew = !this.getClient(id);

    this.db.run(`
      INSERT OR REPLACE INTO clients 
      (id, session_id, username, score, stars, joined_at, last_active_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [id, sessionId, username, score, stars, joinedAt, lastActiveAt]);

    this.saveDatabase();
    
    if (this.enableSync && this.syncBus) {
      if (isNew) {
        this.syncBus.publish('db:client_joined', {
          clientId: id,
          sessionId,
          clientData
        });
      } else {
        this.syncBus.publish('db:client_updated', {
          clientId: id,
          sessionId,
          clientData
        });
      }
    }
  }

  getClient(clientId) {
    const result = this.db.exec(`
      SELECT * FROM clients WHERE id = ?
    `, [clientId]);

    if (result.length === 0 || result[0].values.length === 0) {
      return null;
    }

    return this.rowToObject(result[0].columns, result[0].values[0]);
  }

  getClientsForSession(sessionId) {
    const result = this.db.exec(`
      SELECT * FROM clients WHERE session_id = ? ORDER BY score DESC, username ASC
    `, [sessionId]);

    if (result.length === 0) {
      return [];
    }

    return result[0].values.map(row => this.rowToObject(result[0].columns, row));
  }

  updateClientScore(clientId, score, stars) {
    this.db.run(`
      UPDATE clients SET score = ?, stars = ?, last_active_at = ? WHERE id = ?
    `, [score, stars, Date.now(), clientId]);

    this.saveDatabase();
    
    if (this.enableSync && this.syncBus) {
      const client = this.getClient(clientId);
      if (client) {
        this.syncBus.publish('db:client_score_updated', {
          clientId,
          sessionId: client.session_id,
          score,
          stars
        });
      }
    }
  }

  saveSubmission(submissionData) {
    const { clientId, questionId, answerId, isCorrect, submittedAt, pointsEarned = 0 } = submissionData;

    this.db.run(`
      INSERT OR REPLACE INTO submissions 
      (client_id, question_id, answer_id, is_correct, submitted_at, points_earned)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [clientId, questionId, answerId, isCorrect ? 1 : 0, submittedAt, pointsEarned]);

    this.saveDatabase();
    
    if (this.enableSync && this.syncBus) {
      const question = this.getQuestion(questionId);
      if (question) {
        this.syncBus.publish('db:answer_submitted', {
          clientId,
          questionId,
          sessionId: question.session_id,
          answerId,
          isCorrect,
          submittedAt,
          pointsEarned
        });
      }
    }
  }

  getSubmissionsForClient(clientId) {
    const result = this.db.exec(`
      SELECT * FROM submissions WHERE client_id = ? ORDER BY submitted_at
    `, [clientId]);

    if (result.length === 0) {
      return [];
    }

    return result[0].values.map(row => {
      const obj = this.rowToObject(result[0].columns, row);
      obj.is_correct = Boolean(obj.is_correct);
      return obj;
    });
  }

  getSubmissionsForQuestion(questionId) {
    const result = this.db.exec(`
      SELECT s.*, c.username 
      FROM submissions s
      JOIN clients c ON s.client_id = c.id
      WHERE s.question_id = ?
      ORDER BY s.submitted_at
    `, [questionId]);

    if (result.length === 0) {
      return [];
    }

    return result[0].values.map(row => {
      const obj = this.rowToObject(result[0].columns, row);
      obj.is_correct = Boolean(obj.is_correct);
      return obj;
    });
  }

  getClientSubmission(clientId, questionId) {
    const result = this.db.exec(`
      SELECT * FROM submissions WHERE client_id = ? AND question_id = ?
    `, [clientId, questionId]);

    if (result.length === 0 || result[0].values.length === 0) {
      return null;
    }

    const obj = this.rowToObject(result[0].columns, result[0].values[0]);
    obj.is_correct = Boolean(obj.is_correct);
    return obj;
  }

  deleteSession(sessionId) {
    this.db.run('DELETE FROM sessions WHERE id = ?', [sessionId]);
    this.saveDatabase();
    
    if (this.enableSync && this.syncBus) {
      this.syncBus.publish('db:session_deleted', { sessionId });
    }
  }

  deleteClient(clientId) {
    const client = this.getClient(clientId);
    this.db.run('DELETE FROM clients WHERE id = ?', [clientId]);
    this.saveDatabase();
    
    if (this.enableSync && this.syncBus && client) {
      this.syncBus.publish('db:client_deleted', {
        clientId,
        sessionId: client.session_id
      });
    }
  }

  clearAllData() {
    this.db.run('DELETE FROM submissions');
    this.db.run('DELETE FROM clients');
    this.db.run('DELETE FROM questions');
    this.db.run('DELETE FROM sessions');
    this.saveDatabase();
    
    if (this.enableSync && this.syncBus) {
      this.syncBus.publish('db:all_data_cleared', {});
    }
  }

  rowToObject(columns, row) {
    const obj = {};
    columns.forEach((col, index) => {
      obj[this.snakeToCamel(col)] = row[index];
    });
    return obj;
  }

  snakeToCamel(str) {
    return str.replace(/_([a-z])/g, (match, letter) => letter.toUpperCase());
  }

  async exportDatabase() {
    if (!this.db) {
      return null;
    }
    return this.db.export();
  }

  async importDatabase(data) {
    if (this.db) {
      this.db.close();
    }
    this.db = new this.SQL.Database(data);
    await this.saveDatabase();
    console.log('Database imported successfully');
  }

  close() {
    if (this.db) {
      this.db.close();
      this.db = null;
      this.isInitialized = false;
    }
  }
}

if (typeof window !== 'undefined') {
  window.DatabaseService = DatabaseService;
}
