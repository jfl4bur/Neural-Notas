const express = require('express');
const router = express.Router();
const db = require('../database');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// --- Multer Configuration ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', 'uploads');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir);
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});

const upload = multer({ storage });

// --- Helper Functions ---
const getFileType = (file) => {
  if (!file) return 'text';
  const mimeType = file.mimetype.split('/')[0];
  if (mimeType === 'image') return 'image';
  if (mimeType === 'video') return 'video';
  if (file.mimetype === 'application/pdf') return 'pdf';
  return 'file';
};

// --- API Endpoints ---

// GET all data (notes, connections, attachments)
router.get('/api/data', async (req, res) => {
  try {
    const notes = await new Promise((resolve, reject) => {
      db.all('SELECT * FROM notes ORDER BY created_at DESC', [], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });

    const connections = await new Promise((resolve, reject) => {
      db.all('SELECT * FROM connections', [], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });

    const attachments = await new Promise((resolve, reject) => {
        db.all('SELECT * FROM attachments', [], (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });

    // Group attachments by note_id
    const attachmentsByNoteId = attachments.reduce((acc, att) => {
        if (!acc[att.note_id]) {
            acc[att.note_id] = [];
        }
        acc[att.note_id].push(att);
        return acc;
    }, {});

    // Combine notes with their attachments
    const notesWithAttachments = notes.map(note => ({
        ...note,
        attachments: attachmentsByNoteId[note.id] || []
    }));

    res.json({ notes: notesWithAttachments, connections });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create a new note with multiple attachments
router.post('/api/notes', upload.array('files', 10), (req, res) => {
  const { title, content, connect_to_note_id } = req.body; // Added connect_to_note_id
  const files = req.files;

  console.log('Received new note request:');
  console.log('Title:', title);
  console.log('Content:', content);
  console.log('Connect to Note ID:', connect_to_note_id);
  console.log('Files:', files);

  const R = 15;
  const phi = Math.random() * Math.PI * 2;
  const costheta = Math.random() * 2 - 1;
  const sintheta = Math.sqrt(1 - costheta * costheta);
  const x = R * sintheta * Math.cos(phi);
  const y = R * sintheta * Math.sin(phi);
  const z = R * costheta;

  const noteSql = `INSERT INTO notes (title, content, type, x, y, z) VALUES (?, ?, ?, ?, ?, ?)`; // Added 'type'
  const noteParams = [title || 'Sin Título', content || '', 'text', x, y, z]; // Added 'text' for type

  db.run(noteSql, noteParams, function(err) {
    if (err) {
      console.error("Database error inserting new note:", err.message); // Added specific log
      return res.status(400).json({ error: err.message });
    }
    const noteId = this.lastID;

    // Handle connection creation if connect_to_note_id is provided
    const createConnection = (newNoteId, targetNoteId) => {
        return new Promise((resolve, reject) => {
            const connSql = `INSERT INTO connections (source_id, target_id) VALUES (?, ?)`;
            db.run(connSql, [newNoteId, targetNoteId], (connErr) => {
                if (connErr) reject(connErr);
                else resolve();
            });
        });
    };

    // Use a promise to handle attachments and connections sequentially
    Promise.resolve()
      .then(() => {
        if (files && files.length > 0) {
          const attachmentSql = `INSERT INTO attachments (note_id, file_path, file_type, original_name) VALUES (?, ?, ?, ?)`;
          const stmt = db.prepare(attachmentSql);
          files.forEach(file => {
            stmt.run(noteId, `/uploads/${file.filename}`, getFileType(file), file.originalname);
          });
          return new Promise((resolve, reject) => {
            stmt.finalize((err) => {
              if (err) reject(err);
              else resolve();
            });
          });
        }
        return Promise.resolve();
      })
      .then(() => {
        if (connect_to_note_id) {
            return createConnection(noteId, connect_to_note_id);
        }
        return Promise.resolve();
      })
      .then(() => {
        res.json({ message: 'Success', data: { id: noteId } });
      })
      .catch(error => {
        // If there's an error after note creation, try to rollback or clean up
        console.error("Error during post-note-creation process:", error);
        res.status(500).json({ error: error.message || "Failed to complete note creation process" });
      });
  });
});

// PUT update a note's text content or position
router.put('/api/notes/:id', (req, res) => {
    const { title, content, x, y, z } = req.body;
    const id = req.params.id;

    console.log(`Updating note ${id} with:`, req.body);

    let updates = [];
    let params = [];

    if (title !== undefined) {
        updates.push('title = ?');
        params.push(title);
    }
    if (content !== undefined) {
        updates.push('content = ?');
        params.push(content);
    }
    if (x !== undefined && y !== undefined && z !== undefined) {
        updates.push('x = ?, y = ?, z = ?');
        params.push(x, y, z);
    }

    if (updates.length === 0) {
        return res.status(400).json({ error: 'No valid data provided to update.' });
    }

    params.push(id);

    const sql = `UPDATE notes SET ${updates.join(', ')} WHERE id = ?`;
    db.run(sql, params, function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Note updated', changes: this.changes });
    });
});

// POST add new attachments to an existing note
router.post('/api/notes/:id/attachments', upload.array('files', 10), (req, res) => {
    const noteId = req.params.id;
    const files = req.files;

    if (!files || files.length === 0) {
        return res.status(400).json({ error: 'No files uploaded.' });
    }

    const sql = `INSERT INTO attachments (note_id, file_path, file_type, original_name) VALUES (?, ?, ?, ?)`;
    const stmt = db.prepare(sql);
    files.forEach(file => {
        stmt.run(noteId, `/uploads/${file.filename}`, getFileType(file), file.originalname);
    });
    stmt.finalize((err) => {
        if (err) {
            return res.status(500).json({ error: "Failed to save attachments" });
        }
        res.json({ message: 'Attachments added successfully' });
    });
});

// DELETE a single attachment
router.delete('/api/notes/:noteId/attachments/:attachmentId', (req, res) => {
    const { attachmentId } = req.params;
    
    db.get('SELECT file_path FROM attachments WHERE id = ?', [attachmentId], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Attachment not found' });

        const fullPath = path.join(__dirname, '..', row.file_path);
        fs.unlink(fullPath, (unlinkErr) => {
            if (unlinkErr) {
                // Log error but still try to remove DB entry
                console.error("Failed to delete file from disk:", unlinkErr);
            }
            
            db.run('DELETE FROM attachments WHERE id = ?', [attachmentId], function(err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ message: 'Attachment deleted successfully' });
            });
        });
    });
});

// DELETE a note and all its attachments
router.delete('/api/notes/:id', (req, res) => {
    const noteId = req.params.id;

    db.all('SELECT file_path FROM attachments WHERE note_id = ?', [noteId], (err, attachments) => {
        if (err) return res.status(500).json({ error: err.message });

        // Delete all associated files from disk
        attachments.forEach(att => {
            const fullPath = path.join(__dirname, '..', att.file_path);
            fs.unlink(fullPath, (unlinkErr) => {
                if (unlinkErr) console.error(`Failed to delete file: ${fullPath}`, unlinkErr);
            });
        });

        // Delete the note and connections (attachments are deleted by CASCADE)
        db.serialize(() => {
            db.run('BEGIN TRANSACTION');
            db.run('DELETE FROM connections WHERE source_id = ? OR target_id = ?', [noteId, noteId]);
            db.run('DELETE FROM notes WHERE id = ?', [noteId], function(err) {
                if (err) {
                    db.run('ROLLBACK');
                    return res.status(400).json({ error: err.message });
                }
                db.run('COMMIT');
                res.json({ message: 'Deleted successfully', changes: this.changes });
            });
        });
    });
});

// POST create a connection
router.post('/api/connections', (req, res) => {
  const { source_id, target_id } = req.body;
  const sql = `INSERT INTO connections (source_id, target_id) VALUES (?, ?)`;
  db.run(sql, [source_id, target_id], function(err) {
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }
    res.json({ message: 'Success', data: { id: this.lastID } });
  });
});

// DELETE a connection
router.delete('/api/connections/:id', (req, res) => {
  const sql = 'DELETE FROM connections WHERE id = ?';
  db.run(sql, req.params.id, function(err) {
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }
    res.json({ message: 'Deleted successfully', changes: this.changes });
  });
});

module.exports = router;