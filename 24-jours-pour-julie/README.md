# 24 jours pour Julie

Calendrier de l'Avent privé, romantique et mobile-first (Next.js 15, TypeScript, Tailwind CSS 4, Motion, PostgreSQL/Neon, Vercel Blob privé).

> « 24 jours de toi, de nous et de demain. »

## Ce que fait l'application

**Julie** (`/`) : code PIN à 4 chiffres, session mémorisée, lettre d'introduction (affichée automatiquement à la première visite), 24 cases réparties en 4 chapitres, ouverture animée d'une enveloppe (message → surprise → médias → pièce du puzzle → progression), compte à rebours, puzzle 4 × 6 (`/puzzle`) avec révélation finale et confettis, bons cadeaux (`/cadeaux`), musique facultative, installation sur l'écran d'accueil de l'iPhone (PWA).

**Administrateur** (`/admin`) : tableau de bord (statut des 24 jours, contenus manquants, médias, progression de Julie, prochaines surprises), éditeur de chaque jour (texte, type, lien, date, brouillon/publié, pièce du puzzle, photos/vidéos/sons), aperçu sans effet sur la progression, réglages (textes, lettre, chapitres, dates, neige/animations/musique, message final, code de Julie, mot de passe admin, remise à zéro), gestion de l'image du puzzle.

Tout est modifiable à distance et visible immédiatement, sans redéploiement.

## Déploiement sur Vercel

Le code est dans le dossier `24-jours-pour-julie/` du dépôt.

