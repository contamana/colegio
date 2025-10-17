let db = null;
let SQL = null;

const state = {
    currentView: 'admin',
    dbInitialized: false
};

async function initializeDatabase() {
    try {
        console.log('Initializing SQL.js...');
        
        SQL = await initSqlJs({
            locateFile: file => `assets/lib/${file}`
        });
        
        db = new SQL.Database();
        
        console.log('Creating initial database schema...');
        db.run(`
            CREATE TABLE IF NOT EXISTS config (
                key TEXT PRIMARY KEY,
                value TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
        `);
        
        db.run(`
            INSERT OR IGNORE INTO config (key, value) 
            VALUES ('app_version', '1.0.0');
        `);
        
        const result = db.exec("SELECT * FROM config");
        console.log('Database initialized successfully:', result);
        
        state.dbInitialized = true;
        return true;
    } catch (error) {
        console.error('Error initializing database:', error);
        alert('Error al inicializar la base de datos. Por favor, recarga la página.');
        return false;
    }
}

function hideLoading() {
    const loadingOverlay = document.getElementById('loading');
    if (loadingOverlay) {
        loadingOverlay.classList.add('hidden');
        setTimeout(() => {
            loadingOverlay.style.display = 'none';
        }, 300);
    }
}

function switchView(viewName) {
    const views = document.querySelectorAll('.view-container');
    const navButtons = document.querySelectorAll('.nav-btn');
    
    views.forEach(view => {
        view.classList.remove('active');
    });
    
    navButtons.forEach(btn => {
        btn.classList.remove('active');
    });
    
    const targetView = document.getElementById(`${viewName}View`);
    const targetButton = document.querySelector(`[data-view="${viewName}"]`);
    
    if (targetView) {
        targetView.classList.add('active');
    }
    
    if (targetButton) {
        targetButton.classList.add('active');
    }
    
    state.currentView = viewName;
    console.log(`Switched to ${viewName} view`);
}

function setupEventListeners() {
    const adminBtn = document.getElementById('adminViewBtn');
    const clientBtn = document.getElementById('clientViewBtn');
    
    if (adminBtn) {
        adminBtn.addEventListener('click', () => switchView('admin'));
    }
    
    if (clientBtn) {
        clientBtn.addEventListener('click', () => switchView('client'));
    }
}

function exportDatabase() {
    if (!db) {
        console.error('Database not initialized');
        return null;
    }
    
    const data = db.export();
    return data;
}

function importDatabase(data) {
    try {
        if (!SQL) {
            console.error('SQL.js not initialized');
            return false;
        }
        
        db = new SQL.Database(data);
        console.log('Database imported successfully');
        return true;
    } catch (error) {
        console.error('Error importing database:', error);
        return false;
    }
}

async function init() {
    console.log('Initializing application...');
    
    const dbSuccess = await initializeDatabase();
    
    if (dbSuccess) {
        setupEventListeners();
        hideLoading();
        console.log('Application ready');
    } else {
        hideLoading();
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

window.appState = state;
window.appDB = {
    getDatabase: () => db,
    getSQL: () => SQL,
    exportDatabase,
    importDatabase
};
