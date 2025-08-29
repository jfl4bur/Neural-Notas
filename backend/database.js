const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database', err.message);
  } else {
    console.log('Connected to the SQLite database.');
  }
});

const setupDatabase = () => {
  db.serialize(() => {
    // Tabla de notas
    db.run(`CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL DEFAULT 'Sin Título',
      content TEXT NOT NULL,
      type TEXT, -- Kept for potential legacy data, new notes will use attachments
      filePath TEXT, -- Kept for potential legacy data
      x REAL,
      y REAL,
      z REAL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
      if (err) console.error("Error creating notes table", err.message);
    });

    // Trigger para actualizar updated_at en la tabla de notas
    db.run(`
      CREATE TRIGGER IF NOT EXISTS update_notes_updated_at
      AFTER UPDATE ON notes
      FOR EACH ROW
      BEGIN
        UPDATE notes SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
      END;
    `, (err) => {
        if (err) console.error("Error creating trigger for notes", err.message);
    });

    // Tabla de conexiones
    db.run(`CREATE TABLE IF NOT EXISTS connections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_id INTEGER NOT NULL,
      target_id INTEGER NOT NULL,
      FOREIGN KEY (source_id) REFERENCES notes(id) ON DELETE CASCADE,
      FOREIGN KEY (target_id) REFERENCES notes(id) ON DELETE CASCADE
    )`, (err) => {
      if (err) console.error("Error creating connections table", err.message);
    });

    // Tabla de archivos adjuntos (nueva)
    db.run(`CREATE TABLE IF NOT EXISTS attachments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      note_id INTEGER NOT NULL,
      file_path TEXT NOT NULL,
      file_type TEXT NOT NULL,
      original_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE
    )`, (err) => {
        if (err) console.error("Error creating attachments table", err.message);
    });

  });
};

setupDatabase();

module.exports = db;
