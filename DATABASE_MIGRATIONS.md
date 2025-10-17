# Database Migrations

This document tracks all database schema migrations for the SQL.js persistence layer.

## Migration System

Migrations are automatically executed on database initialization. Each migration runs only once and is tracked in the `schema_migrations` table.

## How to Add a New Migration

1. Add a new migration method to the `DatabaseService` class in `public/db-service.js`:
   ```javascript
   migration002_yourMigrationName() {
     // Your SQL statements here
     this.db.run(`
       ALTER TABLE sessions ADD COLUMN your_new_field TEXT
     `);
     console.log('Migration 002 applied: your_migration_name');
   }
   ```

2. Register the migration in the `runMigrations()` method:
   ```javascript
   const migrations = [
     { version: 1, name: 'initial_schema', fn: this.migration001_initialSchema.bind(this) },
     { version: 2, name: 'your_migration_name', fn: this.migration002_yourMigrationName.bind(this) }
   ];
   ```

3. Increment the version number sequentially
4. Use descriptive names that explain what the migration does

## Migration History

### Migration 001: Initial Schema (Version 1)

**Applied:** Initial release  
**Description:** Creates the foundational database schema

#### Tables Created:

1. **schema_migrations**
   - Tracks applied migrations
   - Fields: version (INTEGER PRIMARY KEY), name (TEXT), applied_at (INTEGER)

2. **sessions**
   - Stores quiz session metadata
   - Fields: id, state, created_at, started_at, ended_at, question_count, current_question_index
   - Primary Key: id (TEXT)

3. **questions**
   - Stores questions for each session
   - Fields: id, session_id, question_index, text, options (JSON), correct_answer, created_at
   - Primary Key: id (TEXT)
   - Foreign Key: session_id → sessions(id) ON DELETE CASCADE
   - Unique: (session_id, question_index)
   - Index: idx_questions_session on (session_id, question_index)

4. **clients**
   - Stores participant/client information
   - Fields: id, session_id, username, score, stars, joined_at, last_active_at
   - Primary Key: id (TEXT)
   - Foreign Key: session_id → sessions(id) ON DELETE CASCADE
   - Index: idx_clients_session on (session_id)

5. **submissions**
   - Stores answer submissions
   - Fields: id (AUTOINCREMENT), client_id, question_id, answer_id, is_correct, submitted_at, points_earned
   - Primary Key: id (INTEGER)
   - Foreign Keys:
     - client_id → clients(id) ON DELETE CASCADE
     - question_id → questions(id) ON DELETE CASCADE
   - Unique: (client_id, question_id)
   - Indexes:
     - idx_submissions_client on (client_id)
     - idx_submissions_question on (question_id)

## Migration Best Practices

1. **Never modify existing migrations** - Once a migration is released, create a new migration to make changes
2. **Test migrations thoroughly** - Use the test page at `/test-db` to verify migrations work correctly
3. **Keep migrations atomic** - Each migration should be a single logical change
4. **Add indexes for performance** - Include indexes for commonly queried columns
5. **Use foreign keys** - Maintain referential integrity with proper foreign key constraints
6. **Document changes** - Update this file whenever a new migration is added
7. **Version sequentially** - Always increment the version number by 1

## Testing Migrations

### Manual Testing

1. Clear your browser storage (localStorage and IndexedDB)
2. Open the application in a new browser tab
3. Open browser DevTools and check the Console for migration logs
4. Verify that all migrations ran successfully
5. Check the database structure using the test page

### Test Page

Navigate to `/test-db` to access the database service test page where you can:
- Run comprehensive database tests
- View database contents
- Clear the database
- Verify migration execution

### Console Testing

From the browser console:
```javascript
// Check applied migrations
const migrations = client.db.db.exec('SELECT * FROM schema_migrations');
console.log('Applied migrations:', migrations);

// Verify table structure
const tables = client.db.db.exec("SELECT name FROM sqlite_master WHERE type='table'");
console.log('Database tables:', tables);

// Check indexes
const indexes = client.db.db.exec("SELECT name FROM sqlite_master WHERE type='index'");
console.log('Database indexes:', indexes);
```

## Rollback Strategy

Since this is a client-side database, there is no traditional rollback mechanism. However, users can:

1. **Clear browser storage** to reset the database completely
2. **Use the import/export feature** to backup and restore database state
3. **Version the database** by incrementing DB_VERSION in the DatabaseService class

For production applications, consider implementing:
- Database version checking
- Migration rollback methods
- Data migration strategies for schema changes
- Backup/restore functionality

## Future Migration Considerations

Potential future migrations might include:

1. **Add session participants count cache**
   ```sql
   ALTER TABLE sessions ADD COLUMN participant_count INTEGER DEFAULT 0
   ```

2. **Add question timing information**
   ```sql
   ALTER TABLE questions ADD COLUMN time_limit INTEGER DEFAULT 30
   ALTER TABLE submissions ADD COLUMN time_taken INTEGER
   ```

3. **Add session categories/tags**
   ```sql
   CREATE TABLE session_tags (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     session_id TEXT NOT NULL,
     tag TEXT NOT NULL,
     FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
   )
   ```

4. **Add user preferences**
   ```sql
   CREATE TABLE user_preferences (
     id TEXT PRIMARY KEY,
     theme TEXT DEFAULT 'light',
     notifications_enabled INTEGER DEFAULT 1,
     updated_at INTEGER NOT NULL
   )
   ```

5. **Add analytics events**
   ```sql
   CREATE TABLE analytics_events (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     event_type TEXT NOT NULL,
     event_data TEXT,
     timestamp INTEGER NOT NULL
   )
   ```

## Troubleshooting

### Migration fails to apply
- Check browser console for error messages
- Verify SQL syntax is correct for SQLite
- Ensure migration function is properly bound in runMigrations()
- Clear database and try again with fresh schema

### Migration applied twice
- This should not happen due to the version checking mechanism
- If it does, clear the schema_migrations table and database
- Report as a bug in the migration system

### Database corruption after migration
- Clear browser storage and reload
- Check migration SQL for data-destructive operations
- Consider adding data migration logic for schema changes
