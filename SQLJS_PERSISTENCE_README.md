# SQL.js Persistence Layer Documentation

## Overview

This implementation provides a robust client-side persistence layer using SQL.js, a JavaScript SQL database that runs entirely in the browser. The system automatically persists quiz data to localStorage with an IndexedDB fallback for larger datasets.

## Architecture

### Database Service Module (`/public/db-service.js`)

The `DatabaseService` class provides a complete abstraction layer for SQL.js database operations with automatic persistence.

#### Key Features

1. **Automatic Initialization**: Database is automatically created or loaded from browser storage
2. **Dual Storage Strategy**: 
   - Primary: localStorage (faster, simpler)
   - Fallback: IndexedDB (for larger datasets that exceed localStorage quota)
3. **Schema Migrations**: Version-controlled database schema with automatic migration execution
4. **Auto-save**: Database state is automatically persisted after each operation
5. **CRUD Operations**: Complete set of methods for all entity types

### Database Schema

#### Tables

1. **schema_migrations**
   - `version` (INTEGER PRIMARY KEY): Migration version number
   - `name` (TEXT): Migration description
   - `applied_at` (INTEGER): Timestamp when migration was applied

2. **sessions**
   - `id` (TEXT PRIMARY KEY): Unique session identifier
   - `state` (TEXT): Current session state (LOBBY, WAITING, QUESTION, etc.)
   - `created_at` (INTEGER): Session creation timestamp
   - `started_at` (INTEGER): Session start timestamp
   - `ended_at` (INTEGER): Session end timestamp
   - `question_count` (INTEGER): Total number of questions
   - `current_question_index` (INTEGER): Index of current question

3. **questions**
   - `id` (TEXT PRIMARY KEY): Unique question identifier
   - `session_id` (TEXT): Foreign key to sessions table
   - `question_index` (INTEGER): Question order in session
   - `text` (TEXT): Question text
   - `options` (TEXT): JSON-encoded array of answer options
   - `correct_answer` (TEXT): ID of correct answer
   - `created_at` (INTEGER): Question creation timestamp
   - Indexes: `idx_questions_session` on (session_id, question_index)

4. **clients**
   - `id` (TEXT PRIMARY KEY): Unique client/participant identifier
   - `session_id` (TEXT): Foreign key to sessions table
   - `username` (TEXT): Participant's display name
   - `score` (INTEGER): Current score
   - `stars` (INTEGER): Number of stars earned
   - `joined_at` (INTEGER): Join timestamp
   - `last_active_at` (INTEGER): Last activity timestamp
   - Indexes: `idx_clients_session` on (session_id)

5. **submissions**
   - `id` (INTEGER PRIMARY KEY AUTOINCREMENT): Unique submission ID
   - `client_id` (TEXT): Foreign key to clients table
   - `question_id` (TEXT): Foreign key to questions table
   - `answer_id` (TEXT): ID of submitted answer
   - `is_correct` (INTEGER): Boolean flag for correctness (0 or 1)
   - `submitted_at` (INTEGER): Submission timestamp
   - `points_earned` (INTEGER): Points awarded for this submission
   - Indexes: `idx_submissions_client`, `idx_submissions_question`
   - Unique constraint: (client_id, question_id)

## Integration

### Client Application (`/public/client.js`)

The quiz client automatically initializes the database on startup and persists data throughout the quiz lifecycle:

#### Database Lifecycle

1. **Initialization**:
   ```javascript
   async initializeDatabase() {
     this.db = new DatabaseService();
     await this.db.initialize();
   }
   ```

2. **Session Persistence**:
   - On login: Session and client data saved
   - On reconnection: Data loaded from database
   - Automatic fallback to localStorage if database fails

3. **Question Tracking**:
   - Each question is saved when received from server
   - Session state updated to reflect current question
   - Question index tracked for navigation

4. **Submission Recording**:
   - Every answer submission saved with timestamp
   - Correctness and points earned recorded
   - Client score and stars updated automatically

### Admin Application (`/public/admin.js`)

The admin panel also supports database persistence with the same fallback mechanisms.

## API Reference

### DatabaseService Methods

#### Initialization

- `initialize()`: Initialize SQL.js and load/create database
- `loadSQLJS()`: Load the SQL.js library
- `loadDatabase()`: Load database from storage or create new
- `saveDatabase()`: Persist database to storage (auto-called after mutations)

#### Session Operations

- `saveSession(sessionData)`: Create or update a session
- `getSession(sessionId)`: Retrieve session by ID
- `updateSessionState(sessionId, state)`: Update session state
- `updateSessionQuestionIndex(sessionId, questionIndex)`: Update current question
- `deleteSession(sessionId)`: Delete session and cascade to related data

#### Question Operations

- `saveQuestion(questionData)`: Create or update a question
- `getQuestion(questionId)`: Retrieve question by ID
- `getQuestionsForSession(sessionId)`: Get all questions for a session

#### Client Operations

- `saveClient(clientData)`: Create or update a client/participant
- `getClient(clientId)`: Retrieve client by ID
- `getClientsForSession(sessionId)`: Get all clients in a session (ordered by score)
- `updateClientScore(clientId, score, stars)`: Update client's score and stars
- `deleteClient(clientId)`: Delete client and cascade to submissions

