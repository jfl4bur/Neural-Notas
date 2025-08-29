import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DragControls } from 'three/addons/controls/DragControls.js';
import EasyMDE from 'easymde';
import { marked } from 'marked';

let easyMDE;

const API_URL = '/api';

const FILE_ICONS = {
    image: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-image"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>',
    video: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-video"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg>',
    pdf: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-file"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><text x="12" y="16" font-family="Arial" font-size="8" text-anchor="middle" fill="currentColor">PDF</text></svg>',
    file: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-file"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><polyline points="13 2 13 9 20 9"></polyline></svg>',
    link: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-link"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.72"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.72-1.72"></path></svg>'
};

// --- DOM Elements ---
const sceneCanvas = document.getElementById('scene-canvas');
const starsContainer = document.getElementById('stars');
const infoBox = document.getElementById('info-box');
const newNoteBtn = document.getElementById('new-note-btn');
const searchListBtn = document.getElementById('search-list-btn');
const connectModeBtn = document.getElementById('connect-mode-btn');
const resetViewBtn = document.getElementById('reset-view-btn');
const exportBtn = document.getElementById('export-btn');
const importBtn = document.getElementById('import-btn');
const importFileInput = document.getElementById('import-file-input');
const noteModal = document.getElementById('note-modal');
const noteModalContent = noteModal.querySelector('.modal-content');
const resizer = document.getElementById('resizer-handle');
const noteModalCloseBtn = noteModal.querySelector('.close-btn');
const noteForm = document.getElementById('note-form');
const noteIdInput = document.getElementById('note-id');
const noteTitleInput = document.getElementById('note-title');
const noteContentInput = document.getElementById('note-content');
const fileUploadArea = document.getElementById('file-upload-area');
const noteFileInput = document.getElementById('note-file');
const filePreview = document.getElementById('file-preview');
const deleteNoteBtn = document.getElementById('delete-note-btn');
const listModal = document.getElementById('list-modal');
const listModalCloseBtn = listModal.querySelector('.close-btn');
const searchInput = document.getElementById('search-input');
const notesList = document.getElementById('notes-list');
const connectToNoteSection = document.getElementById('connect-to-note-section');
const connectToNoteSelect = document.getElementById('connect-to-note-select');
const noteConnectionsDisplay = document.getElementById('note-connections-display');
const noteConnectionsList = document.getElementById('note-connections-list');
const modalViewOptions = noteModal.querySelector('.modal-view-options');
const optionsBtn = modalViewOptions.querySelector('.options-btn');
const optionsMenu = modalViewOptions.querySelector('.options-menu');

const optionsBtnHeader = document.getElementById('options-btn');
const optionsModal = document.getElementById('options-modal');
const optionsModalCloseBtn = document.getElementById('options-modal-close-btn');
const toggleConnectionsCheckbox = document.getElementById('toggle-connections');

// --- 3D Scene Setup ---
let scene, camera, renderer, orbitControls, dragControls;
let raycaster, mouse;
const noteObjects = new Map();
const connectionObjects = new Map();
let draggableObjects = [];

// --- State ---
let appData = { notes: [], connections: [] };
let selectedNote = null;
let hoveredNote = null;
let isConnectMode = false;
let firstNoteToConnect = null;
let dragHappened = false;
let showConnectionLines = true; // New state variable for connection lines

// --- Helper Functions ---
const getFileTypeColor = (fileType) => {
    const style = getComputedStyle(document.documentElement);
    switch (fileType) {
        case 'image': return new THREE.Color(style.getPropertyValue('--color-image-node'));
        case 'video': return new THREE.Color(style.getPropertyValue('--color-video-node'));
        case 'pdf': return new THREE.Color(style.getPropertyValue('--color-pdf-node'));
        case 'file': return new THREE.Color(style.getPropertyValue('--color-file-node'));
        default: return new THREE.Color(style.getPropertyValue('--color-text-node'));
    }
};

const getNodeColor = (note) => {
    if (note.attachments && note.attachments.length > 0) {
        return getFileTypeColor(note.attachments[0].file_type);
    }
    return getFileTypeColor('text');
};

const getConnectionColors = (note) => {
    let r, g, b;
    const style = getComputedStyle(document.documentElement);
    const fileType = note.attachments && note.attachments.length > 0 ? note.attachments[0].file_type : 'text';

    switch (fileType) {
        case 'pdf': // User provided red values
            r = 239; g = 68; b = 68;
            break;
        case 'video': // User provided orange/yellow values
            r = 245; g = 158; b = 11;
            break;
        case 'image':
            const imageColor = new THREE.Color(style.getPropertyValue('--color-image-node'));
            r = Math.round(imageColor.r * 255);
            g = Math.round(imageColor.g * 255);
            b = Math.round(imageColor.b * 255);
            break;
        case 'file':
            const fileColor = new THREE.Color(style.getPropertyValue('--color-file-node'));
            r = Math.round(fileColor.r * 255);
            g = Math.round(fileColor.g * 255);
            b = Math.round(fileColor.b * 255);
            break;
        default: // text or other, use --color-text-node (blue)
            const textColor = new THREE.Color(style.getPropertyValue('--color-text-node'));
            r = Math.round(textColor.r * 255);
            g = Math.round(textColor.g * 255);
            b = Math.round(textColor.b * 255);
            break;
    }

    return {
        backgroundRgba: `rgba(${r}, ${g}, ${b}, 0.2)`,
        hoverRgba: `rgba(${r}, ${g}, ${b}, 0.3)`,
        solidRgb: `rgb(${r}, ${g}, ${b})`,
        editIconHoverRgba: `rgba(${r}, ${g}, ${b}, 0.2)`
    };
};

