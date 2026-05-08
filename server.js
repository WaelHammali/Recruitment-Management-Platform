// ============================================
// TechCorp - Plateforme de Recrutement
// Serveur Express + MySQL (XAMPP)
// ============================================

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const session = require('express-session');

const app = express();
const PORT = 3000;

// ============================================
// Middleware
// ============================================
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: 'techcorp-secret-key-2026',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 } // 24h
}));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ============================================
// AUTH MIDDLEWARE
// ============================================
function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Connexion requise' });
  next();
}

function requireRH(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Connexion requise' });
  if (req.session.user.role !== 'rh') return res.status(403).json({ error: 'Accès réservé aux RH' });
  next();
}

// ============================================
// Multer - Upload CV
// ============================================
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, 'uploads')),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.doc', '.docx'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error('Seuls les fichiers PDF, DOC et DOCX sont acceptés.'));
  }
});

// ============================================
// Connexion MySQL (XAMPP par défaut)
// ============================================
let db;

async function initDB() {
  db = await mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '',       // XAMPP par défaut = pas de mot de passe
    database: 'techcorp_recrutement',
    waitForConnections: true,
    connectionLimit: 10,
    charset: 'utf8mb4'
  });
  console.log('✅ Connecté à MySQL (techcorp_recrutement)');
}

// ============================================
// ALGORITHME DE MATCHING AUTOMATIQUE
// Calcule un score de correspondance candidat/offre
// ============================================
function calculerScoreMatching(candidat, offre) {
  let score = 0;
  let totalPoids = 0;

  // 1) Correspondance des compétences (poids: 60%)
  const poidsCompetences = 60;
  totalPoids += poidsCompetences;

  const compOffre = offre.competences_requises
    .split(',')
    .map(c => c.trim().toLowerCase())
    .filter(c => c.length > 0);

  const compCandidat = (candidat.competences || '')
    .split(',')
    .map(c => c.trim().toLowerCase())
    .filter(c => c.length > 0);

  if (compOffre.length > 0 && compCandidat.length > 0) {
    let matchCount = 0;
    for (const co of compOffre) {
      for (const cc of compCandidat) {
        // Correspondance exacte ou partielle
        if (cc.includes(co) || co.includes(cc)) {
          matchCount++;
          break;
        }
      }
    }
    score += (matchCount / compOffre.length) * poidsCompetences;
  }

  // 2) Expérience (poids: 25%)
  const poidsExperience = 25;
  totalPoids += poidsExperience;

  const expCandidat = parseInt(candidat.experience_annees) || 0;
  const expRequise = parseInt(offre.experience_min) || 0;

  if (expRequise === 0) {
    score += poidsExperience; // Pas d'exigence = score plein
  } else if (expCandidat >= expRequise) {
    score += poidsExperience;
  } else if (expCandidat > 0) {
    score += (expCandidat / expRequise) * poidsExperience;
  }

  // 3) Niveau d'étude (poids: 15%)
  const poidsEtude = 15;
  totalPoids += poidsEtude;

  const niveaux = { 'Bac': 1, 'Bac+2': 2, 'Bac+3': 3, 'Bac+4': 4, 'Bac+5': 5, 'Doctorat': 6 };
  const niveauCandidat = niveaux[candidat.niveau_etude] || 1;

  // Score proportionnel au niveau d'étude
  score += (niveauCandidat / 6) * poidsEtude;

  return Math.min(Math.round((score / totalPoids) * 100 * 100) / 100, 100);
}

// ============================================
// API ROUTES - AUTHENTIFICATION
// ============================================

