// ============================================
// TechCorp - Plateforme de Recrutement
// Frontend JavaScript (Tailwind CSS + Auth)
// ============================================

const API = '';
let currentPage = 'offres';
let currentOffreId = null;
let currentUser = null; // null = non connecté

// ============================================
// AUTHENTIFICATION
// ============================================
async function checkAuth() {
  try {
    const res = await fetch(`${API}/api/auth/me`);
    if (res.ok) {
      const data = await res.json();
      currentUser = data.user;
    } else {
      currentUser = null;
    }
  } catch (err) {
    currentUser = null;
  }
  updateUI();
}

function updateUI() {
  const isLoggedIn = !!currentUser;
  const isRH = isLoggedIn && currentUser.role === 'rh';
  const isCandidat = isLoggedIn && currentUser.role === 'candidat';

  // Nav visibility
  document.getElementById('nav-dashboard').classList.toggle('hidden', !isRH);
  document.getElementById('nav-candidatures').classList.toggle('hidden', !isRH);
  document.getElementById('nav-nouvelle-offre').classList.toggle('hidden', !isRH);
  document.getElementById('nav-mes-candidatures').classList.toggle('hidden', !isCandidat);
  document.getElementById('nav-login').classList.toggle('hidden', isLoggedIn);
  document.getElementById('nav-register').classList.toggle('hidden', isLoggedIn);

  // "Nouvelle offre" button on offres page
  const btnNouvelle = document.getElementById('btnNouvelleOffre');
  if (btnNouvelle) btnNouvelle.classList.toggle('hidden', !isRH);

  // Candidature form vs login prompt
  const formContainer = document.getElementById('candidatureFormContainer');
  const loginPrompt = document.getElementById('candidatureLoginPrompt');
  if (formContainer && loginPrompt) {
    formContainer.classList.toggle('hidden', !isCandidat);
    loginPrompt.classList.toggle('hidden', isCandidat);
  }

  // Candidats section in offre detail (RH only)
  const candidatsSection = document.getElementById('offreCandidatsSection');
  if (candidatsSection) candidatsSection.classList.toggle('hidden', !isRH);

  // Sidebar footer
  const footer = document.getElementById('sidebarFooter');
  if (isLoggedIn) {
    const initials = (currentUser.prenom[0] + currentUser.nom[0]).toUpperCase();
    const roleBadge = isRH ? 'RH' : 'Candidat';
    const bgColor = isRH ? 'bg-indigo-600' : 'bg-emerald-600';
    footer.innerHTML = `
      <div class="flex items-center gap-3 mb-3">
        <div class="w-10 h-10 ${bgColor} rounded-full flex items-center justify-center font-bold text-xs">${initials}</div>
        <div class="flex-1 min-w-0">
          <p class="font-semibold text-sm truncate">${currentUser.prenom} ${currentUser.nom}</p>
          <p class="text-xs text-gray-400">${roleBadge}</p>
        </div>
      </div>
      <button onclick="logout()" class="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm text-gray-400 hover:text-white hover:bg-white/10 transition-all">
        <i class="fas fa-sign-out-alt"></i> Déconnexion
      </button>
    `;
  } else {
    footer.innerHTML = `
      <div class="space-y-2">
        <button onclick="navigateTo('login')" class="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-indigo-600 rounded-lg text-sm font-semibold hover:bg-indigo-700 transition-all">
          <i class="fas fa-sign-in-alt"></i> Se connecter
        </button>
        <button onclick="navigateTo('register')" class="w-full flex items-center justify-center gap-2 px-3 py-2.5 border border-white/20 rounded-lg text-sm font-medium text-gray-300 hover:bg-white/10 transition-all">
          <i class="fas fa-user-plus"></i> Créer un compte
        </button>
      </div>
    `;
  }

  // Pre-fill candidature form for logged-in candidat
  if (isCandidat) {
    const prenomInput = document.getElementById('candPrenom');
    const nomInput = document.getElementById('candNom');
    const emailInput = document.getElementById('candEmail');
    if (prenomInput && !prenomInput.value) prenomInput.value = currentUser.prenom;
    if (nomInput && !nomInput.value) nomInput.value = currentUser.nom;
    if (emailInput && !emailInput.value) emailInput.value = currentUser.email;
  }

  // Re-bind nav links after footer update
  bindNavLinks();
}

