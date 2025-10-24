// Costante per la chiave di localStorage delle issues
const ISSUE_KEY = 'kanbanIssues';
// Costante per la chiave di localStorage del tema
const THEME_KEY = 'kanbanTheme'; 

let issues = [];
const STATUSES = ['backlog', 'in-progress', 'review', 'done'];
let currentSearchTerm = ''; 

// Variabile globale per memorizzare l'ID dell'issue da eliminare in attesa di conferma
let issueIdToDelete = null; 

// NUOVO: Mappatura numerica per l'ordinamento (più alto = più prioritario)
const PRIORITY_ORDER = {
    'critical': 3,
    'high': 2,
    'medium': 1,
    // Qualsiasi altra priorità non definita avrà valore 0
};

/**
 * Funzione di confronto per ordinare le issues in base alla priorità (decrescente).
 */
const sortByPriority = (a, b) => {
    const priorityA = PRIORITY_ORDER[a.priority] || 0;
    const priorityB = PRIORITY_ORDER[b.priority] || 0;
    
    // Ordine decrescente: B - A (l'elemento con valore maggiore [critical=3] viene prima)
    return priorityB - priorityA; 
};


// --- Funzioni Tema ---

const loadTheme = () => {
    const savedTheme = localStorage.getItem(THEME_KEY) || 'light';
    applyTheme(savedTheme);
};

const applyTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme); 
    localStorage.setItem(THEME_KEY, theme);

    const themeIcon = document.getElementById('theme-icon');
    if (themeIcon) {
        themeIcon.textContent = theme === 'dark' ? '🌙' : '☀️';
    }
};

const toggleTheme = () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    applyTheme(newTheme);
};

// --- Funzioni di Persistenza e Utilità ---

const loadIssues = () => {
    const storedIssues = localStorage.getItem(ISSUE_KEY);
    if (storedIssues) {
        try {
            issues = JSON.parse(storedIssues);
        } catch (e) {
            console.error("Errore nel parsing del localStorage:", e);
            issues = [];
        }
    }
};

const saveIssues = () => {
    localStorage.setItem(ISSUE_KEY, JSON.stringify(issues));
};

const getPriorityClasses = (priority) => {
    switch (priority) {
        case 'high': return 'badge-warning';
        case 'medium': return 'badge-info';
        case 'critical': return 'badge-error';
        default: return 'badge-ghost';
    }
};

/**
 * Formatta la data e verifica se è scaduta.
 * @param {string} dateString - La data della scadenza (YYYY-MM-DD).
 * @returns {object} Un oggetto con la stringa formattata e le classi di stato.
 */
const formatDeadline = (dateString) => {
    if (!dateString) {
        return { text: 'Nessuna scadenza', classes: 'text-gray-400' };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0); 
    const deadlineDate = new Date(dateString);
    deadlineDate.setHours(0, 0, 0, 0); 

    const diffTime = deadlineDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    const formattedDate = new Date(dateString).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });

    let classes = 'text-sm font-semibold';
    let text = formattedDate;

    if (diffDays === 0) {
        classes += ' text-warning';
        text += ' (Oggi)';
    } else if (diffDays < 0) {
        classes += ' text-error font-extrabold';
        text += ' (SCADUTA)';
    } else if (diffDays <= 3) {
        classes += ' text-warning';
    } else {
        classes += ' text-success';
    }

    return { text, classes };
};


// --- Funzioni Dettagli e Filtro ---

const showIssueDetails = (id) => {
    const issue = issues.find(i => i.id === id);
    const modal = document.getElementById('details_modal');

    if (!issue || !modal) return;
    
    // Formatta la scadenza per la modale
    const deadlineInfo = formatDeadline(issue.deadline);

    document.getElementById('detail-title').textContent = issue.title;
    document.getElementById('detail-description').textContent = issue.description;
    
    const priorityElement = document.getElementById('detail-priority');
    priorityElement.textContent = issue.priority;
    priorityElement.className = `badge ${getPriorityClasses(issue.priority)}`;
    
    document.getElementById('detail-assignee').textContent = issue.assignee;
    
    const statusElement = document.getElementById('detail-status');
    statusElement.textContent = issue.status.toUpperCase().replace('-', ' ');
    statusElement.className = `badge badge-lg badge-outline`;

    const detailContainer = modal.querySelector('.modal-box .space-y-2.mb-4');
    
    // Rimuove la vecchia scadenza se c'è
    const existingDeadline = modal.querySelector('#detail-deadline');
    if (existingDeadline) existingDeadline.parentElement.remove();
    
    // Inserisce la nuova scadenza
    if (detailContainer) {
        const deadlineParagraph = document.createElement('p');
        deadlineParagraph.innerHTML = `<strong>Scadenza:</strong> <span id="detail-deadline" class="${deadlineInfo.classes}">${deadlineInfo.text}</span>`;
        detailContainer.appendChild(deadlineParagraph);
    }

    modal.showModal();
};