let tooltipElement = null;

function createTooltip() {
    tooltipElement = document.createElement('div');
    tooltipElement.className = 'custom-tooltip';
    document.body.appendChild(tooltipElement);
}

function showTooltip(element, text) {
    if (!tooltipElement) createTooltip();
    tooltipElement.textContent = text;
    tooltipElement.style.display = 'block';
    const rect = element.getBoundingClientRect();
    tooltipElement.style.left = `${rect.left + rect.width / 2}px`;
    tooltipElement.style.top = `${rect.top - tooltipElement.offsetHeight - 15}px`;
}

function hideTooltip() {
    if (tooltipElement) tooltipElement.style.display = 'none';
}

const getAttachmentPreviewHTML = (attachment) => {
    const url = attachment.file_path;
    const title = attachment.original_name;
    const fileType = attachment.file_type;
    let previewContent, iconSvg;

    switch (fileType) {
        case 'image':
            previewContent = `<img src="${url}" alt="${title}" title="${title}">`;
            iconSvg = FILE_ICONS.image;
            break;
        case 'video':
            previewContent = `<video src="${url}" muted loop playsinline title="${title}"></video>`;
            iconSvg = FILE_ICONS.video;
            break;
        case 'pdf':
            previewContent = `<embed src="${url}" type="application/pdf" width="100%" height="100%">`;
            iconSvg = FILE_ICONS.pdf;
            break;
        default:
            previewContent = `<div class="file-preview-placeholder"></div>`;
            iconSvg = FILE_ICONS.file;
            break;
    }

    return `
        <a href="${url}" target="_blank" class="attachment-link">
            <div class="attachment-preview-thumbnail">
                ${previewContent}
                <div class="attachment-type-icon">${iconSvg}</div>
            </div>
        </a>
    `;
};

function toScreenPosition(obj, camera) {
    const vector = new THREE.Vector3();
    obj.updateWorldMatrix(true, false);
    vector.setFromMatrixPosition(obj.matrixWorld);
    vector.project(camera);

    const width = window.innerWidth;
    const height = window.innerHeight;

    const x = (vector.x * 0.5 + 0.5) * width;
    const y = (vector.y * -0.5 + 0.5) * height;

    return { x, y };
}

// --- API Communication ---
async function fetchData() {
    try {
        const response = await fetch(`${API_URL}/data`);
        if (!response.ok) throw new Error('Failed to fetch data');
        appData = await response.json();
        renderScene();
        renderNotesList();
        setupDragControls();
    } catch (error) {
        console.error('Error fetching data:', error);
    }
}