async function logout() {
  try {
    await fetch(`${API}/api/auth/logout`, { method: 'POST' });
    currentUser = null;
    updateUI();
    navigateTo('offres');
    showToast('Déconnexion réussie', 'success');
  } catch (err) {
    showToast('Erreur de déconnexion', 'error');
  }
}

// ============================================
// NAVIGATION SPA
// ============================================
function navigateTo(page, data) {
  // Auth guards
  const rhPages = ['dashboard', 'candidatures', 'nouvelle-offre'];
  const authPages = ['mes-candidatures'];

  if (rhPages.includes(page) && (!currentUser || currentUser.role !== 'rh')) {
    showToast('Accès réservé aux RH', 'error');
    return;
  }
  if (authPages.includes(page) && !currentUser) {
    navigateTo('login');
    return;
  }
  // If logged in, don't show login/register
  if ((page === 'login' || page === 'register') && currentUser) {
    navigateTo('offres');
    return;
  }

  document.querySelectorAll('.nav-link').forEach(l => {
    l.classList.remove('active');
    l.classList.add('text-gray-400');
  });
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));

  const pageEl = document.getElementById('page-' + page);
  if (pageEl) pageEl.classList.add('active');

  const link = document.querySelector(`[data-page="${page}"]`);
  if (link) {
    link.classList.add('active');
    link.classList.remove('text-gray-400');
  }

  const titles = {
    'login': 'Connexion',
    'register': 'Inscription',
    'dashboard': 'Tableau de bord',
    'offres': 'Offres d\'emploi',
    'candidatures': 'Candidatures',
    'nouvelle-offre': 'Publier une offre',
    'offre-detail': 'Détail de l\'offre',
    'mes-candidatures': 'Mes candidatures'
  };
  document.getElementById('pageTitle').textContent = titles[page] || 'TechCorp';
  currentPage = page;

  switch (page) {
    case 'dashboard': loadDashboard(); break;
    case 'offres': loadOffres(); break;
    case 'candidatures': loadCandidatures(); break;
    case 'mes-candidatures': loadMesCandidatures(); break;
    case 'offre-detail':
      if (data && data.id) { currentOffreId = data.id; loadOffreDetail(data.id); }
      break;
  }

  document.getElementById('sidebar').classList.remove('open');
}

function bindNavLinks() {
  document.querySelectorAll('.nav-link').forEach(link => {
    // Remove old listeners by cloning
    const newLink = link.cloneNode(true);
    link.parentNode.replaceChild(newLink, link);
    newLink.addEventListener('click', (e) => { e.preventDefault(); navigateTo(newLink.dataset.page); });
  });
}

// Mobile menu
document.getElementById('menuToggle').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

// Search
document.getElementById('globalSearch').addEventListener('input', debounce((e) => {
  if (currentPage === 'offres') loadOffres(e.target.value);
}, 300));