const filterIssues = () => {
    const searchInput = document.getElementById('search-input');
    currentSearchTerm = searchInput ? searchInput.value.toLowerCase() : '';
    renderBoard();
};


// --- Funzioni di Rendering ---

const createIssueCard = (issue) => {
    const card = document.createElement('div'); 
    card.id = `issue-${issue.id}`;
    
    card.className = 'card bg-base-200 shadow-sm p-4 cursor-pointer hover:shadow-lg transition duration-200';
    card.onclick = () => showIssueDetails(issue.id); 

    const priorityClass = getPriorityClasses(issue.priority);
    const priorityBadge = `<div class="badge ${priorityClass} badge-sm">${issue.priority}</div>`;

    const moveOptions = STATUSES
        .filter(s => s !== issue.status)
        .map(status => `<li onclick="handleMoveIssue('${issue.id}', '${status}', event)"><a>Sposta in ${status.charAt(0).toUpperCase() + status.slice(1).replace('-', ' ')}</a></li>`)
        .join('');

    let highlightedTitle = issue.title;
    if (currentSearchTerm) {
        const regex = new RegExp(currentSearchTerm, 'gi'); 
        highlightedTitle = issue.title.replace(regex, (match) => 
            `<span class="bg-yellow-300 font-extrabold text-black rounded px-0.5">${match}</span>`
        );
    }

    // Formatta la scadenza per la card
    const deadlineInfo = formatDeadline(issue.deadline);

    card.innerHTML = `
        <div class="flex justify-between items-start mb-2 gap-2">
            <h3 class="font-bold text-md flex-grow truncate">${highlightedTitle}</h3> 
            ${priorityBadge}
        </div>
        <p class="text-sm text-gray-600 mb-2 truncate">${issue.description}</p>
        
        <p class="text-xs mb-2">Scadenza: <span class="${deadlineInfo.classes}">${deadlineInfo.text}</span></p>
        
        <div class="flex justify-between items-center mt-2 border-t pt-2" onclick="event.stopPropagation()">
            <span class="badge badge-outline badge-sm">${issue.assignee}</span>
            <div class="flex gap-2">
                <div class="dropdown dropdown-top dropdown-end">
                    <div tabindex="0" role="button" class="btn btn-sm btn-info btn-outline">Sposta</div>
                    <ul tabindex="0" class="dropdown-content z-[1] menu p-2 shadow bg-base-100 rounded-box w-52">
                        ${moveOptions}
                    </ul>
                </div>
                <button class="btn btn-sm btn-error btn-outline" onclick="showDeleteConfirmation('${issue.id}', event)">Elimina</button>
            </div>
        </div>
    `;

    return card;
};

const updateCounts = () => {
    const counts = issues.reduce((acc, issue) => {
        acc[issue.status] = (acc[issue.status] || 0) + 1;
        return acc;
    }, {});

    STATUSES.forEach(status => {
        const countElement = document.getElementById(`count-${status}`);
        if (countElement) {
            countElement.textContent = counts[status] || 0;
        }
    });
};