async function saveNotePosition(id, pos) {
    try {
        const response = await fetch(`${API_URL}/notes/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ x: pos.x, y: pos.y, z: pos.z })
        });
        if (!response.ok) throw new Error('Failed to save position');
        const noteData = appData.notes.find(n => n.id === id);
        if (noteData) {
            noteData.x = pos.x; noteData.y = pos.y; noteData.z = pos.z;
        }
    } catch (error) {
        console.error('Error saving position:', error);
    }
}

// --- Rendering & UI ---
function renderScene() {
    noteObjects.forEach(({ mesh }) => scene.remove(mesh));
    noteObjects.clear();
    connectionObjects.forEach(({ line }) => scene.remove(line));
    connectionObjects.clear();

    appData.notes.forEach(note => {
        const color = getNodeColor(note);
        const geometry = new THREE.SphereGeometry(1.2, 32, 32);
        const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, metalness: 0.1, roughness: 0.4 });
        const sphere = new THREE.Mesh(geometry, material);
        sphere.position.set(note.x, note.y, note.z);
        sphere.userData.id = note.id;
        scene.add(sphere);
        noteObjects.set(note.id, { mesh: sphere, noteData: note });
    });

    draggableObjects = Array.from(noteObjects.values()).map(o => o.mesh);

    appData.connections.forEach(conn => {
        const source = noteObjects.get(conn.source_id);
        const target = noteObjects.get(conn.target_id);
        if (source && target) {
            const material = new THREE.LineBasicMaterial({ color: 0xaaaaaa, transparent: true, opacity: 0.3 });
            const geometry = new THREE.BufferGeometry().setFromPoints([source.mesh.position, target.mesh.position]);
            const line = new THREE.Line(geometry, material);
            line.visible = showConnectionLines; // Apply visibility based on state
            scene.add(line);
            connectionObjects.set(conn.id, { line, connectionData: conn });
        }
    });
}

function renderNotesList() {
    notesList.innerHTML = '';
    const searchTerm = searchInput.value.toLowerCase();
    const filteredNotes = appData.notes
        .filter(note => note.content.toLowerCase().includes(searchTerm) || (note.title && note.title.toLowerCase().includes(searchTerm)))
        .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));

    if (filteredNotes.length === 0) {
        notesList.innerHTML = '<li class="notes-list-empty">No se encontraron notas.</li>';
        return;
    }

    filteredNotes.forEach(note => {
        const connections = appData.connections.filter(c => c.source_id === note.id || c.target_id === note.id);
        const formatDate = (d) => d ? new Date(d).toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : 'N/A';
        
        const primaryAttachment = note.attachments && note.attachments.length > 0 ? note.attachments[0] : null;
        const fileType = primaryAttachment ? primaryAttachment.file_type : 'text';
        const iconSvg = FILE_ICONS[fileType] || FILE_ICONS.file;
        const colors = getConnectionColors(note);

        const li = document.createElement('li');
        li.className = 'note-list-item';
        li.dataset.id = note.id;
        li.style.setProperty('--node-color', colors.solidRgb);

        li.innerHTML = `
            <div class="note-list-item-header">
                <div class="note-list-item-icon" style="background-color: ${colors.backgroundRgba}; color: ${colors.solidRgb};">
                    ${iconSvg}
                </div>
                <h4 class="note-list-item-title">${note.title || 'Nota sin título'}</h4>
            </div>
            <p class="note-list-item-content">${marked.parse(note.content || '').replace(/(<([^>]+)>)/ig, '').substring(0, 100) || 'Sin contenido.'}</p>
            <div class="note-list-item-meta">
                <div class="meta-tag">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.72"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.72-1.72"></path></svg>
                    <span>${connections.length}</span>
                </div>
                <div class="meta-tag">
                     <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>
                    <span>${note.attachments ? note.attachments.length : 0}</span>
                </div>
                <span class="note-list-item-date">${formatDate(note.updated_at)}</span>
            </div>
        `;

        if (selectedNote && selectedNote.noteData.id === note.id) li.classList.add('selected');

        li.addEventListener('click', () => {
            closeListModal();
            handleNoteSelection(note.id, true);
        });

        notesList.appendChild(li);
    });
}

function setModalView(view) {
    const modalContent = noteModal.querySelector('.modal-content');
    noteModal.classList.remove('align-right');
    modalContent.classList.remove('modal-side', 'modal-fullscreen');

    // Update checkmark
    optionsMenu.querySelectorAll('button').forEach(btn => {
        btn.classList.remove('selected');
    });
    const selectedBtn = optionsMenu.querySelector(`button[data-view="${view}"]`);
    if (selectedBtn) {
        selectedBtn.classList.add('selected');
    }

    switch (view) {
        case 'side':
            noteModal.classList.add('align-right');
            modalContent.classList.add('modal-side');
            resizer.style.display = 'block';
            break;
        case 'fullscreen':
            modalContent.classList.add('modal-fullscreen');
            resizer.style.display = 'none';
            break;
        case 'center':
        default:
            resizer.style.display = 'none';
            // Default is centered, no extra classes needed
            break;
    }
    localStorage.setItem('noteModalView', view);
}

function openNoteModal(note = null) {
    const preferredView = localStorage.getItem('noteModalView') || 'center';
    setModalView(preferredView);

    const title = note ? 'Editar Nota' : 'Crear Nota';
    noteModal.querySelector('#modal-title').textContent = title;
    noteModal.classList.remove('hidden');
    noteForm.reset();

    const attachmentsToggle = document.getElementById('attachments-toggle');
    const attachmentsCountSpan = attachmentsToggle.querySelector('#attachments-count');
    const fileUploadArea = document.getElementById('file-upload-area');
    const fileUploadAreaLabel = fileUploadArea.querySelector('p');
    const filePreview = document.getElementById('file-preview');
    const noteFileInput = document.getElementById('note-file');
    const noteConnectionsDisplayElement = document.getElementById('note-connections-display');
    const noteConnectionsList = document.getElementById('note-connections-list');
    const noteConnectionsCountSpan = noteConnectionsDisplayElement.querySelector('summary strong');

    attachmentsToggle.classList.remove('hidden');
    fileUploadArea.classList.remove('hidden');
    filePreview.classList.remove('hidden');

    if (!easyMDE) {
        easyMDE = new EasyMDE({
            element: noteContentInput,
            spellChecker: false,
            forceSync: true, // Ensure textarea is always in sync
            hideIcons: ["guide", "fullscreen", "side-by-side"],
            showIcons: ["code", "table"],
            toolbar: [
                "bold", "italic", "heading", "|",
                "quote", "unordered-list", "ordered-list", "|",
                "link", "image", "table", "|",
                "preview", "side-by-side", "fullscreen", "|",
                "undo", "redo"
            ]
        });
    }

    if (note) {
        noteIdInput.value = note.id;
        noteTitleInput.value = note.title || '';
        easyMDE.value(note.content || ''); // Set EasyMDE content
        deleteNoteBtn.classList.remove('hidden');

        let attachmentsHTML = '';
        if (note.attachments && note.attachments.length > 0) {
            note.attachments.forEach(att => {
                attachmentsHTML += `
                    <div class="attachment-preview-item">
                        <div class="attachment-preview-content">${getAttachmentPreviewHTML(att)}</div>
                        <button type="button" class="delete-attachment-btn" data-note-id="${note.id}" data-attachment-id="${att.id}" title="Eliminar adjunto">&times;</button>
                    </div>`;
            });
            filePreview.classList.add('has-attachments');
        } else {
            filePreview.classList.remove('has-attachments');
        }
        filePreview.innerHTML = attachmentsHTML;

        attachmentsCountSpan.textContent = note.attachments ? note.attachments.length : 0;
        if (fileUploadAreaLabel) fileUploadAreaLabel.textContent = 'Arrastra archivos aquí o haz clic para seleccionar';
        noteFileInput.value = '';

        connectToNoteSection.classList.add('hidden');
        noteConnectionsDisplayElement.classList.remove('hidden');
        const relatedConnections = appData.connections.filter(conn => conn.source_id === note.id || conn.target_id === note.id);

        let connectionsListHTML = '';
        if (relatedConnections.length > 0) {
            connectionsListHTML += '<ul class="info-connections-list">';
            relatedConnections.forEach(conn => {
                const otherNoteId = conn.source_id === note.id ? conn.target_id : conn.source_id;
                const otherNote = appData.notes.find(n => n.id === otherNoteId);
                if (otherNote) {
                    const colors = getConnectionColors(otherNote);
                    connectionsListHTML += `
                        <li data-id="${otherNote.id}" style="
                            background-color: ${colors.backgroundRgba};
                            border-left: 4px solid ${colors.solidRgb};
                            --connection-color-hover: ${colors.hoverRgba};
                            --edit-icon-hover-bg: ${colors.editIconHoverRgba};
                            color: ${colors.solidRgb};
                        ">
                            <span>${otherNote.title || `Nota #${otherNote.id}`}</span>
                            <span class="edit-icon" data-id="${otherNote.id}">&#x270E;</span>
                        </li>`;
                }
            });
            connectionsListHTML += '</ul>';
        } else {
            connectionsListHTML = '<p>No hay conexiones.</p>';
        }
        noteConnectionsList.innerHTML = connectionsListHTML;

        if (noteConnectionsCountSpan) noteConnectionsCountSpan.textContent = relatedConnections.length;

        attachmentsToggle.open = true;
        noteConnectionsDisplayElement.querySelector('details').open = false;

    } else {
        noteIdInput.value = '';
        noteTitleInput.value = '';
        easyMDE.value(''); // Clear EasyMDE content
        deleteNoteBtn.classList.add('hidden');

        attachmentsCountSpan.textContent = '(0)';
        filePreview.innerHTML = '';
        filePreview.classList.remove('has-attachments');
        if (fileUploadAreaLabel) fileUploadAreaLabel.textContent = 'Arrastra archivos aquí o haz clic para seleccionar';
        noteFileInput.value = '';

        connectToNoteSection.classList.remove('hidden');
        connectToNoteSelect.innerHTML = '<option value="">-- Seleccionar nota --</option>';
        appData.notes.forEach(noteItem => {
            const option = document.createElement('option');
            option.value = noteItem.id;
            option.textContent = noteItem.title || `Nota #${noteItem.id}`;
            connectToNoteSelect.appendChild(option);
        });

        noteConnectionsDisplayElement.classList.add('hidden');
        if (noteConnectionsCountSpan) noteConnectionsCountSpan.textContent = '0';

        attachmentsToggle.open = true;
    }
}