// ============================================
// DASHBOARD (RH only)
// ============================================
async function loadDashboard() {
  try {
    const res = await fetch(`${API}/api/stats`);
    if (!res.ok) return;
    const data = await res.json();

    animateNumber('statOffres', data.offres_actives);
    animateNumber('statCandidatures', data.total_candidatures);
    animateNumber('statNouvelles', data.nouvelles_candidatures);
    document.getElementById('statScore').textContent = data.score_moyen + '%';

    // Top candidats
    const topList = document.getElementById('topCandidatsList');
    if (data.top_candidats.length === 0) {
      topList.innerHTML = '<p class="text-center text-gray-400 py-8"><i class="fas fa-inbox text-4xl block mb-3"></i>Aucun candidat avec score ≥ 70%</p>';
    } else {
      topList.innerHTML = data.top_candidats.map(c => `
        <div class="flex items-center gap-3.5 p-3.5 rounded-lg border border-gray-100 hover:bg-gray-50 hover:border-gray-200 transition-all">
          <div class="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0" style="background:${getScoreColor(c.score_matching)}">${c.prenom[0]}${c.nom[0]}</div>
          <div class="flex-1 min-w-0">
            <h4 class="font-semibold text-sm text-gray-800">${c.prenom} ${c.nom}</h4>
            <p class="text-xs text-indigo-500 font-medium truncate">${c.offre_titre}</p>
          </div>
          <span class="px-3 py-1.5 rounded-full text-white text-xs font-bold shrink-0" style="background:${getScoreColor(c.score_matching)}">${c.score_matching}%</span>
        </div>
      `).join('');
    }

    // Par offre
    const parOffreEl = document.getElementById('parOffreList');
    if (data.candidatures_par_offre.length === 0) {
      parOffreEl.innerHTML = '<p class="text-center text-gray-400 py-8"><i class="fas fa-chart-bar text-4xl block mb-3"></i>Aucune donnée</p>';
    } else {
      parOffreEl.innerHTML = data.candidatures_par_offre.map(o => `
        <div>
          <h4 class="text-sm font-semibold text-gray-800">${o.titre}</h4>
          <p class="text-xs text-gray-500 mb-2">${o.nb_candidatures} candidature(s) · Score moyen: ${o.score_moyen || 0}%</p>
          <div class="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div class="h-full bg-gradient-to-r from-indigo-600 to-indigo-400 rounded-full transition-all duration-500" style="width:${Math.min(o.nb_candidatures * 10, 100)}%"></div>
          </div>
        </div>
      `).join('');
    }
  } catch (err) {
    console.error('Erreur dashboard:', err);
    showToast('Erreur de chargement du tableau de bord', 'error');
  }
}

// ============================================
// OFFRES
// ============================================
const contratColors = {
  'CDI': 'bg-blue-100 text-blue-700',
  'CDD': 'bg-amber-100 text-amber-800',
  'Stage': 'bg-emerald-100 text-emerald-700',
  'Alternance': 'bg-violet-100 text-violet-700',
  'Freelance': 'bg-pink-100 text-pink-700'
};

