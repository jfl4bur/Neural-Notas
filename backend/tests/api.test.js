
const test = require('node:test');
const assert = require('node:assert');
const server = require('../server'); // Importa el servidor para iniciarlo y cerrarlo
const db = require('../database');

const API_URL = 'http://localhost:1722/api';

// Limpiar la base de datos antes de las pruebas
test.before(() => {
    return new Promise(resolve => {
        db.serialize(() => {
            db.run('DELETE FROM connections');
            db.run('DELETE FROM notes', resolve);
        });
    });
});

test.after(() => {
    server.close(); // Cierra el servidor después de todas las pruebas
    db.close();
});

test.describe('API CRUD Operations', () => {

    let noteId;

    test('should create a new text note', async () => {
        const response = await fetch(`${API_URL}/notes`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: 'Test Note' })
        });
        assert.strictEqual(response.status, 200, 'Status should be 200');
        const result = await response.json();
        assert(result.data.id, 'Response should have an ID');
        noteId = result.data.id; // Guardar para pruebas futuras
    });

    test('should get all data (notes and connections)', async () => {
        const response = await fetch(`${API_URL}/data`);
        assert.strictEqual(response.status, 200);
        const result = await response.json();
        assert(Array.isArray(result.notes), 'Notes should be an array');
        assert(Array.isArray(result.connections), 'Connections should be an array');
        assert.strictEqual(result.notes.length, 1, 'Should be one note in the database');
    });

    test('should update a note', async () => {
        const updatedContent = 'Updated Test Note';
        const response = await fetch(`${API_URL}/notes/${noteId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: updatedContent })
        });
        assert.strictEqual(response.status, 200);
        const result = await response.json();
        assert.strictEqual(result.changes, 1, 'One row should have been changed');
    });

    test('should create a second note to test connections', async () => {
        const response = await fetch(`${API_URL}/notes`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: 'Second Note' })
        });
        const result = await response.json();
        assert(result.data.id, 'Second note should have an ID');
    });

    test('should create a connection', async () => {
        const response = await fetch(`${API_URL}/connections`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ source_id: 1, target_id: 2 })
        });
        assert.strictEqual(response.status, 200);
        const result = await response.json();
        assert(result.data.id, 'Connection should have an ID');
    });

    test('should delete a note and its connections', async () => {
        const response = await fetch(`${API_URL}/notes/${noteId}`, {
            method: 'DELETE'
        });
        assert.strictEqual(response.status, 200);
        const result = await response.json();
        assert.strictEqual(result.message, 'Deleted successfully');

        // Verificar que la nota ya no existe
        const dataRes = await fetch(`${API_URL}/data`);
        const data = await dataRes.json();
        assert.strictEqual(data.notes.find(n => n.id === noteId), undefined, 'Note should be deleted');
        assert.strictEqual(data.connections.find(c => c.source_id === noteId), undefined, 'Connection should be deleted');
    });
});
