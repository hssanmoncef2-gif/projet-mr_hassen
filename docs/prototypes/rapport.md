# Carevia · Prise de rendez-vous dans un centre de santé

**Sujet 4 · Méthode de prototypage**

Le [prototype interactif](./index.html) s’ouvre dans un navigateur sans serveur. Les données sont fictives et restent en mémoire jusqu’au rechargement. La version locale de Carevia utilise une API et une base PostgreSQL. Le prototype a été réalisé après la refonte pour isoler les décisions à tester, puis évalué par simulation automatisée dans Chromium.

## Besoin à clarifier

Le patient doit savoir si sa demande est enregistrée ou si le rendez-vous est déjà confirmé. Le personnel doit pouvoir repérer les demandes à traiter et gérer les disponibilités. Le prototype rend ces choix visibles en permettant de passer de la vue patient à la vue personnel et de constater immédiatement le changement d’état.

## Profils et responsabilités

| Profil | Objectif | Parcours principal dans Carevia |
|---|---|---|
| Patient ou visiteur | Trouver un soin et obtenir un créneau | Accueil → service → médecin → date → créneau → coordonnées → résultat |
| Patient connecté | Gérer une réservation | Mes rendez-vous → détail → modification ou annulation |
| Réception | Traiter les demandes et organiser la journée | Agenda → filtre → fiche → approbation ou autre action autorisée |
| Médecin | Consulter son planning | Mon agenda → journée ou semaine → fiche du rendez-vous |
| Administrateur | Configurer la clinique et ses horaires | Administration → Médecins → planning hebdomadaire et exceptions |

Le visiteur peut consulter son statut avec sa référence et son adresse électronique. Le prototype simplifie l’identification et regroupe les rôles professionnels dans « Personnel ».

## Écrans du prototype

| Écran | Information et action |
|---|---|
| Accueil | Démarrer une réservation, ouvrir ses rendez-vous ou passer au personnel. |
| Recherche de service | Filtrer par nom, voir la durée, le médecin et le mode de confirmation. |
| Choix du créneau | Comparer les heures libres, réservées et indisponibles. |
| Vérification | Relire le service, le médecin et l’heure avant de valider. |
| Résultat | Lire le statut et conserver la référence. |
| Gestion | Retrouver un rendez-vous, le déplacer ou demander son annulation. |
| Confirmation d’annulation | Confirmer la libération du créneau ou revenir au détail. |
| Agenda du personnel | Bloquer ou rouvrir un créneau et approuver une demande. |

## Parcours et évaluation

Les scénarios suivants ont été exécutés avec Playwright sur le prototype. Chaque essai vérifie les états affichés après les actions. Aucun participant humain n’a été interrogé. Ces résultats mesurent le fonctionnement du parcours. La compréhension réelle des libellés reste à évaluer.

| Scénario | Actions à reproduire | Critère et observation |
|---|---|---|
| 1. Demande sous réserve | Recharger. Cliquer sur « Prendre rendez-vous », saisir « dent », choisir « Contrôle dentaire », puis 09:00. Vérifier et envoyer. | Le résultat affiche « Demande reçue », « En attente » et la référence REF-0001. Vérifié. |
| 2. Validation et disponibilité | Ouvrir « Personnel », approuver la demande et bloquer 15:30. Revenir à « Mes rendez-vous », ouvrir la demande et cliquer sur « Modifier ». | Le statut devient « Confirmé ». Le créneau 15:30 porte la mention « Indisponible » et son bouton est désactivé. Vérifié. |
| 3. Modification et annulation | Choisir 10:30 et enregistrer. Cliquer sur « Annuler le rendez-vous », puis « Conserver le rendez-vous ». Recommencer et confirmer l’annulation. | L’heure change avec la même référence. Le retour conserve le statut « Confirmé ». La confirmation produit « Annulé ». Vérifié. |
| 4. Réutilisation du créneau | Revenir à l’accueil. Rechercher « medecine » sans accent, choisir la médecine générale et réserver 10:30. Retourner au personnel et rouvrir 15:30. | Le créneau libéré est réutilisable. Le résultat affiche « Rendez-vous confirmé ». Le bouton de 15:30 propose à nouveau « Bloquer ». Vérifié. |

## Problèmes, modifications et exigences mises à jour

| Problème constaté | Modification | Exigence vérifiable |
|---|---|---|
| Le formulaire initial présentait une liste de services sans recherche. | Ajout d’une recherche par service ou spécialité dans Carevia et par service dans le prototype. | La saisie sans accent doit retrouver le libellé accentué. Une recherche vide réaffiche les choix. |
| Un lien vers un service présélectionnait sa valeur tout en laissant le patient sur la première étape. | Validation des identifiants et accès direct au choix du médecin ou du créneau. | Un service et un médecin valides ouvrent le choix de date. Un identifiant inconnu ramène à l’étape concernée. |
| Une demande reçue pouvait être confondue avec une confirmation. | Le prototype indique avant l’envoi si une approbation est nécessaire et répète le statut après l’envoi. | L’état « En attente » reste visible jusqu’à la décision du personnel. |
| La première logique de modification du prototype ajoutait une nouvelle réservation. | Mise à jour du créneau sur la réservation existante. | La référence reste identique et le créneau précédent est libéré. |
| L’ancien agenda regroupait les rendez-vous par tranches de 30 minutes. | Affichage proportionnel à la durée, colonnes par médecin, liste mobile, filtres et semaine par médecin. | Les heures de début et de fin doivent rester lisibles dans la fiche, même pour une consultation courte. |
| Les nouvelles initiales des médecins précédaient leur nom dans le texte du bouton. Le test de réservation ne trouvait plus le médecin. | Initiales décoratives et nom conservé comme texte du bouton. | Le test complet de réservation invité doit réussir. Les neuf tests du site ont réussi après correction. |

## Limites et besoins ouverts

- Le prototype utilise une date et quatre heures partagées. Carevia calcule les créneaux en fonction du médecin, des horaires, des pauses, des exceptions et des réservations. Le contrôle d’occupation reste côté serveur.
- Le blocage direct dans l’agenda du prototype est une piste de conception. Dans Carevia, les horaires et les exceptions sont gérés dans l’administration avec la permission de gestion des plannings. Il reste à préciser si la réception doit pouvoir bloquer un créneau.
- L’agenda du médecin filtre sur son identifiant. L’API de liste utilise une permission générale et prend le filtre du client. Avant un usage avec de vraies données, clarifier et appliquer le périmètre d’accès attendu côté serveur.
- La simulation ne mesure ni le temps de compréhension ni la satisfaction. Pour une séance avec des utilisateurs, demander après le scénario 1 si le patient peut se présenter à la clinique, puis observer comment le personnel cherche le réglage d’une absence. Noter les hésitations, le résultat et les mots employés avant de modifier les écrans.