function closeNoteModal() {
    noteModal.classList.add('hidden');
    // Don't remove classes here, so the closing animation works
}

function closeListModal() {
    listModal.classList.add('hidden');
}

async function handleFormSubmit(e) {
    e.preventDefault();
    const id = noteIdInput.value;
    const formData = new FormData();
    formData.append('title', noteTitleInput.value);
    formData.append('content', easyMDE.value());

    try {
        if (id) {
            const response = await fetch(`${API_URL}/notes/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title: noteTitleInput.value, content: easyMDE.value() })
            });
            if (!response.ok) throw new Error('Failed to update note text');
        } else {
            const files = noteFileInput.files;
            for (let i = 0; i < files.length; i++) {
                formData.append('files', files[i]);
            }
            
            const connectToNoteId = connectToNoteSelect.value;
            if (connectToNoteId) {
                formData.append('connect_to_note_id', connectToNoteId);
            }
            const response = await fetch(`${API_URL}/notes`, { method: 'POST', body: formData });
            if (!response.ok) throw new Error('Failed to create note');
        }
        await fetchData();
        closeNoteModal();
    } catch (error) { console.error('Error saving note:', error); }
}

async function handleAddNewAttachments(noteId, files) {
    if (!noteId || !files || files.length === 0) return;
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
        formData.append('files', files[i]);
    }
    try {
        const response = await fetch(`${API_URL}/notes/${noteId}/attachments`, {
            method: 'POST',
            body: formData
        });
        if (!response.ok) throw new Error('Failed to add attachments');
        await fetchData();
        const updatedNote = appData.notes.find(n => n.id == noteId);
        openNoteModal(updatedNote);
    } catch (error) {
        console.error('Error adding attachments:', error);
    }
}

async function handleDeleteAttachment(noteId, attachmentId) {
    if (!noteId || !attachmentId || !confirm('¿Seguro que quieres eliminar este archivo adjunto?')) return;
    try {
        const response = await fetch(`${API_URL}/notes/${noteId}/attachments/${attachmentId}`, { method: 'DELETE' });
        if (!response.ok) throw new Error('Failed to delete attachment');
        await fetchData();
        const updatedNote = appData.notes.find(n => n.id == noteId);
        openNoteModal(updatedNote);
    } catch (error) {
        console.error('Error deleting attachment:', error);
    }
}

async function handleDeleteNote() {
    const id = noteIdInput.value;
    if (!id || !confirm('¿Seguro que quieres eliminar esta nota? Es irreversible.')) return;
    try {
        const response = await fetch(`${API_URL}/notes/${id}`, { method: 'DELETE' });
        if (!response.ok) throw new Error('Failed to delete note');
        fetchData();
        closeNoteModal();
    } catch (error) { console.error('Error deleting note:', error); }
}

function showNotePreview(note) {
    let attachmentsSectionHTML = '';
    if (note.attachments && note.attachments.length > 0) {
        let gridHTML = '<div class="info-attachments-grid">';
        note.attachments.slice(0, 4).forEach(att => {
            gridHTML += `<div class="info-thumbnail">${getAttachmentPreviewHTML(att)}</div>`;
        });
        gridHTML += '</div>';

        attachmentsSectionHTML = `
            <details class="info-toggle" open>
                <summary>
                    <div class="meta-item">
                        <span>Adjuntos</span>
                        <strong>${note.attachments.length}</strong>
                    </div>
                </summary>
                ${gridHTML}
            </details>
        `;
    }

    const connections = appData.connections.filter(c => c.source_id === note.id || c.target_id === note.id);
    let connectionsSectionHTML = '';
    if (connections.length > 0) {
        let connectionsListHTML = '<ul class="info-connections-list">';
        connections.forEach(conn => {
            const otherNoteId = conn.source_id === note.id ? conn.target_id : conn.source_id;
            const otherNote = appData.notes.find(n => n.id === otherNoteId);
            if (otherNote) {
                const colors = getConnectionColors(otherNote);
                connectionsListHTML += `
                    <li data-id="${otherNote.id}" style="
                        background-color: ${colors.backgroundRgba};
                        border-left: 4px solid ${colors.solidRgb};
                        --connection-color-hover: ${colors.hoverRgba};
                        --edit-icon-hover-bg: ${colors.editIconHoverRgba};
                        color: ${colors.solidRgb};
                    ">
                        <span>${otherNote.title || `Nota #${otherNote.id}`}</span>
                        <span class="edit-icon" data-id="${otherNote.id}">&#x270E;</span>
                    </li>`;
            }
        });
        connectionsListHTML += '</ul>';

        connectionsSectionHTML = `
            <details class="info-toggle">
                <summary>
                    <div class="meta-item">
                        <span>Conexiones</span>
                        <strong>${connections.length}</strong>
                    </div>
                </summary>
                ${connectionsListHTML}
            </details>
        `;
    } else {
        connectionsSectionHTML = `
            <div class="meta-item">
                <span>Conexiones</span>
                <strong>0</strong>
            </div>
        `;
    }

    const title = note.title || `Nota #${note.id}`;
    const description = marked.parse(note.content || '');
    const formatDate = (d) => d ? new Date(d).toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : 'N/A';

    infoBox.innerHTML = `
        <h3>${title}</h3>
        <div class="note-content-preview">${description || 'Sin descripción.'}</div>
        <div class="info-meta">
            ${connectionsSectionHTML}
            ${attachmentsSectionHTML}
            <div class="meta-item"><span>Modificado</span> <strong>${formatDate(note.updated_at)}</strong></div>
        </div>
        <div class="info-prompt">Pasa el ratón sobre las conexiones para editar</div>
    `;

    infoBox.classList.remove('hidden');
}

function hideInfo() {
    if (!selectedNote) infoBox.classList.add('hidden');
}

function handleNoteSelection(noteId, fromList = false) {
    if (isConnectMode) {
        handleConnectionCreation(noteId);
        return;
    }

    if (selectedNote && selectedNote.noteData.id === noteId) {
        if (!fromList) openNoteModal(selectedNote.noteData);
        return;
    }

    deselectAll();
    const noteObj = noteObjects.get(noteId);
    if (noteObj) {
        selectedNote = noteObj;
        selectedNote.mesh.scale.set(1.8, 1.8, 1.8);
        const newLi = notesList.querySelector(`li[data-id='${noteId}']`);
        if(newLi) newLi.classList.add('selected');

        if (fromList) {
            camera.position.set(noteObj.mesh.position.x, noteObj.mesh.position.y, noteObj.mesh.position.z + 15);
        }
        orbitControls.target.copy(selectedNote.mesh.position);
        showNotePreview(noteObj.noteData);
    }
}

function deselectAll() {
    if (selectedNote) {
        selectedNote.mesh.scale.set(1, 1, 1);
        const oldLi = notesList.querySelector(`li.selected`);
        if(oldLi) oldLi.classList.remove('selected');
    }
    selectedNote = null;
    orbitControls.target.set(0, 0, 0);
    hideInfo();
}

function resetView() {
    deselectAll();
    orbitControls.target.set(0, 0, 0);
    camera.position.set(0, 0, 50);
}

function toggleConnectMode(forceState = null) {
    isConnectMode = forceState !== null ? forceState : !isConnectMode;
    connectModeBtn.classList.toggle('active', isConnectMode);
    if (isConnectMode) {
        deselectAll();
        showInfo('Modo Conectar: Haz clic en dos notas para unirlas.');
    } else {
        if (firstNoteToConnect) {
            firstNoteToConnect.mesh.scale.set(1, 1, 1);
            firstNoteToConnect = null;
        }
        hideInfo();
    }
}

async function handleConnectionCreation(noteId) {
    const noteObj = noteObjects.get(noteId);
    if (!noteObj) return;
    if (!firstNoteToConnect) {
        firstNoteToConnect = noteObj;
        noteObj.mesh.scale.set(1.8, 1.8, 1.8);
        showInfo(`Nota 1 seleccionada. Elige la segunda nota.`);
    } else {
        if (firstNoteToConnect.noteData.id === noteId) return;
        try {
            const response = await fetch(`${API_URL}/connections`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ source_id: firstNoteToConnect.noteData.id, target_id: noteId })
            });
            if (!response.ok) throw new Error('Failed to create connection');
            fetchData();
        } catch (error) { console.error('Error creating connection:', error); }
        firstNoteToConnect.mesh.scale.set(1, 1, 1);
        firstNoteToConnect = null;
        toggleConnectMode(false);
    }
}