async function loadOffres(search = '') {
  try {
    const departement = document.getElementById('filterDepartement').value;
    const contrat = document.getElementById('filterContrat').value;
    const globalSearch = document.getElementById('globalSearch').value;
    const q = search || globalSearch;

    let url = `${API}/api/offres?`;
    if (q) url += `search=${encodeURIComponent(q)}&`;
    if (departement) url += `departement=${encodeURIComponent(departement)}&`;
    if (contrat) url += `type_contrat=${encodeURIComponent(contrat)}&`;

    const res = await fetch(url);
    const offres = await res.json();
    const container = document.getElementById('offresList');

    if (offres.length === 0) {
      container.innerHTML = `
        <div class="col-span-full text-center py-20 text-gray-400">
          <i class="fas fa-search text-5xl mb-4 block"></i>
          <h3 class="text-lg font-semibold text-gray-600 mb-2">Aucune offre trouvée</h3>
          <p class="mb-5">Essayez de modifier vos filtres.</p>
        </div>`;
      return;
    }

    container.innerHTML = offres.map(o => `
      <div class="bg-white rounded-xl p-6 border border-gray-100 shadow-sm hover:-translate-y-1 hover:shadow-xl hover:border-indigo-200 cursor-pointer transition-all duration-200 flex flex-col gap-3" onclick="navigateTo('offre-detail', {id: ${o.id}})">
        <div class="flex items-center justify-between">
          <span class="text-[0.7rem] font-bold uppercase tracking-wide px-3 py-1 rounded-full ${contratColors[o.type_contrat] || 'bg-gray-100 text-gray-600'}">${o.type_contrat}</span>
          <span class="text-xs text-gray-400">${formatDate(o.date_publication)}</span>
        </div>
        <h3 class="text-base font-bold text-gray-900 leading-snug">${o.titre}</h3>
        <div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
          <span><i class="fas fa-building mr-1 text-gray-400"></i>${o.departement}</span>
          <span><i class="fas fa-map-marker-alt mr-1 text-gray-400"></i>${o.localisation}</span>
          ${o.experience_min > 0 ? `<span><i class="fas fa-clock mr-1 text-gray-400"></i>${o.experience_min}+ ans</span>` : ''}
        </div>
        ${o.salaire_min && o.salaire_max ? `<p class="text-sm font-semibold text-emerald-600"><i class="fas fa-euro-sign mr-1"></i>${formatSalaire(o.salaire_min)} - ${formatSalaire(o.salaire_max)} €/an</p>` : ''}
        <p class="text-sm text-gray-500 leading-relaxed">${truncate(o.description, 120)}</p>
        <div class="flex flex-wrap gap-1.5">
          ${o.competences_requises.split(',').slice(0, 4).map(c => `<span class="px-2.5 py-1 bg-indigo-50 text-indigo-600 rounded-full text-[0.7rem] font-medium">${c.trim()}</span>`).join('')}
          ${o.competences_requises.split(',').length > 4 ? `<span class="px-2.5 py-1 bg-gray-100 text-gray-500 rounded-full text-[0.7rem] font-medium">+${o.competences_requises.split(',').length - 4}</span>` : ''}
        </div>
        <div class="mt-auto pt-3 border-t border-gray-100">
          <button class="inline-flex items-center gap-1.5 text-sm text-indigo-600 font-semibold hover:text-indigo-700" onclick="event.stopPropagation(); navigateTo('offre-detail', {id: ${o.id}})">
            Voir détails <i class="fas fa-arrow-right text-xs"></i>
          </button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    console.error('Erreur offres:', err);
    showToast('Erreur de chargement des offres', 'error');
  }
}

document.getElementById('filterDepartement').addEventListener('change', () => loadOffres());
document.getElementById('filterContrat').addEventListener('change', () => loadOffres());

// ============================================
// OFFRE DETAIL
// ============================================
async function loadOffreDetail(id) {
  try {
    const res = await fetch(`${API}/api/offres/${id}`);
    const offre = await res.json();
    document.getElementById('candidatureOffreId').value = id;

    const isRH = currentUser && currentUser.role === 'rh';

    document.getElementById('offreDetailHeader').innerHTML = `
      <div class="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-6">
        <div>
          <span class="text-[0.7rem] font-bold uppercase tracking-wide px-3 py-1 rounded-full ${contratColors[offre.type_contrat] || 'bg-gray-100 text-gray-600'}">${offre.type_contrat}</span>
          <h2 class="text-2xl font-extrabold text-gray-900 mt-2">${offre.titre}</h2>
          <div class="flex flex-wrap gap-x-5 gap-y-1 mt-3 text-sm text-gray-500">
            <span><i class="fas fa-building text-indigo-500 mr-1.5"></i>${offre.departement}</span>
            <span><i class="fas fa-map-marker-alt text-indigo-500 mr-1.5"></i>${offre.localisation}</span>
            <span><i class="fas fa-clock text-indigo-500 mr-1.5"></i>Min. ${offre.experience_min} ans</span>
            ${offre.salaire_min && offre.salaire_max ? `<span><i class="fas fa-euro-sign text-indigo-500 mr-1.5"></i>${formatSalaire(offre.salaire_min)} - ${formatSalaire(offre.salaire_max)} €/an</span>` : ''}
          </div>
        </div>
        ${isRH ? `<button onclick="deleteOffre(${id})" class="inline-flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg text-sm font-semibold hover:bg-red-600 transition-all shrink-0"><i class="fas fa-trash"></i> Supprimer</button>` : ''}
      </div>
      <div class="mb-6">
        <h3 class="font-bold text-gray-700 mb-2">Description du poste</h3>
        <p class="text-sm text-gray-600 leading-relaxed">${offre.description}</p>
      </div>
      <div>
        <h3 class="font-bold text-gray-700 mb-2">Compétences requises</h3>
        <div class="flex flex-wrap gap-2">
          ${offre.competences_requises.split(',').map(c => `<span class="px-3.5 py-1.5 bg-indigo-50 text-indigo-600 rounded-full text-sm font-medium">${c.trim()}</span>`).join('')}
        </div>
      </div>
    `;

    // Update candidature form visibility
    updateUI();

    // Pre-fill form if candidat
    if (currentUser && currentUser.role === 'candidat') {
      const prenomInput = document.getElementById('candPrenom');
      const nomInput = document.getElementById('candNom');
      const emailInput = document.getElementById('candEmail');
      if (prenomInput) prenomInput.value = currentUser.prenom;
      if (nomInput) nomInput.value = currentUser.nom;
      if (emailInput) emailInput.value = currentUser.email;
    }

    if (isRH) loadOffreCandidatures(id);
  } catch (err) {
    console.error('Erreur détail:', err);
    showToast('Erreur de chargement', 'error');
  }
}

async function loadOffreCandidatures(offreId) {
  try {
    const res = await fetch(`${API}/api/offres/${offreId}/candidatures`);
    if (!res.ok) return;
    const candidatures = await res.json();
    document.getElementById('nbCandidatsOffre').textContent = candidatures.length;

    const container = document.getElementById('offreCandidaturesList');
    if (candidatures.length === 0) {
      container.innerHTML = '<p class="text-center text-gray-400 py-8"><i class="fas fa-inbox text-3xl block mb-2"></i>Aucune candidature pour le moment</p>';
      return;
    }

    container.innerHTML = candidatures.map(c => `
      <div class="flex items-start gap-3.5 p-4 rounded-lg border border-gray-100 hover:bg-gray-50 transition-all">
        <div class="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0" style="background:${getScoreColor(c.score_matching)}">${c.prenom[0]}${c.nom[0]}</div>
        <div class="flex-1 min-w-0">
          <h4 class="font-semibold text-sm text-gray-800">${c.prenom} ${c.nom}</h4>
          <p class="text-xs text-gray-500 mt-0.5"><i class="fas fa-envelope mr-1"></i>${c.email}</p>
          <p class="text-xs text-gray-500"><i class="fas fa-briefcase mr-1"></i>${c.experience_annees} ans · ${c.niveau_etude}</p>
          ${c.competences ? `<div class="flex flex-wrap gap-1 mt-2">${c.competences.split(',').slice(0, 5).map(t => `<span class="px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded-full text-[0.65rem] font-medium">${t.trim()}</span>`).join('')}</div>` : ''}
        </div>
        <div class="flex flex-col items-end gap-2 shrink-0">
          <span class="px-3.5 py-2 rounded-full text-white text-sm font-bold" style="background:${getScoreColor(c.score_matching)}">${c.score_matching}%</span>
          <select class="px-2 py-1 border border-gray-200 rounded-md text-xs text-gray-600 bg-white cursor-pointer" onchange="updateStatutCandidature(${c.id}, this.value)">
            <option value="nouvelle" ${c.statut === 'nouvelle' ? 'selected' : ''}>Nouvelle</option>
            <option value="en_revue" ${c.statut === 'en_revue' ? 'selected' : ''}>En revue</option>
            <option value="entretien" ${c.statut === 'entretien' ? 'selected' : ''}>Entretien</option>
            <option value="acceptee" ${c.statut === 'acceptee' ? 'selected' : ''}>Acceptée</option>
            <option value="refusee" ${c.statut === 'refusee' ? 'selected' : ''}>Refusée</option>
          </select>
          ${c.cv_filename ? `<button onclick="event.stopPropagation(); downloadCV('${c.cv_filename}')" class="inline-flex items-center gap-1 px-2.5 py-1 border border-gray-200 rounded-md text-xs text-indigo-600 font-medium hover:bg-indigo-50 transition-all cursor-pointer"><i class="fas fa-download"></i> CV</button>` : ''}
        </div>
      </div>
    `).join('');
  } catch (err) {
    console.error('Erreur:', err);
  }
}

// ============================================
// CANDIDATURES (ALL - RH only)
// ============================================
async function loadCandidatures() {
  try {
    const res = await fetch(`${API}/api/candidatures`);
    if (!res.ok) return;
    let candidatures = await res.json();

    const statutFilter = document.getElementById('filterStatutCandidature').value;
    if (statutFilter) candidatures = candidatures.filter(c => c.statut === statutFilter);

    const tbody = document.getElementById('candidaturesTableBody');
    if (candidatures.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-gray-400 py-12">Aucune candidature trouvée</td></tr>';
      return;
    }

    tbody.innerHTML = candidatures.map(c => `
      <tr class="hover:bg-gray-50 transition-colors">
        <td class="px-5 py-4">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0" style="background:${getScoreColor(c.score_matching)}">${c.prenom[0]}${c.nom[0]}</div>
            <div><p class="font-semibold text-sm text-gray-800">${c.prenom} ${c.nom}</p><p class="text-xs text-gray-500">${c.email}</p></div>
          </div>
        </td>
        <td class="px-5 py-4 text-sm">${c.offre_titre}</td>
        <td class="px-5 py-4"><span class="px-2.5 py-1 rounded-full text-white text-xs font-bold" style="background:${getScoreColor(c.score_matching)}">${c.score_matching}%</span></td>
        <td class="px-5 py-4 text-sm text-gray-600">${c.experience_annees} ans · ${c.niveau_etude}</td>
        <td class="px-5 py-4">
          <select class="px-2 py-1 border border-gray-200 rounded-md text-xs text-gray-600 bg-white cursor-pointer" onchange="updateStatutCandidature(${c.id}, this.value)">
            <option value="nouvelle" ${c.statut === 'nouvelle' ? 'selected' : ''}>Nouvelle</option>
            <option value="en_revue" ${c.statut === 'en_revue' ? 'selected' : ''}>En revue</option>
            <option value="entretien" ${c.statut === 'entretien' ? 'selected' : ''}>Entretien</option>
            <option value="acceptee" ${c.statut === 'acceptee' ? 'selected' : ''}>Acceptée</option>
            <option value="refusee" ${c.statut === 'refusee' ? 'selected' : ''}>Refusée</option>
          </select>
        </td>
        <td class="px-5 py-4 text-sm text-gray-500">${formatDate(c.date_candidature)}</td>
        <td class="px-5 py-4">${c.cv_filename ? `<button onclick="downloadCV('${c.cv_filename}')" class="inline-flex items-center gap-1 px-2.5 py-1 border border-gray-200 rounded-md text-xs text-indigo-600 hover:bg-indigo-50 transition-all cursor-pointer"><i class="fas fa-download"></i> Télécharger</button>` : '<span class="text-gray-300">-</span>'}</td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Erreur candidatures:', err);
    showToast('Erreur de chargement', 'error');
  }
}

document.getElementById('filterStatutCandidature').addEventListener('change', () => loadCandidatures());

// ============================================
// MES CANDIDATURES (Candidat)
// ============================================
async function loadMesCandidatures() {
  try {
    const res = await fetch(`${API}/api/mes-candidatures`);
    if (!res.ok) return;
    const candidatures = await res.json();

    const container = document.getElementById('mesCandidaturesList');
    if (candidatures.length === 0) {
      container.innerHTML = `
        <div class="text-center py-12 text-gray-400">
          <i class="fas fa-inbox text-5xl block mb-3"></i>
          <h3 class="text-lg font-semibold text-gray-600 mb-2">Aucune candidature</h3>
          <p class="text-sm mb-5">Vous n'avez pas encore postulé à une offre.</p>
          <button onclick="navigateTo('offres')" class="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 transition-all"><i class="fas fa-search"></i> Voir les offres</button>
        </div>`;
      return;
    }

    const statutColors = {
      'nouvelle': 'bg-blue-100 text-blue-700',
      'en_revue': 'bg-amber-100 text-amber-800',
      'entretien': 'bg-violet-100 text-violet-700',
      'acceptee': 'bg-emerald-100 text-emerald-700',
      'refusee': 'bg-red-100 text-red-700'
    };
    const statutLabels = {
      'nouvelle': 'Nouvelle',
      'en_revue': 'En revue',
      'entretien': 'Entretien',
      'acceptee': 'Acceptée',
      'refusee': 'Refusée'
    };

    container.innerHTML = candidatures.map(c => `
      <div class="flex items-center gap-4 p-4 rounded-lg border border-gray-100 hover:bg-gray-50 transition-all">
        <div class="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0" style="background:${getScoreColor(c.score_matching)}">${c.score_matching}%</div>
        <div class="flex-1 min-w-0">
          <h4 class="font-semibold text-sm text-gray-800">${c.offre_titre}</h4>
          <p class="text-xs text-gray-500 mt-0.5"><i class="fas fa-calendar mr-1"></i>${formatDate(c.date_candidature)}</p>
          ${c.competences ? `<div class="flex flex-wrap gap-1 mt-2">${c.competences.split(',').slice(0, 4).map(t => `<span class="px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded-full text-[0.65rem] font-medium">${t.trim()}</span>`).join('')}</div>` : ''}
        </div>
        <span class="px-3 py-1.5 rounded-full text-xs font-bold shrink-0 ${statutColors[c.statut] || 'bg-gray-100 text-gray-600'}">${statutLabels[c.statut] || c.statut}</span>
      </div>
    `).join('');
  } catch (err) {
    console.error('Erreur mes candidatures:', err);
    showToast('Erreur de chargement', 'error');
  }
}

// ============================================
// FORM SUBMISSIONS
// ============================================

// Login
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));

  try {
    const res = await fetch(`${API}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await res.json();
    if (!res.ok) { showToast(result.error || 'Erreur de connexion', 'error'); return; }

    currentUser = result.user;
    updateUI();
    showToast(`Bienvenue ${currentUser.prenom} !`, 'success');
    navigateTo(currentUser.role === 'rh' ? 'dashboard' : 'offres');
    e.target.reset();
  } catch (err) {
    showToast('Erreur de connexion au serveur', 'error');
  }
});

// Register
document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));

  if (data.password !== data.confirmPassword) {
    showToast('Les mots de passe ne correspondent pas', 'error');
    return;
  }

  try {
    const res = await fetch(`${API}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nom: data.nom, prenom: data.prenom, email: data.email, password: data.password })
    });
    const result = await res.json();
    if (!res.ok) { showToast(result.error || 'Erreur d\'inscription', 'error'); return; }

    currentUser = result.user;
    updateUI();
    showToast('Compte créé avec succès ! Bienvenue !', 'success');
    navigateTo('offres');
    e.target.reset();
  } catch (err) {
    showToast('Erreur de connexion au serveur', 'error');
  }
});