// POST /api/auth/register - Inscription candidat
app.post('/api/auth/register', async (req, res) => {
  try {
    const { nom, prenom, email, password } = req.body;
    if (!nom || !prenom || !email || !password) {
      return res.status(400).json({ error: 'Tous les champs sont obligatoires' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 6 caractères' });
    }

    // Vérifier si l'email existe déjà
    const [existing] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Cet email est déjà utilisé' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await db.execute(
      'INSERT INTO users (nom, prenom, email, password, role) VALUES (?, ?, ?, ?, "candidat")',
      [nom, prenom, email, hashedPassword]
    );

    // Auto-login après inscription
    req.session.user = { id: result.insertId, nom, prenom, email, role: 'candidat' };
    res.status(201).json({ message: 'Compte créé avec succès', user: req.session.user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /api/auth/login - Connexion
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email et mot de passe requis' });
    }

    const [users] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    }

    const user = users[0];
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    }

    req.session.user = { id: user.id, nom: user.nom, prenom: user.prenom, email: user.email, role: user.role };
    res.json({ message: 'Connexion réussie', user: req.session.user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /api/auth/logout - Déconnexion
app.post('/api/auth/logout', (req, res) => {
  req.session.destroy();
  res.json({ message: 'Déconnexion réussie' });
});

// GET /api/auth/me - Utilisateur connecté
app.get('/api/auth/me', (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: 'Non connecté' });
  res.json({ user: req.session.user });
});

// ============================================
// API ROUTES - OFFRES D'EMPLOI
// ============================================

// GET /api/offres - Liste des offres actives
app.get('/api/offres', async (req, res) => {
  try {
    const { search, departement, type_contrat } = req.query;
    let query = 'SELECT * FROM offres WHERE statut = "active"';
    const params = [];

    if (search) {
      query += ' AND (titre LIKE ? OR description LIKE ? OR competences_requises LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s);
    }
    if (departement) {
      query += ' AND departement = ?';
      params.push(departement);
    }
    if (type_contrat) {
      query += ' AND type_contrat = ?';
      params.push(type_contrat);
    }

    query += ' ORDER BY date_publication DESC';
    const [rows] = await db.execute(query, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/offres/:id - Détail d'une offre
app.get('/api/offres/:id', async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM offres WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Offre non trouvée' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /api/offres - Créer une offre (RH only)
app.post('/api/offres', requireRH, async (req, res) => {
  try {
    const { titre, departement, localisation, type_contrat, salaire_min, salaire_max, description, competences_requises, experience_min, date_expiration } = req.body;

    if (!titre || !departement || !localisation || !description || !competences_requises) {
      return res.status(400).json({ error: 'Champs obligatoires manquants' });
    }

    const [result] = await db.execute(
      `INSERT INTO offres (titre, departement, localisation, type_contrat, salaire_min, salaire_max, description, competences_requises, experience_min, date_expiration)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [titre, departement, localisation, type_contrat || 'CDI', salaire_min || null, salaire_max || null, description, competences_requises, experience_min || 0, date_expiration || null]
    );

    res.status(201).json({ id: result.insertId, message: 'Offre créée avec succès' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /api/offres/:id - Modifier une offre (RH only)
app.put('/api/offres/:id', requireRH, async (req, res) => {
  try {
    const { titre, departement, localisation, type_contrat, salaire_min, salaire_max, description, competences_requises, experience_min, date_expiration, statut } = req.body;

    await db.execute(
      `UPDATE offres SET titre=?, departement=?, localisation=?, type_contrat=?, salaire_min=?, salaire_max=?, description=?, competences_requises=?, experience_min=?, date_expiration=?, statut=? WHERE id=?`,
      [titre, departement, localisation, type_contrat, salaire_min || null, salaire_max || null, description, competences_requises, experience_min || 0, date_expiration || null, statut || 'active', req.params.id]
    );

    res.json({ message: 'Offre mise à jour' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// DELETE /api/offres/:id - Supprimer une offre (RH only)
app.delete('/api/offres/:id', requireRH, async (req, res) => {
  try {
    await db.execute('DELETE FROM offres WHERE id = ?', [req.params.id]);
    res.json({ message: 'Offre supprimée' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/offres/:id/candidatures - Candidatures pour une offre (RH only)
app.get('/api/offres/:id/candidatures', requireRH, async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM candidatures WHERE offre_id = ? ORDER BY score_matching DESC',
      [req.params.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ============================================
// API ROUTES - CANDIDATURES
// ============================================

// POST /api/candidatures - Soumettre une candidature (auth required)
app.post('/api/candidatures', requireAuth, (req, res, next) => {
  upload.single('cv')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Le fichier est trop volumineux (max 5 Mo)' });
      return res.status(400).json({ error: err.message || 'Erreur lors de l\'upload du fichier' });
    }
    next();
  });
}, async (req, res) => {
  try {
    const { offre_id, nom, prenom, email, telephone, ville, experience_annees, niveau_etude, competences, lettre_motivation } = req.body;

    if (!offre_id || !nom || !prenom || !email) {
      return res.status(400).json({ error: 'Champs obligatoires manquants' });
    }

    // Récupérer l'offre pour le calcul du score
    const [offres] = await db.execute('SELECT * FROM offres WHERE id = ?', [offre_id]);
    if (offres.length === 0) return res.status(404).json({ error: 'Offre non trouvée' });

    // Calculer le score de matching
    const scoreMatching = calculerScoreMatching(
      { competences, experience_annees, niveau_etude },
      offres[0]
    );

    const cvFilename = req.file ? req.file.filename : null;

    const [result] = await db.execute(
      `INSERT INTO candidatures (offre_id, nom, prenom, email, telephone, ville, experience_annees, niveau_etude, competences, lettre_motivation, cv_filename, score_matching)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [offre_id, nom, prenom, email, telephone || null, ville || null, experience_annees || 0, niveau_etude || 'Bac', competences || '', lettre_motivation || '', cvFilename, scoreMatching]
    );

    res.status(201).json({
      id: result.insertId,
      score_matching: scoreMatching,
      message: 'Candidature soumise avec succès'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/mes-candidatures - Candidatures du candidat connecté
app.get('/api/mes-candidatures', requireAuth, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT c.*, o.titre AS offre_titre
       FROM candidatures c
       JOIN offres o ON c.offre_id = o.id
       WHERE c.email = ?
       ORDER BY c.date_candidature DESC`,
      [req.session.user.email]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/candidatures - Toutes les candidatures (RH only)
app.get('/api/candidatures', requireRH, async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT c.*, o.titre AS offre_titre
      FROM candidatures c
      JOIN offres o ON c.offre_id = o.id
      ORDER BY c.date_candidature DESC
    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /api/candidatures/:id/statut - Changer le statut (RH only)
app.put('/api/candidatures/:id/statut', requireRH, async (req, res) => {
  try {
    const { statut } = req.body;
    const validStatuts = ['nouvelle', 'en_revue', 'entretien', 'acceptee', 'refusee'];
    if (!validStatuts.includes(statut)) {
      return res.status(400).json({ error: 'Statut invalide' });
    }

    await db.execute('UPDATE candidatures SET statut = ? WHERE id = ?', [statut, req.params.id]);
    res.json({ message: 'Statut mis à jour' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/stats - Statistiques du dashboard (RH only)
app.get('/api/stats', requireRH, async (req, res) => {
  try {
    const [[offresCount]] = await db.execute('SELECT COUNT(*) as count FROM offres WHERE statut = "active"');
    const [[candidaturesCount]] = await db.execute('SELECT COUNT(*) as count FROM candidatures');
    const [[candidaturesNouvelles]] = await db.execute('SELECT COUNT(*) as count FROM candidatures WHERE statut = "nouvelle"');
    const [[scoresMoyens]] = await db.execute('SELECT ROUND(AVG(score_matching), 1) as avg_score FROM candidatures');

    // Top candidats (score >= 70)
    const [topCandidats] = await db.execute(`
      SELECT c.*, o.titre AS offre_titre
      FROM candidatures c
      JOIN offres o ON c.offre_id = o.id
      WHERE c.score_matching >= 70
      ORDER BY c.score_matching DESC
      LIMIT 10
    `);

    // Candidatures par offre
    const [parOffre] = await db.execute(`
      SELECT o.titre, COUNT(c.id) as nb_candidatures, ROUND(AVG(c.score_matching), 1) as score_moyen
      FROM offres o
      LEFT JOIN candidatures c ON o.id = c.offre_id
      WHERE o.statut = 'active'
      GROUP BY o.id, o.titre
      ORDER BY nb_candidatures DESC
    `);

    res.json({
      offres_actives: offresCount.count,
      total_candidatures: candidaturesCount.count,
      nouvelles_candidatures: candidaturesNouvelles.count,
      score_moyen: scoresMoyens.avg_score || 0,
      top_candidats: topCandidats,
      candidatures_par_offre: parOffre
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/download/:filename - Télécharger un CV (RH only)
app.get('/api/download/:filename', requireRH, (req, res) => {
  const filename = req.params.filename;
  const file = path.join(__dirname, 'uploads', filename);
  
  if (!fs.existsSync(file)) {
    return res.status(404).json({ error: 'Fichier non trouvé' });
  }
  
  const ext = path.extname(filename).toLowerCase();
  const mimeTypes = { '.pdf': 'application/pdf', '.doc': 'application/msword', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
  
  res.setHeader('Content-Disposition', 'attachment; filename="' + filename + '"');
  res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});

// ============================================
// Route par défaut → index.html
// ============================================
app.get('/{*splat}', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ============================================
// Global error handler
// ============================================
app.use((err, req, res, next) => {
  console.error('Express error:', err.message);
  res.status(500).json({ error: err.message || 'Erreur serveur' });
});

// ============================================
// Démarrage du serveur
// ============================================
initDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 TechCorp Recrutement → http://localhost:${PORT}`);
    });
  })
  .catch(err => {
    console.error('❌ Impossible de se connecter à MySQL:', err.message);
    console.error('   Assurez-vous que XAMPP (MySQL) est démarré et que la base "techcorp_recrutement" existe.');
    process.exit(1);
  });