function initScene() {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 50;
    renderer = new THREE.WebGLRenderer({ canvas: sceneCanvas, antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);
    const pointLight = new THREE.PointLight(0xffffff, 0.8);
    pointLight.position.set(50, 50, 50);
    scene.add(pointLight);
    orbitControls = new OrbitControls(camera, renderer.domElement);
    orbitControls.enableDamping = true;
    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();
    createStars();
    animate();
}

function setupDragControls() {
    if (dragControls) dragControls.dispose();
    dragControls = new DragControls(draggableObjects, camera, renderer.domElement);
    dragControls.addEventListener('dragstart', (e) => { 
        orbitControls.enabled = false; 
        e.object.material.emissiveIntensity = 0.9; 
        hoveredNote = null; 
        dragHappened = false;
    });
    dragControls.addEventListener('drag', (e) => { 
        dragHappened = true;
        const noteId = e.object.userData.id;
        appData.connections.forEach(conn => {
            if (conn.source_id === noteId || conn.target_id === noteId) {
                const lineInfo = connectionObjects.get(conn.id);
                if (lineInfo) {
                    const sourcePos = noteObjects.get(conn.source_id).mesh.position;
                    const targetPos = noteObjects.get(conn.target_id).mesh.position;
                    lineInfo.line.geometry.setFromPoints([sourcePos, targetPos]);
                }
            }
        });
    });
    dragControls.addEventListener('dragend', (e) => { 
        orbitControls.enabled = true; 
        e.object.material.emissiveIntensity = 0.6; 
        if(dragHappened) saveNotePosition(e.object.userData.id, e.object.position); 
    });
}

function createStars() {
    for (let i = 0; i < 500; i++) {
        const star = document.createElement('div');
        star.className = 'star';
        const size = Math.random() * 2 + 1;
        star.style.width = `${size}px`;
        star.style.height = `${size}px`;
        star.style.left = `${Math.random() * 100}%`;
        star.style.top = `${Math.random() * 100}%`;
        star.style.animationDelay = `${Math.random() * 5}s`;
        starsContainer.appendChild(star);
    }
}

function animate() {
    requestAnimationFrame(animate);
    orbitControls.update();
    renderer.render(scene, camera);
}

function exportNotes() {
    console.log('Exportar Notas clicked (function not fully implemented)');
}

function importNotes() {
    console.log('Importar Notas clicked (function not fully implemented)');
}

function handleFileImport() {
    console.log('handleFileImport triggered (function not fully implemented)');
}

function initNoteModalView() { // Renamed from initModalView
    optionsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        optionsMenu.classList.toggle('hidden');
    });

    document.addEventListener('click', () => {
        optionsMenu.classList.add('hidden');
    });

    optionsMenu.addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (button) {
            const view = button.dataset.view;
            setModalView(view);
        }
    });

    let isResizing = false;
    let initialWidth, initialX;

    resizer.addEventListener('mousedown', (e) => {
        isResizing = true;
        initialWidth = noteModalContent.offsetWidth;
        initialX = e.clientX;
        orbitControls.enabled = false;
        document.body.classList.add('is-resizing');

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
    });

    function handleMouseMove(e) {
        if (!isResizing) return;
        const deltaX = e.clientX - initialX;
        let newWidth = initialWidth - deltaX;

        const minWidth = window.innerWidth * 0.25;
        const maxWidth = window.innerWidth * 0.80;

        if (newWidth < minWidth) newWidth = minWidth;
        if (newWidth > maxWidth) newWidth = maxWidth;

        noteModalContent.style.width = newWidth + 'px';
    }

    function handleMouseUp() {
        isResizing = false;
        orbitControls.enabled = true;
        document.body.classList.remove('is-resizing');
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
    }
}

