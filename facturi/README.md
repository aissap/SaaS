# Facturi

![Node](https://img.shields.io/badge/node-%3E%3D22.5-brightgreen)
![Native deps](https://img.shields.io/badge/native%20deps-0-success)
![Runs offline](https://img.shields.io/badge/dry--run%20default-on-informational)
![Marché](https://img.shields.io/badge/marché-Maroc%20🇲🇦-red)

**Facturation + relances de paiement pour artisans et auto-entrepreneurs au Maroc.**

Facturi transforme l’informel en facturation propre : **devis → facture en 1 clic**, numérotation
légale séquentielle, TVA multi-taux en **MAD**, encaissements (même partiels), **quittances**,
**avoirs**, et surtout des **relances de paiement automatiques sur WhatsApp** (en français ou en
darija) jusqu’au règlement.

**Proposition de valeur :** une seule facture recouvrée paie une année de Facturi.

## Ce que vous obtenez

- Devis (`DEV-2026-0001`) et factures (`FAC-2026-0001`) avec numérotation **séquentielle verrouillée** par type et par année.
- Calcul automatique **HT / TVA / TTC** en MAD, TVA 0 / 7 / 10 / 14 / 20 %, **montant en lettres**.
- Clients à la marocaine : **ICE, IF, RC, Patente**, adresse, téléphone (WhatsApp), e-mail (ICE/IF optionnels pour les auto-entrepreneurs).
- **Conversion devis → facture** sans ressaisie, et **avoir** contre une facture.
- **Paiements partiels** (espèces / chèque / virement / CMI) avec **reste à payer** et **quittance**.
- **Relances automatiques** escaladantes (J+3, J+7, J+14 par défaut) — **français + darija**.
- Bouton **« Partager sur WhatsApp »** : lien `wa.me` pré-rempli, **sans aucune API**.
- **Interface bilingue FR / AR** avec bascule de langue et **RTL** pour l’arabe.
- **Tableau de bord** : CA encaissé, en attente, devis en cours, relances envoyées, montant recouvré.
- Documents **imprimables** (`@media print`) avec en-tête ICE / IF / RC.

## Stack

- Node.js (>=22.5, pour le `node:sqlite` intégré) — **zéro dépendance native**
- Express + EJS (rendu serveur)
- SQLite (fichier `data/facturi.db`)
- Livraison enfichable : SMTP (e-mail), Twilio (SMS) + WhatsApp en lien `wa.me` — **dry-run** sans identifiants
- Abonnements Stripe (sinon **checkout simulé** intégré, testable hors-ligne)

## Démarrage rapide

```bash
cp .env.example .env
npm install
npm run seed      # crée demo@facturi.ma / demo1234 avec ~8 clients et ~12 documents
npm start         # http://localhost:3001
```

Connectez-vous avec `demo@facturi.ma` / `demo1234`, ou créez un compte (des données de démo sont
chargées automatiquement pour que le tableau de bord soit parlant tout de suite).

## Comment ça marche

- **Clients** — ajoutez un client avec ses identifiants fiscaux (ou juste un nom et un numéro WhatsApp).
- **Documents** — créez un devis ou une facture, ajoutez les lignes, choisissez le taux de TVA. Le
  numéro légal est attribué à la création.
- **Relances** — le planificateur tourne toutes les 60 s et envoie des relances aux factures
  **échues et non payées** aux décalages configurés (par défaut `3,7,14` jours après l’échéance).
  Chaque relance existe en **FR et en AR** et s’intensifie.
- **WhatsApp** — « Partager sur WhatsApp » ouvre un lien `wa.me/<téléphone>?text=...` pré-rempli ; ça
  marche sans aucun compte tiers.
- **Gate** — les relances automatiques tournent pendant l’essai (14 j) ou l’abonnement. Si l’essai
  se termine sans souscription (ou si l’abonnement est résilié), les envois se mettent en pause.

Déclenchez une passe à la main via **« Lancer les relances maintenant »** ou `POST /app/run-now`.

## Passage en production

1. **E-mail** — renseignez `SMTP_HOST/PORT/USER/PASS`. Les messages passent de dry-run à SMTP réel.
2. **SMS** — renseignez `TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_FROM_NUMBER`.
3. **Facturation** — renseignez `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET`, créez deux prix
   récurrents (`STRIPE_PRICE_PRO`, `STRIPE_PRICE_BUSINESS`) et pointez un webhook Stripe vers
   `/billing/webhook`. Sans clés, choisir une formule l’active instantanément (mode simulé).
4. **BASE_URL** — mettez votre URL publique pour que les redirections Stripe se résolvent.
5. **WhatsApp** — rien à configurer : les liens `wa.me` fonctionnent d’emblée.

## Déploiement

Trois hébergeurs prêts à l’emploi — choisissez-en un, renseignez les secrets, c’est en ligne :

| Hébergeur | Commande |
|-----------|----------|
| **Fly.io** | `fly launch --no-deploy` → `fly secrets set ...` → `fly deploy` (config : [fly.toml](fly.toml)) |
| **Render** | Connectez le dépôt ; [render.yaml](render.yaml) provisionne le service + un disque de 1 Go |
| **N’importe quel VPS** | `docker compose up -d` (config : [docker-compose.yml](docker-compose.yml)) |

Équivalent manuel :

```bash
docker build -t facturi .
docker run -p 3001:3001 --env-file .env -v $PWD/data:/app/data facturi
```

Persistez `data/` (déjà câblé partout) pour que la base SQLite survive aux redémarrages.
L’application écoute sur le **port 3001**.

## Supervision

- `GET /health` → statut, vérification DB, uptime, modes billing/providers (sonde de liveness).
- `GET /metrics` → utilisateurs par formule, abonnements actifs, **MRR en MAD**, documents créés,
  relances envoyées, montant recouvré. Protégez-le avec `METRICS_TOKEN` et `?token=...`.
- Les logs sont du **JSON structuré** sur stdout/stderr — à envoyer vers votre collecteur.

```bash
curl -s localhost:3001/health
curl -s localhost:3001/metrics
```

## Tarifs (MAD)

| Formule | Prix | Inclus |
|---------|------|--------|
| **Essai** | gratuit, 14 jours | toutes les fonctions |
| **Gratuit** | 0 MAD/mois | jusqu’à 5 documents/mois |
| **Pro** | **79 MAD/mois** | documents illimités, relances automatiques FR + Darija, devis→facture, quittances/avoirs |
| **Business** | **149 MAD/mois** | tout Pro + relances e-mail/SMS/WhatsApp, échéancier personnalisé, export & support prioritaire |

## Tests / smoke check

```bash
npm run seed && npm start &
curl -s localhost:3001/health
curl -s localhost:3001/metrics
```

## Go-to-market : conquérir Casablanca

Le produit est prêt ; la distribution est le vrai enjeu. Ordre d’exécution :

1. **Preuve locale** — faites tourner Facturi gratuitement pour 2–3 artisans de votre entourage
   (menuiserie à Sidi Bernoussi, snack à Derb Sultan, électricien à Maârif) pendant 30 jours.
   Capturez leur « montant recouvré ». Ce chiffre, c’est tout votre pitch.
2. **Prospection WhatsApp** — le canal roi au Maroc. Repérez les artisans sur Google Maps,
   Instagram et Facebook Marketplace (« menuisier / maçon / plombier + Casablanca »), puis
   **email court puis message WhatsApp** : « Bonjour, je peux relancer gratuitement une de vos
   factures impayées cette semaine ». Réutilisez le bouton « Partager sur WhatsApp » de Facturi.
3. **Le hook « facturation électronique 2027 »** — lors du démarchage, évoquez la réforme
   **e-facture / DGI** et l’obligation progressive : Facturi vous met en conformité (numérotation,
   ICE, IF, RC, Patente, TVA) **sans changer vos habitudes**. C’est l’argument qui fait signer.
4. **Porte-à-porte (door-to-door)** — les zones artisanales de Casablanca (Sidi Bernoussi, Sidi
   Maârouf, Aïn Sebaâ, Derb Sultan) : visitez les ateliers, montrez l’app sur votre téléphone,
   créez un devis devant eux en 2 minutes. Le contact humain convertit mieux que toute publicité.
5. **Communautés & syndicats** — associations de commerçants, groupes Facebook/WhatsApp
   d’artisans et d’auto-entrepreneurs, Chambres des métiers. Partagez l’histoire du **montant
   recouvré**, pas la liste des fonctions.
6. **Publicité payante en dernier** — seulement après 5 témoignages chiffrés.

Objectif : **50 comptes Pro ≈ 3 950 MAD/mois** de MRR, **50 comptes Business ≈ 7 450 MAD/mois**.

## Licence

Propriétaire. Tous droits réservés.