#### Submission Operations

- `saveSubmission(submissionData)`: Record an answer submission
- `getSubmissionsForClient(clientId)`: Get all submissions by a client
- `getSubmissionsForQuestion(questionId)`: Get all submissions for a question
- `getClientSubmission(clientId, questionId)`: Get specific submission

#### Utility Operations

- `clearAllData()`: Clear all data from database
- `exportDatabase()`: Export database as Uint8Array for backup
- `importDatabase(data)`: Import database from Uint8Array
- `close()`: Close database connection

## Storage Details

### localStorage Strategy

- **Key**: `sqljs_quiz_db`
- **Format**: JSON-encoded array of bytes (Uint8Array)
- **Limitations**: ~5-10MB depending on browser
- **Advantages**: Faster, simpler, synchronous access

### IndexedDB Fallback

- **Database Name**: `quiz_app_db`
- **Version**: 1
- **Object Store**: `database`
- **Key**: `data`
- **Advantages**: Larger capacity (up to hundreds of MB), no quota for modern browsers

### Automatic Fallback Logic

```javascript
try {
  // Try localStorage first
  saveToLocalStorage(data);
} catch (error) {
  // If quota exceeded, switch to IndexedDB
  this.useIndexedDB = true;
  await saveToIndexedDB(data);
}
```

## Migration System

### Adding New Migrations

To add a new migration, follow this pattern:

1. Add migration function to DatabaseService:
```javascript
migration002_addNewFeature() {
  this.db.run(`
    ALTER TABLE sessions ADD COLUMN new_field TEXT
  `);
  console.log('Migration 002 applied');
}
```

2. Register migration in `runMigrations()`:
```javascript
const migrations = [
  { version: 1, name: 'initial_schema', fn: this.migration001_initialSchema.bind(this) },
  { version: 2, name: 'add_new_feature', fn: this.migration002_addNewFeature.bind(this) }
];
```

### Migration Execution

- Migrations run automatically on database initialization
- Each migration runs only once (tracked in schema_migrations table)
- Database is saved after each successful migration
- Migrations execute in order by version number

## Browser Compatibility

### SQL.js Requirements
- Modern browsers with WebAssembly support
- Chrome 57+, Firefox 52+, Safari 11+, Edge 16+

### Storage Support
- localStorage: All modern browsers
- IndexedDB: All modern browsers (IE 10+)

## Error Handling

The implementation includes comprehensive error handling:

1. **Database Initialization Errors**: Falls back to localStorage-only mode
2. **Storage Quota Exceeded**: Automatically switches from localStorage to IndexedDB
3. **SQL Errors**: Caught and logged, operations continue with fallback
4. **Data Corruption**: Database can be cleared and recreated

## Performance Considerations

1. **Auto-save Optimization**: Database export runs after each write operation
   - For high-frequency updates, consider batching writes
   - Currently optimized for quiz workflow (infrequent writes)

2. **Query Performance**: 
   - Indexes on foreign keys for fast lookups
   - Compound indexes for common query patterns

3. **Storage Size**:
   - Database size grows with:
     - Number of sessions
     - Questions per session
     - Participants per session
     - Answer submissions
   - Estimate: ~1-5KB per participant per session

## Testing

### Manual Testing

1. Open browser DevTools → Application/Storage tab
2. Check localStorage for `sqljs_quiz_db` key
3. Check IndexedDB for `quiz_app_db` database
4. Join a quiz session and observe data persistence
5. Refresh page and verify state restoration

### Programmatic Testing

From browser console:
```javascript
// Export current database
const exported = await client.db.exportDatabase();
console.log('Database size:', exported.length, 'bytes');

// Check current session
const session = client.db.getSession(client.sessionId);
console.log('Session:', session);

// List all clients
const clients = client.db.getClientsForSession(client.sessionId);
console.log('Clients:', clients);

// List all submissions
const submissions = client.db.getSubmissionsForClient(client.userId);
console.log('Submissions:', submissions);
```

## Troubleshooting

### Database Won't Initialize
- Check browser console for errors
- Verify SQL.js library loaded: `window.initSqlJs`
- Clear browser storage and reload

### Data Not Persisting
- Check browser storage quota
- Verify auto-save calls after mutations
- Check for JavaScript errors during save

### Performance Issues
- Check database size in storage
- Consider clearing old sessions
- Use `clearAllData()` to reset

### IndexedDB Errors
- Some browsers require HTTPS for IndexedDB in production
- Check browser permissions and privacy settings
- Try in incognito mode to test without extensions

## Future Enhancements

Potential improvements for future versions:

1. **Compression**: Compress database before storing (e.g., with pako)
2. **Sync**: Synchronize local database with server
3. **Offline Mode**: Full offline support with eventual consistency
4. **Batch Operations**: Batch multiple writes before saving
5. **Query Builder**: Type-safe query builder for complex queries
6. **Backup/Restore**: Export/import database as files
7. **Analytics**: Track database performance metrics
8. **Cleanup**: Automatic cleanup of old sessions and orphaned data