function initOptionsModal() {
    // Handle options modal visibility
    optionsBtnHeader.addEventListener('click', () => {
        optionsModal.classList.toggle('hidden');
    });

    optionsModalCloseBtn.addEventListener('click', () => {
        optionsModal.classList.add('hidden');
    });

    optionsModal.addEventListener('click', (e) => {
        if (e.target === optionsModal) { // Clicked on overlay, not content
            optionsModal.classList.add('hidden');
        }
    });

    // Handle toggle connection lines
    toggleConnectionsCheckbox.addEventListener('change', (e) => {
        showConnectionLines = e.target.checked;
        localStorage.setItem('showConnectionLines', showConnectionLines);
        toggleConnectionLines(showConnectionLines);
    });

    // Load initial state from localStorage
    const savedState = localStorage.getItem('showConnectionLines');
    if (savedState !== null) {
        showConnectionLines = JSON.parse(savedState);
        toggleConnectionsCheckbox.checked = showConnectionLines;
    }
}

function toggleConnectionLines(show) {
    connectionObjects.forEach(({ line }) => {
        line.visible = show;
    });
}

function init() {
    initScene();
    fetchData();
    initNoteModalView(); // Call the renamed function
    initOptionsModal(); // Initialize the new options modal

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    sceneCanvas.addEventListener('mousemove', (event) => {
        mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

        if (dragHappened || isConnectMode) {
            if (hoveredNote) {
                hoveredNote = null;
                hideInfo(); // Hide infoBox if dragging or in connect mode
            }
            if (tooltipElement) {
                tooltipElement.style.display = 'none';
                tooltipElement.classList.remove('hover-tooltip');
            }
            return;
        }

        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObjects(draggableObjects);

        if (intersects.length > 0) {
            const intersectedObject = noteObjects.get(intersects[0].object.userData.id);
            if (hoveredNote !== intersectedObject) {
                hoveredNote = intersectedObject;
                // Always hide infoBox when hovering over any note
                // This prevents overlap with the tooltip
                hideInfo(); // Hide infoBox
            }

            if (selectedNote && selectedNote.noteData.id !== hoveredNote.noteData.id) {
                // Hovering over a DIFFERENT note when one is selected
                if (!tooltipElement) createTooltip();

                tooltipElement.classList.add('hover-tooltip');
                tooltipElement.textContent = hoveredNote.noteData.title || 'Nota sin título';

                const screenPosition = toScreenPosition(hoveredNote.mesh, camera);
                tooltipElement.style.left = `${screenPosition.x}px`;
                tooltipElement.style.top = `${screenPosition.y - 70}px`; // Increased offset for more space
                tooltipElement.style.display = 'block';
            } else {
                // Hovering over the SELECTED note, or no note selected
                if (tooltipElement) {
                    tooltipElement.style.display = 'none';
                    tooltipElement.classList.remove('hover-tooltip');
                }
                // If no note is selected, show infoBox for hovered note
                if (!selectedNote) {
                    showNotePreview(hoveredNote.noteData);
                }
            }
        } else { // Not hovering over any note
            if (hoveredNote) {
                hoveredNote = null;
                if (!selectedNote) hideInfo(); // Only hide infoBox if nothing is selected
            }
            // If a note is selected, show its infoBox when not hovering over any note
            if (selectedNote) {
                showNotePreview(selectedNote.noteData);
            } else {
                hideInfo(); // Hide infoBox if nothing is selected and not hovering
            }
            if (tooltipElement) {
                tooltipElement.style.display = 'none';
                tooltipElement.classList.remove('hover-tooltip');
            }
        }
    });

    let mouseDownTime;
    sceneCanvas.addEventListener('mousedown', () => {
        mouseDownTime = new Date().getTime();
    });

    sceneCanvas.addEventListener('click', (e) => {
        const clickDuration = new Date().getTime() - mouseDownTime;

        setTimeout(() => {
            if (dragHappened) {
                dragHappened = false;
                return;
            }
            raycaster.setFromCamera(mouse, camera);
            const intersects = raycaster.intersectObjects(draggableObjects);
            if (intersects.length > 0) {
                const clickedNoteId = intersects[0].object.userData.id;
                if (selectedNote && selectedNote.noteData.id === clickedNoteId) {
                    // Clicked on the already selected note, open modal
                    openNoteModal(selectedNote.noteData);
                } else {
                    // Clicked on a different note, or no note was selected
                    handleNoteSelection(clickedNoteId);
                }
            } else {
                if (!isConnectMode && clickDuration < 500) {
                    deselectAll();
                }
            }
        }, 10);
    });

    newNoteBtn.addEventListener('click', () => openNoteModal());
    newNoteBtn.addEventListener('mouseover', (e) => showTooltip(e.currentTarget, 'Nueva Nota'));
    newNoteBtn.addEventListener('mouseout', hideTooltip);

    searchListBtn.addEventListener('click', () => listModal.classList.remove('hidden'));
    searchListBtn.addEventListener('mouseover', (e) => showTooltip(e.currentTarget, 'Listar Notas'));
    searchListBtn.addEventListener('mouseout', hideTooltip);

    connectModeBtn.addEventListener('click', () => toggleConnectMode());
    connectModeBtn.addEventListener('mouseover', (e) => showTooltip(e.currentTarget, 'Modo Conectar'));
    connectModeBtn.addEventListener('mouseout', hideTooltip);

    resetViewBtn.addEventListener('click', resetView);
    resetViewBtn.addEventListener('mouseover', (e) => showTooltip(e.currentTarget, 'Reiniciar Vista'));
    resetViewBtn.addEventListener('mouseout', hideTooltip);

    exportBtn.addEventListener('click', exportNotes);
    exportBtn.addEventListener('mouseover', (e) => showTooltip(e.currentTarget, 'Exportar Notas'));
    exportBtn.addEventListener('mouseout', hideTooltip);

    importBtn.addEventListener('click', importNotes);
    importBtn.addEventListener('mouseover', (e) => showTooltip(e.currentTarget, 'Importar Notas'));
    importBtn.addEventListener('mouseout', hideTooltip);
    importFileInput.addEventListener('change', handleFileImport);

    noteModalCloseBtn.addEventListener('click', closeNoteModal);
    listModalCloseBtn.addEventListener('click', closeListModal);
    noteForm.addEventListener('submit', handleFormSubmit);
    deleteNoteBtn.addEventListener('click', handleDeleteNote);
    searchInput.addEventListener('input', renderNotesList);

    fileUploadArea.addEventListener('dragover', (e) => { e.preventDefault(); fileUploadArea.classList.add('dragover'); });
    fileUploadArea.addEventListener('dragleave', () => fileUploadArea.classList.remove('dragover'));
    fileUploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        fileUploadArea.classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files.length === 0) return;
        const noteId = noteIdInput.value;
        if (noteId) {
            handleAddNewAttachments(noteId, files);
        } else {
            noteFileInput.files = files;
            const fileLabel = fileUploadArea.querySelector('label');
            if(fileLabel) fileLabel.textContent = `${files.length} archivo(s) seleccionado(s)`;
        }
    });

    infoBox.addEventListener('click', (e) => {
        const editIcon = e.target.closest('.edit-icon');
        const listItem = e.target.closest('.info-connections-list li');

        if (editIcon) {
            const noteId = parseInt(editIcon.dataset.id, 10);
            const noteToEdit = appData.notes.find(n => n.id === noteId);
            if (noteToEdit) openNoteModal(noteToEdit);
        } else if (listItem) {
            const noteId = parseInt(listItem.dataset.id, 10);
            handleNoteSelection(noteId, true);
        }
    });

    noteConnectionsDisplay.addEventListener('click', (e) => {
        const editIcon = e.target.closest('.edit-icon');
        const listItem = e.target.closest('.info-connections-list li');

        if (editIcon) {
            const noteId = parseInt(editIcon.dataset.id, 10);
            const noteToEdit = appData.notes.find(n => n.id === noteId);
            if (noteToEdit) openNoteModal(noteToEdit);
        } else if (listItem) {
            const noteId = parseInt(listItem.dataset.id, 10);
            const noteToEdit = appData.notes.find(n => n.id === noteId);
            if (noteToEdit) openNoteModal(noteToEdit);
        }
    });

    noteConnectionsDisplay.addEventListener('mouseover', (e) => {
        const editIcon = e.target.closest('.edit-icon');
        if (editIcon) showTooltip(editIcon, 'Editar Nota');
    });

    noteConnectionsDisplay.addEventListener('mouseout', (e) => {
        const editIcon = e.target.closest('.edit-icon');
        if (editIcon) hideTooltip();
    });

    infoBox.addEventListener('mouseover', (e) => {
        const editIcon = e.target.closest('.edit-icon');
        if (editIcon) showTooltip(editIcon, 'Editar Nota');
    });

    infoBox.addEventListener('mouseout', (e) => {
        const editIcon = e.target.closest('.edit-icon');
        if (editIcon) hideTooltip();
    });

    filePreview.addEventListener('click', (e) => {
        if (e.target.classList.contains('delete-attachment-btn')) {
            const noteId = e.target.dataset.noteId;
            const attachmentId = e.target.dataset.attachmentId;
            handleDeleteAttachment(noteId, attachmentId);
        }
    });
}

init();