// Candidature
document.getElementById('candidatureForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentUser) {
    showToast('Vous devez être connecté pour postuler', 'error');
    return;
  }

  const formData = new FormData(e.target);

  try {
    const res = await fetch(`${API}/api/candidatures`, { method: 'POST', body: formData });
    let data;
    try { data = await res.json(); } catch { showToast('Erreur serveur inattendue', 'error'); return; }
    if (!res.ok) { showToast(data.error || 'Erreur', 'error'); return; }

    showScoreModal(data.score_matching);
    e.target.reset();
    // Re-fill user info
    if (currentUser) {
      document.getElementById('candPrenom').value = currentUser.prenom;
      document.getElementById('candNom').value = currentUser.nom;
      document.getElementById('candEmail').value = currentUser.email;
    }
    if (currentUser && currentUser.role === 'rh') loadOffreCandidatures(currentOffreId);
  } catch (err) {
    console.error(err);
    showToast('Erreur de connexion', 'error');
  }
});

// Nouvelle offre
document.getElementById('offreForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));

  try {
    const res = await fetch(`${API}/api/offres`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await res.json();
    if (!res.ok) { showToast(result.error || 'Erreur', 'error'); return; }

    showToast('Offre publiée avec succès !', 'success');
    e.target.reset();
    navigateTo('offres');
  } catch (err) {
    console.error(err);
    showToast('Erreur de connexion', 'error');
  }
});

