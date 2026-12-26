# Déploiement Carevia

## Architecture

- **Frontend** : Vercel (racine `frontend/`)
- **Backend** : Render (racine `backend/`)
- **Base de données** : Render PostgreSQL (extension `btree_gist` requise)

---

## Frontend — Vercel

### Configuration projet

- Racine du projet : `frontend/`
- Framework : Next.js (SSR)

### Variables d'environnement

| Variable | Valeur |
|---|---|
| `API_ORIGIN` | `https://<service-backend>.onrender.com` |

### Configuration Next.js

Le fichier `next.config.ts` active le proxy dès que `API_ORIGIN` est défini :

- `/api/:path*` → `${API_ORIGIN}/api/:path*`

Les appels SSR utilisent directement `API_ORIGIN`.

---

## Backend — Render

### Configuration service

- Racine du projet : `backend/`
- Runtime : Node 24
- Gestionnaire de paquets : pnpm 12.21.0

### Commandes

| Étape | Commande |
|---|---|
| Build | `pnpm install --frozen-lockfile --prod=false && pnpm prisma:generate && pnpm build` |
| Pre-deploy | `pnpm prisma:deploy` |
| Start | `pnpm start:prod` |

Si le plan Render ne propose pas de commande de pré-déploiement, utiliser `pnpm prisma:deploy && pnpm start:prod` comme commande de démarrage.

### Health check

- Endpoint : `/health`

### Variables d'environnement

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | Chaîne de connexion PostgreSQL Render |
| `APP_URL` | Origine publique du frontend (ex. `https://carevia.vercel.app`) |
| `CORS_ORIGINS` | Origine publique du frontend |
| `NODE_ENV` | `production` |
| `JWT_ACCESS_SECRET` | Secret distinct dédié à l'accès |
| `JWT_REFRESH_SECRET` | Secret distinct dédié au refresh |
| `JWT_ACCESS_TTL_SECONDS` | Durée de vie du token d'accès |
| `JWT_REFRESH_TTL_SECONDS` | Durée de vie du token de refresh |
| `SMTP_HOST` | Hôte SMTP |
| `SMTP_PORT` | Port SMTP |
| `SMTP_USER` | Utilisateur SMTP |
| `SMTP_PASS` | Mot de passe SMTP |
| `MAIL_FROM` | Adresse d’envoi |

---

## Base de données — Render PostgreSQL

- Créer une instance PostgreSQL sur Render.
- L'extension `btree_gist` est requise — elle doit être disponible sur l'instance.
- Renseigner la chaîne de connexion dans `DATABASE_URL` côté backend.

---

## Vérifications post-déploiement

1. Confirmer que `/health` répond `200` sur le backend.
2. Confirmer que le frontend charge et que les appels API aboutissent via le rewrite.
3. Confirmer que les migrations Prisma sont appliquées (`pnpm prisma:deploy` exécuté sans erreur).
4. Se connecter, recharger la page et vérifier la restauration de la session. Tester une réservation puis une annulation avec un compte de démonstration.

---

## Seed

Le seed de données synthétiques de démonstration est **explicitement** déclenché manuellement si nécessaire. Aucune exécution automatique en production.