1. **Projet Vercel** `24-jours-pour-julie` → *Settings → General → Root Directory* : `24-jours-pour-julie` (framework : Next.js).
2. **Base de données** : *Storage → Create → Neon (Postgres)*, reliée au projet. Cela crée `DATABASE_URL` (ou `POSTGRES_URL`, également reconnue). Les tables et les 24 contenus initiaux sont créés automatiquement au premier appel.
3. **Stockage des médias** (au choix) :
   - **Vercel Blob privé** : *Storage → Create → Blob* en choisissant l'accès **Private**, relié au projet (crée `BLOB_READ_WRITE_TOKEN`).
     L'erreur 403 rencontrée sur le prototype vient généralement d'un store créé en accès *public* utilisé avec `access: "private"` (ou l'inverse) : créez un store privé dédié.
   - **PostgreSQL** : si Blob reste bloqué, définissez `MEDIA_STORAGE=db`. Les médias sont alors stockés dans Neon (attention au quota de l'offre gratuite : ~0,5 Go).
4. **Variables d'environnement** (*Settings → Environment Variables*) :

   | Variable | Rôle |
   |---|---|
   | `DATABASE_URL` | URL Neon (pooled) — créée par l'intégration |
   | `JULIE_PIN` | Code de Julie (4 chiffres), utilisé **une seule fois** pour initialiser le compte |
   | `ADMIN_PASSWORD` | Mot de passe administrateur (8 caractères min., 12+ recommandés), utilisé une seule fois |
   | `BLOB_READ_WRITE_TOKEN` | Créée par l'intégration Blob |
   | `MEDIA_STORAGE` | Facultatif : `blob` ou `db` |

   Les secrets sont hachés (scrypt) en base au premier démarrage ; on les change ensuite depuis *Réglages → Sécurité*.
5. Déployer, puis ouvrir `/admin` pour compléter les contenus, ajouter les photos/vidéos et l'image du puzzle.
6. **Avant le 1er décembre** : *Réglages → Réinitialiser la progression de Julie* si vous avez testé avec son code.

### Tester une date (hors production)

Sur un déploiement *Preview* ou en local, `APP_NOW_OVERRIDE=2026-12-10T09:00:00+01:00` simule l'heure du serveur. Cette variable est **ignorée en production** (`VERCEL_ENV=production`).

## Développement local

```bash
cd 24-jours-pour-julie
npm install
cp .env.example .env.local   # puis renseigner DATABASE_URL, JULIE_PIN, ADMIN_PASSWORD, MEDIA_STORAGE=db
npm run dev
```

## Sécurité et confidentialité

- **Déverrouillage côté serveur uniquement** (heure du serveur, fuseau Europe/Paris, minuit). L'heure du téléphone n'est jamais utilisée : le compte à rebours se cale sur l'heure du serveur, et chaque API revérifie la date.
- **Aucun contenu futur n'est envoyé au navigateur** : la liste des cases ne contient que numéro, chapitre, état et date. `GET /api/calendar/:day`, `POST …/open` et les médias renvoient 403/404 avant la date.
- **Médias privés** : servis uniquement par `GET /api/media/:id` après contrôle de la session *et* de la règle d'accès (jour disponible, pièce de puzzle débloquée par Julie, image finale seulement après les 24 ouvertures). Les URL de stockage ne sont jamais exposées.
- Sessions aléatoires stockées hachées en base, cookies `HttpOnly`, `Secure`, `SameSite` (Lax pour Julie, Strict pour l'admin), sessions séparées Julie/admin.
- Limitation persistante des tentatives : 5 échecs / 15 min par IP, 25 / heure et 60 / jour au total pour Julie (15 / 30 pour l'admin).
- Protection CSRF : vérification de l'origine sur toutes les requêtes qui modifient des données.
- Contrôle du type réel des fichiers (signature binaire), des formats et des tailles.
- `noindex` partout (meta, en-tête `X-Robots-Tag`, `robots.txt`), en-têtes de sécurité (HSTS, `nosniff`, `X-Frame-Options`…), aucun tracking.

## Détails techniques

- **Médias** découpés en morceaux de 3 Mo : l'envoi d'une vidéo iPhone volumineuse contourne la limite de 4,5 Mo des fonctions Vercel, et la lecture par plages (`Range`, réponses 206 avec `Content-Length`) permet la lecture des vidéos sur Safari iOS. Les photos sont compressées dans le navigateur (2400 px max, JPEG ; les HEIC sont convertis quand le navigateur sait les lire).
- **Puzzle** : l'image est recadrée en 2:3 et découpée en 24 pièces dans le navigateur de l'administrateur ; chaque pièce est un média distinct, ce qui empêche de récupérer l'image complète avant la fin.
- `prefers-reduced-motion` est respecté ; neige et animations peuvent être désactivées depuis l'admin.

## API

| Méthode | Endpoint | Objet |
|---|---|---|
| POST | `/api/auth/login` | Connexion Julie (PIN) |
| POST | `/api/auth/admin` | Connexion administrateur |
| POST | `/api/auth/logout` (`?role=admin`) | Déconnexion |
| GET | `/api/calendar` | Liste et statut des cases (sans contenu futur) |
| GET | `/api/calendar/:day` | Contenu d'une case disponible |
| POST | `/api/calendar/:day/open` | Enregistre l'ouverture (une seule fois) |
| GET | `/api/progress` | Progression |
| GET | `/api/puzzle` | Pièces débloquées |
| GET / POST | `/api/vouchers`, `/api/vouchers/:day` | Bons cadeaux / marquer comme utilisé |
| GET | `/api/media/:id` | Lecture sécurisée d'un média (Range) |
| GET | `/api/admin/calendar` | Tous les contenus |
| GET / PUT | `/api/admin/calendar/:day` | Aperçu / modification d'une journée |
| POST | `/api/admin/media` | Début d'ajout d'un média |
| PUT | `/api/admin/media/:id/chunks/:idx` | Envoi d'un morceau |
| POST | `/api/admin/media/:id/complete` | Finalisation |
| DELETE | `/api/admin/media/:id` | Suppression |
| GET / POST / DELETE | `/api/admin/puzzle` | Image du puzzle |
| GET / PUT | `/api/admin/settings` | Paramètres (option `regenerateDates`) |
| PUT | `/api/admin/credentials` | Code de Julie / mot de passe admin |
| DELETE | `/api/admin/progress` | Remise à zéro de la progression |

## Non inclus (P2)

- Notifications quotidiennes (F20) : nécessiteraient un service push et l'installation de l'app ; non implémentées.