// ============================================
// ACTIONS
// ============================================
async function updateStatutCandidature(id, statut) {
  try {
    await fetch(`${API}/api/candidatures/${id}/statut`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ statut })
    });
    showToast('Statut mis à jour', 'success');
  } catch (err) { showToast('Erreur', 'error'); }
}

async function downloadCV(filename) {
  try {
    const res = await fetch(`${API}/api/download/${filename}`);
    if (!res.ok) { showToast('Erreur de t\u00e9l\u00e9chargement', 'error'); return; }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  } catch (err) {
    console.error(err);
    showToast('Erreur de t\u00e9l\u00e9chargement', 'error');
  }
}

async function deleteOffre(id) {
  if (!confirm('Supprimer cette offre et toutes ses candidatures ?')) return;
  try {
    await fetch(`${API}/api/offres/${id}`, { method: 'DELETE' });
    showToast('Offre supprimée', 'success');
    navigateTo('offres');
  } catch (err) { showToast('Erreur', 'error'); }
}

// ============================================
// SCORE MODAL
// ============================================
function showScoreModal(score) {
  const modal = document.getElementById('scoreModal');
  const body = document.getElementById('scoreModalBody');

  let message, icon, strokeColor;
  if (score >= 70) {
    message = 'Excellent ! Votre profil correspond très bien à cette offre.';
    icon = 'fa-trophy'; strokeColor = '#10b981';
  } else if (score >= 40) {
    message = 'Votre profil correspond partiellement à cette offre.';
    icon = 'fa-thumbs-up'; strokeColor = '#f59e0b';
  } else {
    message = 'Votre profil ne correspond pas beaucoup, mais votre candidature est enregistrée.';
    icon = 'fa-info-circle'; strokeColor = '#ef4444';
  }

  body.innerHTML = `
    <div class="text-center">
      <div class="relative w-36 h-36 mx-auto mb-5">
        <svg viewBox="0 0 100 100" class="-rotate-90 w-full h-full">
          <circle cx="50" cy="50" r="45" fill="none" stroke="#f3f4f6" stroke-width="8"/>
          <circle cx="50" cy="50" r="45" fill="none" stroke="${strokeColor}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${score * 2.83} 283" class="transition-all duration-1000"/>
        </svg>
        <span class="absolute inset-0 flex items-center justify-center text-3xl font-extrabold text-gray-900">${score}%</span>
      </div>
      <i class="fas ${icon} text-2xl mb-3" style="color:${strokeColor}"></i>
      <h3 class="text-lg font-bold text-gray-800 mb-2">Score de compatibilité</h3>
      <p class="text-sm text-gray-500 leading-relaxed">${message}</p>
    </div>
  `;

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeModal() {
  const modal = document.getElementById('scoreModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

// ============================================
// UTILITIES
// ============================================
function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatSalaire(val) {
  return new Intl.NumberFormat('fr-FR').format(val);
}

function truncate(str, len) {
  return (!str) ? '' : str.length > len ? str.substring(0, len) + '...' : str;
}

function getScoreColor(score) {
  if (score >= 70) return '#10b981';
  if (score >= 40) return '#f59e0b';
  return '#ef4444';
}

function animateNumber(id, target) {
  const el = document.getElementById(id);
  let current = 0;
  const step = Math.max(1, Math.ceil(target / 30));
  const timer = setInterval(() => {
    current += step;
    if (current >= target) { current = target; clearInterval(timer); }
    el.textContent = current;
  }, 30);
}

function debounce(fn, delay) {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); };
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  const colors = { success: 'bg-emerald-500', error: 'bg-red-500', info: 'bg-indigo-500' };
  const icons = { success: 'fa-check-circle', error: 'fa-exclamation-circle', info: 'fa-info-circle' };

  toast.className = `toast-slide flex items-center gap-2.5 px-5 py-3.5 rounded-lg text-white text-sm font-medium shadow-xl max-w-sm ${colors[type] || colors.info}`;
  toast.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i><span>${message}</span>`;

  container.appendChild(toast);
  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// File upload UX
const fileInput = document.getElementById('candCV');
if (fileInput) {
  fileInput.addEventListener('change', function () {
    const label = this.closest('.file-upload').querySelector('.file-upload-label span');
    if (this.files.length > 0) {
      label.textContent = this.files[0].name;
      label.classList.add('text-emerald-600', 'font-semibold');
      this.closest('.file-upload').classList.add('border-emerald-400', 'bg-emerald-50/50');
      this.closest('.file-upload').classList.remove('border-gray-300');
    }
  });
}

// ============================================
// INIT
// ============================================
document.addEventListener('DOMContentLoaded', async () => {
  await checkAuth();
  // Default page based on role
  if (currentUser && currentUser.role === 'rh') {
    navigateTo('dashboard');
  } else {
    navigateTo('offres');
  }
});
