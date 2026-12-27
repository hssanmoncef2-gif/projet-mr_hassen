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

## Transfert de la démonstration

Le fichier `render.yaml` configure l’API et PostgreSQL. Pour une restauration, créer la base en premier et attendre la fin de la restauration avant de démarrer le service. Choisir le plan avant de créer les ressources. Pour Vercel, définir `frontend` comme répertoire racine et fournir `API_ORIGIN` avant la compilation. Utiliser l’origine publique de Vercel pour `APP_URL` et `CORS_ORIGINS` sur Render.

Pour transférer les réservations existantes, restaurer l’archive privée `.tmp/carevia-clinic.dump` dans une base PostgreSQL vide **avant le premier démarrage de l’API**. L’archive contient les comptes, les mots de passe hachés et l’historique Prisma, sans les sessions ni les jetons de réinitialisation. Conserver cette archive hors Git. La configuration bloque les connexions externes par défaut. Pour la restauration, autoriser temporairement uniquement l’adresse IP du poste, utiliser une connexion externe Render avec SSL et un fichier de mots de passe PostgreSQL local, puis retirer cette autorisation.

```bash
pg_restore --exit-on-error --single-transaction --no-owner --no-acl --dbname="$RENDER_DATABASE_URL" .tmp/carevia-clinic.dump
```

La restauration locale a confirmé 7 comptes, 26 rendez-vous, 2 arrivées et 4 migrations. Vérifier les migrations au démarrage et tester la connexion avec un compte de démonstration. Pour une semaine actualisée, utiliser la procédure de création ci-dessous sur une nouvelle base.

## Seed

Le seed de données synthétiques de démonstration est **explicitement** déclenché manuellement si nécessaire. Aucune exécution automatique en production.

Pour une nouvelle démonstration, définir les sept variables de mot de passe de `backend/.env.example` dans un environnement privé. Exécuter `pnpm prisma:deploy` puis `pnpm seed` depuis `backend`. Le script refuse de remplacer les comptes existants.