const renderBoard = () => {
    let filteredIssues = issues;
    if (currentSearchTerm) {
        filteredIssues = issues.filter(issue => 
            issue.title.toLowerCase().includes(currentSearchTerm) ||
            issue.description.toLowerCase().includes(currentSearchTerm) ||
            issue.assignee.toLowerCase().includes(currentSearchTerm)
        );
    }
    
    // === NUOVA LOGICA DI ORDINAMENTO ===
    // Ordina le issue filtrate per priorità decrescente prima di renderle
    filteredIssues.sort(sortByPriority);
    // ===================================

    STATUSES.forEach(status => {
        const container = document.getElementById(`issues-${status}`);
        if (container) {
            container.innerHTML = ''; 
        }
    });

    const issuesToRender = filteredIssues.reduce((acc, issue) => {
        acc[issue.status] = acc[issue.status] || [];
        acc[issue.status].push(issue);
        return acc;
    }, {});

    STATUSES.forEach(status => {
        const container = document.getElementById(`issues-${status}`);
        const statusIssues = issuesToRender[status] || [];
        
        if (statusIssues.length === 0 && container) {
            container.innerHTML = `<div class="text-center text-gray-400 p-8">Nessuna issue in ${status.replace('-', ' ')}</div>`;
        } else {
            statusIssues.forEach(issue => {
                const card = createIssueCard(issue);
                container.appendChild(card);
            });
        }
    });

    updateCounts(); 
};


// --- Funzioni CRUD ---

const handleNewIssueSubmit = (event) => {
    event.preventDefault();

    const title = document.getElementById('issue-title').value;
    const description = document.getElementById('issue-description').value;
    const assignee = document.getElementById('issue-assignee').value;
    const priority = document.getElementById('issue-priority').value;
    // Recupera la scadenza
    const deadline = document.getElementById('issue-deadline').value; 
    
    const newId = Date.now().toString();

    // Aggiunge la scadenza all'oggetto issue
    const newIssue = { id: newId, title, description, assignee, priority, deadline, status: 'backlog' };

    issues.push(newIssue);
    saveIssues();
    renderBoard();

    document.getElementById('new-issue-form').reset();
    document.getElementById('new_issue_modal').close();
};

const handleMoveIssue = (id, newStatus, event) => {
    event.stopPropagation();
    const issueIndex = issues.findIndex(i => i.id === id);
    if (issueIndex !== -1) {
        issues[issueIndex].status = newStatus;
        saveIssues();
        renderBoard();
    }
};

/**
 * Mostra la modale di conferma prima di procedere con l'eliminazione.
 */
const showDeleteConfirmation = (id, event) => {
    event.stopPropagation();
    
    const issue = issues.find(i => i.id === id);
    if (!issue) return;

    issueIdToDelete = id;
    const titleSpan = document.getElementById('issue-to-delete-title');
    if (titleSpan) {
        titleSpan.textContent = issue.title;
    }

    document.getElementById('delete_confirm_modal').showModal();
};

/**
 * Esegue l'eliminazione dopo che l'utente ha confermato.
 */
const confirmDeleteIssue = () => {
    if (!issueIdToDelete) return;

    issues = issues.filter(i => i.id !== issueIdToDelete);

    issueIdToDelete = null;
    saveIssues();
    renderBoard();

    document.getElementById('delete_confirm_modal').close();
};


// Rende le funzioni disponibili globalmente (necessario per onclick nell'HTML)
window.handleMoveIssue = handleMoveIssue;
window.showDeleteConfirmation = showDeleteConfirmation; 
window.confirmDeleteIssue = confirmDeleteIssue; 
window.showIssueDetails = showIssueDetails; 
window.toggleTheme = toggleTheme; 

// --- Inizializzazione ---

document.addEventListener('DOMContentLoaded', () => {
    // 1. Carica la preferenza del tema
    loadTheme();

    // 2. Carica dati e ricostruisce la board
    loadIssues();
    renderBoard();

    // 3. Listener per il Form di Creazione
    const newIssueForm = document.getElementById('new-issue-form');
    if (newIssueForm) {
        newIssueForm.addEventListener('submit', handleNewIssueSubmit);
    }
    
    // 4. Listener per l'apertura della Modale Nuova Issue
    const openModalBtn = document.getElementById('open-issue-btn');
    const issueModal = document.getElementById('new_issue_modal');
    if (openModalBtn && issueModal) {
        openModalBtn.addEventListener('click', () => {
            issueModal.showModal();
        });
    }

    // 5. Listener per la Casella di Ricerca
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.addEventListener('input', filterIssues);
    }
    
    // 6. Listener per il pulsante Tema
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', toggleTheme);
    }
});