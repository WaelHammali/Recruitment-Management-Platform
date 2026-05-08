-- ============================================
-- TechCorp - Plateforme de Recrutement
-- Base de données MySQL (XAMPP)
-- ============================================

CREATE DATABASE IF NOT EXISTS techcorp_recrutement
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE techcorp_recrutement;

-- ============================================
-- Table des offres d'emploi
-- ============================================
CREATE TABLE IF NOT EXISTS offres (
  id INT AUTO_INCREMENT PRIMARY KEY,
  titre VARCHAR(255) NOT NULL,
  departement VARCHAR(100) NOT NULL,
  localisation VARCHAR(150) NOT NULL,
  type_contrat ENUM('CDI', 'CDD', 'Stage', 'Alternance', 'Freelance') NOT NULL DEFAULT 'CDI',
  salaire_min DECIMAL(10,2) DEFAULT NULL,
  salaire_max DECIMAL(10,2) DEFAULT NULL,
  description TEXT NOT NULL,
  competences_requises TEXT NOT NULL COMMENT 'Compétences séparées par des virgules',
  experience_min INT NOT NULL DEFAULT 0 COMMENT 'Années d expérience minimum',
  date_publication DATETIME DEFAULT CURRENT_TIMESTAMP,
  date_expiration DATE DEFAULT NULL,
  statut ENUM('active', 'fermee', 'brouillon') NOT NULL DEFAULT 'active',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================
-- Table des candidatures
-- ============================================
CREATE TABLE IF NOT EXISTS candidatures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  offre_id INT NOT NULL,
  nom VARCHAR(100) NOT NULL,
  prenom VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL,
  telephone VARCHAR(20) DEFAULT NULL,
  ville VARCHAR(100) DEFAULT NULL,
  experience_annees INT NOT NULL DEFAULT 0,
  niveau_etude ENUM('Bac', 'Bac+2', 'Bac+3', 'Bac+4', 'Bac+5', 'Doctorat') DEFAULT 'Bac',
  competences TEXT COMMENT 'Compétences du candidat séparées par des virgules',
  lettre_motivation TEXT,
  cv_filename VARCHAR(255) DEFAULT NULL,
  score_matching DECIMAL(5,2) DEFAULT 0.00 COMMENT 'Score de correspondance automatique 0-100',
  statut ENUM('nouvelle', 'en_revue', 'entretien', 'acceptee', 'refusee') NOT NULL DEFAULT 'nouvelle',
  date_candidature DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (offre_id) REFERENCES offres(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================
-- Données de démonstration - Offres d'emploi
-- ============================================
INSERT INTO offres (titre, departement, localisation, type_contrat, salaire_min, salaire_max, description, competences_requises, experience_min, statut) VALUES
('Développeur Full-Stack JavaScript', 'Technologie', 'Paris', 'CDI', 42000, 55000,
 'Nous recherchons un développeur Full-Stack passionné pour rejoindre notre équipe technique. Vous serez en charge du développement de nos applications web internes et externes.',
 'JavaScript,Node.js,React,SQL,Git,API REST', 3, 'active'),

('Data Analyst Senior', 'Data', 'Lyon', 'CDI', 45000, 60000,
 'En tant que Data Analyst Senior, vous serez responsable de l analyse des données de recrutement et de la création de tableaux de bord pour optimiser nos processus.',
 'Python,SQL,Power BI,Tableau,Excel,Statistiques', 4, 'active'),

('Chef de Projet Digital', 'Marketing', 'Paris', 'CDI', 48000, 62000,
 'Vous piloterez les projets digitaux de l entreprise, de la conception à la mise en production, en coordonnant les équipes techniques et créatives.',
 'Gestion de projet,Agile,Scrum,Communication,Leadership,Jira', 5, 'active'),

('Designer UX/UI', 'Design', 'Bordeaux', 'CDD', 35000, 45000,
 'Nous cherchons un designer UX/UI créatif pour concevoir des interfaces utilisateur intuitives et esthétiques pour nos produits web et mobiles.',
 'Figma,Adobe XD,Sketch,HTML,CSS,Prototypage,Wireframing', 2, 'active'),

('Ingénieur DevOps', 'Infrastructure', 'Nantes', 'CDI', 50000, 65000,
 'Vous mettrez en place et maintiendrez notre infrastructure cloud, automatiserez les déploiements et garantirez la disponibilité de nos services.',
 'Docker,Kubernetes,AWS,CI/CD,Linux,Terraform,Ansible', 3, 'active'),

('Stagiaire Marketing Digital', 'Marketing', 'Paris', 'Stage', 800, 1200,
 'Rejoignez notre équipe marketing pour un stage de 6 mois. Vous participerez à la stratégie de contenu et aux campagnes d acquisition.',
 'Marketing digital,Réseaux sociaux,SEO,Rédaction,Google Analytics', 0, 'active');
