# 08 — Plan de développement Node.js, Express, MySQL et Sequelize

**Extension APIX pour PPC — plan de réalisation end to end**

> **Statut.** Proposition de réalisation, version 1.0. Ce plan applique la pile demandée : Node.js, Express, MySQL et Sequelize. Il ne remplace ni les spécifications fonctionnelles (document 02) pour le comportement attendu, ni l'annexe A1 pour les règles opposables, ni l'annexe A2 pour les décisions encore ouvertes. En cas de divergence, ces trois documents font foi.
>
> **Suivi opérationnel.** L'état réel — ce qui est fait, ce qui reste et la prochaine étape — est tenu dans le fichier [`ETAT.md`](https://github.com/dilevembamu12/fbb-ppc-platform/blob/main/ETAT.md) du dépôt de code. Il est mis à jour à chaque fusion et prévaut sur toute projection de ce plan.
>
> **Ce que ce plan engage.** L'architecture, le découpage, l'ordre de construction et les critères de sortie. **Ce qu'il n'engage pas** : un calendrier ferme, un prix, ni une intégration dont le contrat n'a pas été fourni par PPC.

---

## 0. Comment lire ce document

Chaque élément du plan porte une référence vers une pièce du dossier. Aucune référence n'est inventée : si une règle n'existe pas dans le dossier, elle est marquée **à valider** et reste un paramètre, jamais une constante du code.

| Préfixe | Signification | Document source |
|---|---|---|
| `DOU-xx` | Douleur ou besoin reformulé dans **ce document**, à partir des pièces existantes | §2 ci-dessous |
| `US-Mx-yy` | Récit utilisateur | Document 02 |
| `RF-Mx-yy` | Exigence fonctionnelle | Document 02 |
| `RG-xxx-yy` | Règle de gestion opposable et testable | Annexe A1 |
| `Q-xx` | Question ouverte à trancher avec PPC | Annexe A2 |
| `ENF-xxx-xx` | Exigence non fonctionnelle | Document 01, section 7 |
| `KPI-xx` | Indicateur de succès | Document 01, section 11 |
| `MD-xx` | Règle de modélisation des données (MD-01 à MD-07 : document 03 ; MD-08 à MD-11 : compléments définis ici) | Documents 03 et 08 |
| `RC-xx` | Règle de conduite de ce plan | Document 08, section 1 |
| `RR-xx` | Risque de réalisation propre à ce plan | Document 08, section 16 |
| `R-xx` | Risque identifié | Document 01, section 8 |
| `P-xx` | Principe directeur d'architecture | Document 03, section 1 |
| `MD-xx` | Règle de modélisation des données | Document 03, section 5.2 |
| `IF-xx`, `CLI-xx`, `BKO-xx` | Interface et écran | Document 05 |

**Avertissement de méthode.** Les questions `Q-42` à `Q-49` — la voix des clients finaux — n'ont pas de réponses consignées dans le dossier. Les douleurs du §2 sont donc des **besoins métier documentés**, pas des verbatims clients vérifiés. Le pilote doit les confirmer sur le terrain avant qu'elles ne deviennent des règles de calcul ou de priorisation.

---

## 1. Règles de conduite du projet

Ces dix règles sont opposables en revue de code et en comité produit. Elles existent pour éviter les deux échecs les plus coûteux : construire trop, et construire faux.

### 1.1 Les dix règles

| Réf. | Règle | Ce que cela interdit concrètement | Contrôle |
|---|---|---|---|
| **RC-01** | **Une douleur, un élément.** Aucun epic, écran, table ou endpoint n'entre dans le backlog sans citer un `DOU-xx` et une preuve de réussite. | Une fonctionnalité « utile » mais non rattachée à une douleur documentée. | Revue de backlog : un epic sans `DOU` est supprimé. |
| **RC-02** | **Aucune règle sans référence.** Toute règle métier codée cite un `RG-`, un `US-` ou une décision écrite. | Une règle inventée par le développeur, même « évidente ». | Revue de code : commentaire de référence obligatoire dans le service. |
| **RC-03** | **Aucun paramètre métier en dur.** Barèmes, plafonds, tolérances, délais, seuils viennent de la table `parametre` ou d'une table de référentiel. | `const SEUIL = 2500`, `if (statut === "48h")`, un prix dans un seed de production. | Test de démarrage qui refuse les valeurs par défaut en production. |
| **RC-04** | **Aucun chiffre inventé.** Les tarifs, plafonds, distances et volumes sont fournis par PPC ou absents. | Un jeu de données de démonstration présenté comme réel. | Seeds préfixés `DEMO`, base de recette séparée. |
| **RC-05** | **Aucune intégration supposée.** Paiement, APIX, SAP et canaux passent par un adaptateur dont le contrat est écrit avant l'appel. | Un appel direct à un opérateur, un champ SAP deviné, une signature de webhook imaginée. | Revue de code : aucun `fetch` hors du dossier `integrations/`. |
| **RC-06** | **Le vocabulaire du dossier est le seul autorisé.** On dit « encaissement certifié » et « règlement conditionné par la preuve ». | Le mot « séquestre », qui promet une protection que le circuit réel ne permet pas (document 01, §2.5). | Recherche plein texte dans le code et les interfaces. |
| **RC-07** | **Un seul service, une seule base.** Monolithe modulaire, MySQL unique, pas de bus de messages externe. | Microservices, Kafka, Redis, Elasticsearch, GraphQL, CQRS sans contrainte mesurée. | Décision d'architecture : toute nouvelle brique passe par un ADR. |
| **RC-08** | **Pas de couche sans besoin.** Route → contrôleur → service → modèle. Le service porte les règles et les transactions. | Couche « repository » systématique, mappers DTO/entité, usine à fabriques. | Revue de code : une abstraction doit supprimer une duplication réelle. |
| **RC-09** | **Le schéma ne se synchronise jamais tout seul.** Migrations versionnées et revues ; `sync({ force: true })` interdit hors test local. | Modification manuelle en production, colonne ajoutée à la main. | CI : migration à blanc sur base vide et sur copie de recette. |
| **RC-10** | **Aucune fonctionnalité « au cas où ».** Ce qui n'est pas dans le MVP est exclu, avec un seuil de réexamen écrit. | Le groupage, le score transporteur ou l'IA ajoutés « parce que c'est simple ». | §1.2 : liste d'exclusion opposable. |

### 1.2 Ce qui est explicitement exclu du MVP

| Élément exclu | Motif | Seuil de réexamen |
|---|---|---|
| Microservices et bus d'événements (Kafka, RabbitMQ) | Le volume du pilote ne le justifie pas ; la complexité opérationnelle est certaine, le bénéfice hypothétique. | Plus de 10 000 commandes par mois ou plus de 3 équipes deploiement indépendantes. |
| Redis, cache distribué | MySQL suffit pour les verrous, l'idempotence et les sessions courtes. | Latence de base supérieure à 200 ms sur 5 % des requêtes, mesurée. |
| Elasticsearch | La recherche porte sur des numéros de dossier, pas sur du texte libre. | Plus d'un million de dossiers avec recherche plein texte exigée. |
| GraphQL | Une API REST versionnée suffit aux applications, au web et aux cinq canaux. | Besoin documenté d'agrégation multi-écrans non couvert par REST. |
| Groupage inter-clients et tournées multi-arrêts | Dépend d'un volume réel et de règles non encore validées (`RG-GRP-*`, M12). | V1, après stabilisation de la preuve de livraison. |
| Score de fiabilité transporteur | Sans historique, un score n'a aucune valeur (`RG-TRP-06`). | V1, après 3 mois de courses réelles. |
| Facture normalisée | Connecteur fiscal non validé par PPC (`US-M9-03`). | V1, après arbitrage fiscal. |
| IA locale et interprétation en langage libre | `Q-57` non tranchée ; les menus fermés couvrent le parcours. | V1, après décision PPC sur l'hébergement. |
| Géolocalisation continue et calcul d'itinéraire | Le pilote fonctionne avec une zone normalisée, un repère et des positions ponctuelles. | V1, si le suivi est réellement consulté (`KPI-10`). |
| Place de marché multi-vendeurs, multi-tenant | PPC vend son ciment ; APIX n'encaisse pas pour des tiers. | Hors périmètre produit. |
| Application chauffeur « complète » | Une interface de terrain minimale suffit au pilote ; l'arbitrage est à confirmer (document 08, §3). | Après retours terrain du pilote. |

> **Règle de sortie de liste.** Un élément exclu ne revient que sur décision écrite du comité produit, avec la douleur mesurée qui le justifie et le coût d'exploitation associé. Une demande orale ne suffit pas.

---

## 2. Registre des douleurs et traçabilité

### 2.1 Le registre

Chaque douleur est reformulée à partir des pièces du dossier. La colonne « preuve de réussite » est le critère qui permet de dire, en recette, que la douleur est réellement traitée — pas seulement qu'un écran existe.

| Code | Douleur documentée | Source | Réponse APIX | Preuve de réussite | Epics |
|---|---|---|---|---|---|
| **DOU-01** | Le traitement manuel limite l'automatisation des ventes et mobilise des agents. | Document 06 ; document 01 §1.2 | Parcours en ligne de bout en bout, console PPC réservée aux exceptions. | Un client réalise le parcours nominal sans agent ; chaque exception est visible, attribuée et datée. | E2, E3, E4, E5, E10 |
| **DOU-02** | Le client ne sait pas avec certitude ce qu'il paie, et PPC ne maîtrise pas son prix final au quartier. | Document 01 §2.6 ; document 04 | Cotation ferme, numérotée, détaillée ligne par ligne, à durée de validité. | Le total affiché égale la somme des lignes ; une cotation expirée n'est pas payable. | E2, E3 |
| **DOU-03** | Un paiement n'est pas rattachable à la vente ; les comptes d'encaissement refusent les fonds sans cotation valide. | Document 01 §3.2 ; `RG-COT-04` ; `Q-52` | Référence de cotation obligatoire dans l'ordre de paiement ; file de rattrapage humaine et tracée. | Aucun paiement enregistré sans référence ; un paiement confirmé produit un seul bon. | E3, E4, E5 |
| **DOU-04** | Le bon de commande peut être revendu ou présenté deux fois : c'est la fraude la plus coûteuse. | `R-02` ; `RG-CMD-04`, `RG-CMD-05` | Bon nominatif, à usage unique, QR signé, code de contrôle lisible. | Un second usage est refusé, tracé et visible en console. | E5, E6 |
| **DOU-05** | Un désaccord sur le poids ou l'état de la marchandise n'est pas arbitrable. | Document 01 §2.8 ; `R-03` ; `RG-POD-02` à `RG-POD-05` | Pesée, scellé, photos horodatées et géolocalisées, tolérance paramétrée, litige documenté. | Toute livraison possède un dossier de preuve consultable avec l'auteur de chaque décision. | E6, E8 |
| **DOU-06** | Entre deux villes, le réseau tombe ; une course ou une preuve peut être perdue. | Document 01 §2.9 ; `ENF-OFFL-01` | File d'opérations locale, synchronisation idempotente, horodatage local conservé à côté de l'horodatage serveur. | Une opération hors ligne n'est ni perdue, ni appliquée deux fois après reconnexion. | E6, E7, E11 |
| **DOU-07** | Tous les clients n'ont pas de smartphone récent, de forfait de données ou l'envie d'installer une application. | Document 05 §2.2 ; annexe A4 | Cinq canaux conversationnels et textuels, plus l'e-mail, reliés au même moteur métier. | Le même dossier est retrouvable, avec le même statut, sur chaque canal autorisé. | E9 |
| **DOU-08** | Un plafond de paiement bloque la commande au pire moment. | Annexe A3 ; `RG-PAY-13` à `RG-PAY-19` | Canaux compatibles affichés dès la cotation, routage vers le virement, plafonds saisis en back-office. | Aucun client ne découvre un plafond sur l'écran de paiement ; le motif et l'action sont affichés. | E2, E4, E10 |
| **DOU-09** | Les transporteurs sont des tiers : une mauvaise livraison abîme la marque PPC. | Document 01 §2.7 ; `R-12` ; `RG-TRP-01` à `RG-TRP-05` | Homologation par PPC, documents et assurance suivis, blocage automatique des pièces expirées. | Aucune course n'est affectée à un transporteur non homologué ou sans assurance valide. | E7, E10 |
| **DOU-10** | Une vente directe peut être vécue comme une désintermédiation du réseau de dépôts. | Document 01 §2.10 ; `R-04` | Dépôt intégré comme point de retrait, jamais contourné sans décision PPC. | Aucun point de retrait, tarif ou avantage n'est activé sans décision écrite de PPC. | E2, E10 |
| **DOU-11** | Une part importante des transactions se règle en espèces ; un parcours 100 % électronique exclut le marché. | Document 01 §2.11 ; `RG-PAY-11` | Référence de dépôt, encaissement par agent agréé, rapprochement tracé, plafond anti-blanchiment. | Un dépôt en espèces est rattaché à une cotation et visible dans le dossier. | E4, E9 |
| **DOU-12** | Les pièces sont dispersées ; le client ne peut pas prouver son achat ni retrouver son historique. | Document 05, jalon J7 ; `US-M9-01`, `US-M9-02` | Dossier unique par vente, reçu vérifiable, historique filtrable et exportable. | Le client retrouve une commande par son numéro et télécharge un reçu dont l'intégrité est vérifiable. | E5, E6, E11 |
| **DOU-13** | PPC ne mesure pas la part numérique, les abandons ni les exceptions. | Document 06 ; `KPI-01` | Tableau de bord calculé depuis les données de commande, sans saisie parallèle. | Les indicateurs sont reproductibles et rapprochables avec les chiffres de PPC. | E10 |
| **DOU-14** | Le prix du transport est forfaitaire, identique quel que soit le trajet et le poids ; PPC ne maîtrise pas son prix final. | Document 01 §2.6 ; `RG-TAR-01` à `RG-TAR-07` | Barème publié et versionné, calculé par axe, distance, poids, saison et détour. | Le prix transport est recalculable à partir du barème conservé avec la cotation. | E2, E3 |

### 2.2 Règle de couverture

- **Aucun epic sans douleur** : la colonne « Epics » du tableau est la seule autorisation d'entrer au backlog.
- **Aucune douleur sans preuve** : une douleur sans critère vérifiable reste une hypothèse, pas une fonctionnalité.
- **Aucune douleur n'est close par un écran** : elle est close par un test de recette qui produit la preuve décrite.

---

## 3. Périmètre de livraison

### 3.1 Le MVP du pilote

Le MVP est la plus petite chaîne complète qui produise une preuve opposable, avec de l'argent réel, sur **un axe et un produit** (document 05 §2.1) :

1. **J1 — Compte** : identification par téléphone, profil, vérification d'identité, plafonds.
2. **J2 — Cotation** : catalogue autorisé, prix ciment et transport, cotation numérotée et datée.
3. **J3 — Paiement** : ordre référencé par la cotation, confirmation authentifiée, provision de la part transport.
4. **J4 — Bon** : bon nominatif, QR signé, code de contrôle, usage unique.
5. **J5 — Chargement** : contrôle du bon, poids, sacs, scellé, photo, ticket de pesée.
6. **J6 — Livraison** : constat client, écart, scellé, photo, litige si nécessaire.
7. **J7 — Reçu et historique** : reçu vérifiable, historique, export.

Les trois options d'achat sont dans le MVP : **A — enlèvement**, **B — transport organisé par PPC**, **C — cas particulier soumis à validation** (`US-M3-05`, document 05 §2.4).

### 3.2 Frontières de ce plan

Ce document couvre le **service central**, les **adaptateurs**, le **back-office** et les **consoles** qui consomment l'API. Il ne contient pas :

- le code des applications mobiles Android et iOS, qui consomment les contrats d'API du §6 ;
- les contrats commerciaux avec l'intégrateur de paiement, les banques, les opérateurs et les passerelles SMS/USSD ;
- la configuration de SAP, la reprise des données Digiciment et l'export comptable, qui dépendent de `Q-62` à `Q-64` ;
- la charte graphique détaillée, livrée avec les maquettes.

Les interfaces sont toutefois **dimensionnées** ici : chaque écran du document 05 doit trouver son endpoint et sa permission. Un écran sans endpoint est un écran à retirer du MVP.

### 3.3 Effet technique des trois options d'achat

| Option | Ce qui est créé | Ce qui n'est pas créé | Règle de contrôle |
|---|---|---|---|
| **A — Enlèvement** | Cotation, paiement, bon, chargement, mandataire éventuel | Aucune course, aucune provision transport, aucun suivi de position | `RG-PAY-04` : une offre sans transport ne crée aucune provision. |
| **B — Transport PPC** | Cotation avec ligne transport, provision, course, affectation, arrêt, preuve de livraison | Rien de plus que le parcours nominal | `RG-TAR-01` à `RG-TAR-07` ; `RG-AFF-01` à `RG-AFF-07`. |
| **C — Cas particulier** | Demande sans prix affiché, validation manuelle, dérogation nominative | Aucun prix tant que PPC n'a pas validé | `RG-TAR-08` ; `US-M3-05` ; document 05 §2.4. |

### 3.4 Les canaux du MVP

| Canal | Adaptateur | Dépendance de mise en service | Statut |
|---|---|---|---|
| Application Android et iOS | API REST + contrats OpenAPI | Compte développeur, validation des maquettes | MVP |
| Web client | Même API, mise en page large | Aucune supplémentaire | MVP |
| WhatsApp Business | Adaptateur de conversation | Compte marchand, gabarits approuvés | MVP |
| Telegram | Adaptateur de conversation | Bot créé | MVP |
| SMS | Adaptateur à mots-clés `COT`, `PAY`, `BON`, `ETAT` | Passerelle SMS et encaissement `Q-69` | MVP |
| USSD | Adaptateur à menus numérotés | Passerelle USSD et encaissement `Q-69` | MVP |
| E-mail transactionnel | Adaptateur sortant | Adresse vérifiée, modèles approuvés | MVP |

> **Point de vigilance.** La réponse rapportée le 07/12/2026 est **oui** : l'encaissement depuis l'USSD et le SMS est prévu (`Q-69`). La mise en service reste conditionnée à une démonstration technique de l'intégrateur. Si elle échoue, ces deux canaux restent consultatifs et le MVP ne peut pas être déclaré complet. Le plan place cette vérification en porte de sortie de l'étape E9.

---

## 4. Architecture cible

### 4.1 Vue d'ensemble

```mermaid
flowchart TB
    subgraph Clients
        APP["Application<br/>Android / iOS"]
        WEB["Web client"]
        BKO["Back-office PPC<br/>et consoles"]
        CH["WhatsApp, Telegram,<br/>SMS, USSD, e-mail"]
    end

    subgraph API["Service Express (monolithe modulaire)"]
        HTTP["Routes + middlewares<br/>auth, RBAC, validation,<br/>idempotence, corrélation"]
        MOD["Modules métier<br/>comptes, catalogue, cotation,<br/>paiement, bon, exécution,<br/>litige, pilotage"]
        WORK["Worker<br/>expirations, boîte d'envoi,<br/>relances, réconciliation"]
    end

    subgraph Donnees
        DB[("MySQL 8<br/>InnoDB, utf8mb4")]
        OBJ[("Stockage objet<br/>preuves et PDF")]
    end

    subgraph Integrations
        PSP["Intégrateur de paiement<br/>fourni par PPC"]
        APIX["APIX — certification CIMA"]
        SAP["SAP ECC — catalogue et prix"]
        MSG["Passerelles de messages"]
    end

    APP --> HTTP
    WEB --> HTTP
    BKO --> HTTP
    CH --> HTTP
    HTTP --> MOD
    MOD --> DB
    MOD --> OBJ
    MOD --> PSP
    MOD --> APIX
    MOD --> SAP
    MOD --> MSG
    WORK --> DB
    WORK --> MSG
    WORK --> PSP
```

**Pourquoi un monolithe modulaire.** Les règles de la chaîne de preuve sont fortement couplées par les transactions : un paiement, un bon et une provision doivent être écrits dans la même transaction SQL. Découper ces écritures en services séparés créerait des compensations et des états intermédiaires — exactement ce que le dossier cherche à éviter (`P-02`, `P-04`). Le découpage en modules prépare une séparation ultérieure sans la payer maintenant.

### 4.2 Pile et versions

| Couche | Choix | Rôle | Justification |
|---|---|---|---|
| Exécution | **Node.js LTS** (20 ou 22), version figée dans `.nvmrc` | Serveur | Support long, écosystème stable. |
| Langage | **TypeScript** | Typage des montants, statuts et contrats | Un statut mal orthographié ou un montant flottant doit être refusé à la compilation. Le JavaScript seul reste acceptable si l'équipe le décide en E0. |
| HTTP | **Express 4.x** | API REST | Socle simple, middlewares éprouvés. Montée en Express 5 après validation des dépendances. |
| ORM | **Sequelize 6.x** + `mysql2` | Modèles, transactions, migrations | Transactions explicites et migrations versionnées. |
| Base | **MySQL 8.0**, InnoDB, `utf8mb4` | Persistance unique | Transactions strictes, contraintes uniques, `SELECT ... FOR UPDATE`. |
| Validation | **zod** | Schémas d'entrée et de configuration | Une seule source pour valider l'API, l'environnement et générer OpenAPI. |
| Authentification | `jsonwebtoken` + `argon2` | Jetons courts, mots de passe internes | OpenID Connect / SSO retenu pour les agents PPC (`Q-55`) ; métadonnées et fournisseur à obtenir. |
| Journalisation | `pino` | Logs JSON corrélés | `P-10` : un identifiant de corrélation par requête et par dossier. |
| Fichiers | Stockage compatible S3 (MinIO en local) | Preuves, PDF, pièces | `ENF-SECU-02`, `MD-06` : empreinte, versionnement, accès contrôlé. |
| PDF | `pdfkit` | Cotation, bon, reçu | Pas de moteur de rendu lourd pour trois documents. |
| QR | `qrcode` + `crypto` (Ed25519) | Bon vérifiable hors ligne | La signature est native dans Node.js, aucune dépendance cryptographique tierce. |
| Tests | `vitest` ou `jest`, `supertest`, MySQL de test | Unitaires, intégration, contrat | Les mêmes outils que le reste de l'écosystème Node. |
| Conteneurs | Docker Compose en local et recette | Reproductibilité | Pas d'orchestrateur au MVP. |

**Versions.** Les versions mineures sont figées dans `package-lock.json` et dans l'image de base. Aucune montée de version majeure en cours de pilote sans revue.

### 4.3 Arborescence du code

```text
api/
  src/
    app.ts                     # Express, middlewares globaux, montage des routes
    server.ts                  # écoute HTTP, arrêt propre
    worker.ts                  # processus séparé : jobs et boîte d'envoi
    config/
      env.ts                   # validation zod des variables d'environnement
      database.ts              # instance Sequelize
      logger.ts                # pino + corrélation
    middleware/
      authentification.ts
      autorisation.ts          # RBAC par permission
      idempotence.ts
      validation.ts
      erreurs.ts
      correlation.ts
    modules/
      comptes/                 # compte, utilisateur, OTP, KYC, plafonds
      referentiels/            # produits, prix, zones, axes, engins, barèmes, paramètres
      cotation/                # calcul, numérotation, expiration, PDF
      paiement/                # initiation, confirmation, provision, remboursement
      bon/                     # émission, signature, QR, mandataire
      execution/               # chargement, livraison, positions
      transporteurs/           # homologation, véhicules, chauffeurs, affectation
      litiges/                 # ouverture, instruction, décision
      pilotage/                # indicateurs, exports
      canaux/                  # noyau de session et intentions
      audit/                   # journal en ajout seul
      chaque module :
        routes.ts
        controleur.ts
        service.ts             # règles métier et transactions
        modeles.ts             # définitions Sequelize
        schemas.ts             # zod : entrées, sorties
        erreurs.ts             # erreurs métier du module
    integrations/
      paiement/                # port + adaptateur PPC + mock
      apix/                    # port + adaptateur + mock
      sap/                     # port lecture catalogue/prix + mock
      messages/                # SMS, WhatsApp, Telegram, e-mail
      stockage/                # S3 / MinIO
    shared/
      argent.ts               # entiers, devises, arrondis
      identifiants.ts         # UUID, numéros de dossier
      temps.ts                # UTC, horodatages
      signature.ts            # Ed25519, empreintes
      pagination.ts
  db/
    migrations/
    seeders/
  tests/
    unit/
    integration/
    contrat/
    e2e/
```

**Ce qui n'existe pas dans l'arborescence, volontairement** : dossier `repositories/`, `usecases/`, `entities/`, `dtos/`, `events/`. Ces couches ne sont ajoutées que si une duplication réelle les justifie (RC-08).

### 4.4 Règles de couches

| Couche | Peut faire | Ne doit jamais faire |
|---|---|---|
| `routes.ts` | Déclarer les chemins, attacher les middlewares, appeler un contrôleur | Contenir une règle métier ou un accès Sequelize. |
| `controleur.ts` | Lire la requête validée, appeler le service, formater la réponse | Ouvrir une transaction, calculer un prix, décider d'un statut. |
| `service.ts` | Porter les règles, ouvrir les transactions, appeler les modèles et les adaptateurs | Connaître `req`, `res` ou un code HTTP. |
| `modeles.ts` | Décrire les colonnes, contraintes, index et associations | Contenir une règle métier conditionnelle. |
| `integrations/*` | Traduire un contrat externe vers le vocabulaire interne | Prendre une décision métier ou écrire dans les tables métier. |

Une seule règle de dépendance : **les modules ne s'importent pas entre eux par leurs modèles**. Un module qui a besoin d'un fait d'un autre module appelle son service exposé, ou lit une vue de lecture explicite. Cela évite le graphe de dépendances circulaire qui rend un monolithe impossible à démêler.

### 4.5 Travaux asynchrones

Un second processus, `worker.ts`, partage le même code et la même base. Il traite quatre familles de travaux :

| Travail | Fréquence | Règle | Comportement en cas d'échec |
|---|---|---|---|
| Expiration des cotations | Toutes les minutes | `RG-COT-05` | Libère la réservation de stock, notifie le client, journalise. |
| Bons non chargés | Toutes les heures | `RG-CMD-06` | Signale à PPC, libère la réservation, n'annule pas le paiement sans décision. |
| Boîte d'envoi (notifications, webhooks sortants) | Toutes les 10 secondes | `P-04` | Nouvelle tentative avec délai croissant, trace en échec visible. |
| Rapprochement et relances | Quotidienne | `RG-PAY-01`, `RG-COT-07` | File de revue humaine, jamais de validation automatique. |

Le worker utilise `SELECT ... FOR UPDATE SKIP LOCKED` sur la table de travaux : deux instances ne traitent pas le même travail. Ce mécanisme remplace une file de messages externe et suffit au volume du pilote (RC-07).

### 4.6 Ce que l'on n'ajoute pas, et à quel seuil

| Brique écartée | Seuil de réexamen |
|---|---|
| File de messages externe | Plus de 100 000 travaux par jour ou plusieurs équipes consommatrices. |
| Cache distribué | Plus de 500 requêtes par seconde sur un même référentiel. |
| Partitionnement des positions | Plus de 5 millions de points de position. |
| Réplica de lecture | Plus de 70 % du temps de base consacré aux lectures de pilotage. |
| Orchestrateur de conteneurs | Plus de trois environnements ou une exigence de disponibilité supérieure à 99,5 %. |

---

## 5. Modèle de données

### 5.1 Conventions

| Réf. | Convention | Motif |
|---|---|---|
| **MD-01** | Chaque table métier porte `cree_le`, `cree_par`, `modifie_le`, `modifie_par` | Traçabilité (document 03). |
| **MD-02** | Aucune suppression physique ; un statut fait foi | Preuve et audit (`P-06`). |
| **MD-03** | Montants en **entiers**, dans la plus petite unité monétaire, avec code devise | Évite les erreurs d'arrondi flottant. |
| **MD-04** | Poids en **kilogrammes entiers**, quantités en **sacs entiers** | Évite l'ambiguïté sacs / tonnes. |
| **MD-05** | Tout prix ou barème modifié crée une **nouvelle version** | Rejouabilité des calculs (`RG-TAR-02`). |
| **MD-06** | Tout document porte une **empreinte SHA-256** | Détection d'altération. |
| **MD-07** | Le journal d'audit chaîne chaque entrée à l'empreinte de la précédente | Détection de suppression. |
| **MD-08** | Identifiants publics en `CHAR(36)` (UUID v4), clés internes en `BIGINT` | Le client peut citer un identifiant ; la base garde des jointures compactes. |
| **MD-09** | Statuts en `VARCHAR(32)` avec contrainte `CHECK`, jamais en `ENUM` MySQL | Ajouter un statut ne doit pas exiger une reconstruction de table. |
| **MD-10** | Horodatages en `DATETIME(3)` **UTC** | Une seule référence temporelle ; l'heure locale est un affichage. |
| **MD-11** | Les colonnes `*_json` sont réservées aux payloads externes et à l'audit | Une donnée métier interrogée doit être une colonne. |

**Choix assumé sur les identifiants.** Les UUID sont lisibles par le client et non énumérables. Le dimensionnement visé par `ENF-SCAL-01` (10 000 commandes par mois) ne justifie pas l'optimisation `BINARY(16)`. Le seuil de bascule est fixé à un million de lignes sur une table chaude.

Les règles **MD-01 à MD-07** reprennent le document 03. Les règles **MD-08 à MD-11** sont ajoutées par ce plan : elles doivent être reportées dans le document 03 lors de la mise à jour d'architecture prévue en E0-08.

### 5.2 Diagramme des entités principales

```mermaid
erDiagram
    COMPTE ||--o{ UTILISATEUR : "rattache"
    COMPTE ||--o{ VERIFICATION : "dépose"
    COMPTE ||--o{ COTATION : "demande"
    COTATION ||--o{ COTATION_LIGNE : "détaille"
    COTATION ||--o| COMMANDE : "produit après paiement"
    COTATION ||--o{ PAIEMENT : "référence"
    PAIEMENT ||--o| PROVISION_TRANSPORT : "ventile"
    COMMANDE ||--o| CHARGEMENT : "charge une fois"
    COMMANDE ||--o{ ARRET : "livrée en"
    COURSE ||--o{ ARRET : "regroupe"
    COURSE ||--o| LIVRAISON : "prouvée par"
    COMMANDE ||--o{ LITIGE : "conteste"
    TRANSPORTEUR ||--o{ VEHICULE : "exploite"
    TRANSPORTEUR ||--o{ AFFECTATION_COURSE : "reçoit"
    COURSE ||--o{ AFFECTATION_COURSE : "propose"
```

### 5.3 Tables par domaine

#### Comptes et accès

| Table | Rôle | Champs structurants | Contraintes et index |
|---|---|---|---|
| `compte` | Client final, titulaire du dossier | `id`, `profil` (particulier, entreprise, depot), `statut_kyc`, `plafond_id`, `zone_id`, `telephone`, `email`, `raison_sociale`, `nom` | `telephone` unique ; index `(profil, statut_kyc)`. |
| `utilisateur` | Personne physique rattachée à un compte | `id`, `compte_id`, `telephone`, `role`, `mdp_hash`, `statut` | `telephone` unique ; index `compte_id`. |
| `otp_code` | Code à usage unique | `id`, `telephone`, `code_hash`, `but`, `expire_le`, `tentatives`, `consomme_le` | Index `(telephone, but, expire_le)` ; purge après 30 jours. |
| `jeton_rafraichissement` | Renouvellement de session | `id`, `utilisateur_id`, `empreinte`, `expire_le`, `revoque_le`, `appareil_id` | Index `utilisateur_id` ; un jeton révoqué n'est jamais réutilisable. |
| `verification` | Dossier KYC | `id`, `compte_id`, `profil`, `type_piece`, `reference`, `statut`, `motif_rejet`, `valide_jusqu_au`, `document_id` | Index `(compte_id, statut)`. |
| `plafond_profil` | Plafonds par profil et palier | `id`, `profil`, `palier`, `montant_commande`, `montant_jour`, `montant_mois`, `commandes_en_cours` | Unique `(profil, palier)`. |
| `role`, `permission`, `role_permission`, `utilisateur_role` | RBAC | Clés et libellés | Les permissions sont des constantes de code ; les rôles sont des données. |

#### Référentiels

| Table | Rôle | Champs structurants | Contraintes et index |
|---|---|---|---|
| `produit` | Ciment vendu | `id`, `code`, `designation`, `conditionnement`, `poids_unitaire_kg`, `actif` | `code` unique. |
| `prix_produit` | Grille versionnée | `id`, `produit_id`, `profil`, `zone_id`, `montant_unitaire`, `devise`, `debut_validite`, `fin_validite`, `version`, `publie_par`, `publie_le` | Index `(produit_id, profil, zone_id, debut_validite)` ; aucune mise à jour en place. |
| `point_chargement` | Usine ou dépôt de chargement | `id`, `libelle`, `ville`, `actif` | — |
| `axe` | Liaison logistique de référence | `id`, `origine`, `destination`, `distance_km`, `actif` | Index `(origine, destination)`. |
| `zone_livraison` | Zone normalisée | `id`, `libelle`, `axe_id`, `coefficient_detour`, `point_rdv`, `actif` | `coefficient_detour` stocké en base 10 000. |
| `engin` | Type de véhicule | `id`, `libelle`, `charge_utile_kg`, `type_caisse`, `gabarit` | — |
| `bareme` | Version de barème | `id`, `version`, `date_effet`, `statut`, `publie_par`, `publie_le` | `version` unique. |
| `ligne_bareme` | Paramètres par axe et engin | `id`, `bareme_id`, `axe_id`, `engin_id`, `cout_fixe`, `cout_tonne_km_milli`, `frais_annexes` | Unique `(bareme_id, axe_id, engin_id)`. |
| `coefficient_saison` | Majoration périodique | `id`, `libelle`, `debut`, `fin`, `coefficient` | Coefficient en base 10 000. |
| `parametre` | Tous les seuils `[À VALIDER PPC]` | `cle`, `valeur`, `type`, `description`, `modifie_par`, `modifie_le` | `cle` unique ; aucune valeur par défaut en production. |
| `canal_paiement` | Plafonds par canal | `id`, `code`, `libelle`, `actif`, `palier_requis`, `plafond_transaction`, `plafond_jour`, `plafond_mois` | `code` unique ; valeurs saisies, jamais codées. |

#### Transporteurs

| Table | Rôle | Champs structurants | Contraintes et index |
|---|---|---|---|
| `transporteur` | Entreprise partenaire | `id`, `raison_sociale`, `identifiants_legaux`, `statut_homologation`, `score`, `valide_jusqu_au` | Index `statut_homologation`, `valide_jusqu_au`. |
| `document_transporteur` | Pièce justificative | `id`, `transporteur_id`, `type`, `reference`, `expire_le`, `statut`, `document_id` | Index `(transporteur_id, type, expire_le)`. |
| `vehicule` | Véhicule réel | `id`, `transporteur_id`, `engin_id`, `immatriculation`, `charge_utile_kg`, `statut` | `immatriculation` unique. |
| `chauffeur` | Conducteur | `id`, `transporteur_id`, `nom`, `permis`, `telephone`, `actif` | Index `transporteur_id`. |
| `affectation_course` | Proposition et réponse | `id`, `course_id`, `transporteur_id`, `statut`, `proposee_le`, `repondue_le`, `motif_refus` | Unique `(course_id, transporteur_id)` ; index `(statut, proposee_le)`. |

#### Commande, paiement et preuve

| Table | Rôle | Champs structurants | Contraintes et index |
|---|---|---|---|
| `cotation` | Prix ferme, **référence de paiement** | `id`, `numero`, `compte_id`, `produit_id`, `quantite_sacs`, `poids_kg`, `option_achat`, `zone_id`, `point_chargement_id`, `prix_ciment`, `prix_transport`, `frais_annexes`, `total`, `devise`, `bareme_id`, `statut`, `valide_jusqu_au`, `version`, `remplacee_par_id`, `empreinte` | `numero` unique ; index `(compte_id, statut)` ; index `valide_jusqu_au`. |
| `cotation_ligne` | Détail affichable | `id`, `cotation_id`, `type` (ciment, transport, annexe, remise), `libelle`, `montant`, `detail_json` | Index `cotation_id`. |
| `reservation_stock` | Réservation liée à la cotation | `id`, `cotation_id`, `point_chargement_id`, `quantite_sacs`, `statut`, `expire_le` | `cotation_id` unique. |
| `commande` | Bon de commande issu d'une cotation encaissée | `id`, `numero`, `cotation_id`, `compte_id`, `option_achat`, `statut`, `quantite_sacs`, `poids_kg`, `point_chargement_id`, `expire_le`, `code_controle`, `empreinte`, `signe_le` | `cotation_id` **unique** ; `numero` unique ; `code_controle` unique. |
| `mandataire` | Retrait par un tiers (option A) | `id`, `commande_id`, `nom`, `piece_identite`, `telephone`, `code_enlevement_hash`, `statut` | `commande_id` unique ; code à usage unique. |
| `paiement` | Encaissement rattaché à une cotation | `id`, `cotation_id`, `commande_id`, `canal_paiement_id`, `moyen`, `montant`, `devise`, `statut`, `reference_externe`, `cle_idempotence`, `confirme_le` | `reference_externe` unique ; `cle_idempotence` unique ; index `(cotation_id, statut)`. |
| `paiement_evenement` | Journal des notifications reçues | `id`, `paiement_id`, `fournisseur`, `evenement_externe_id`, `type`, `payload_json`, `empreinte`, `recu_le` | Unique `(fournisseur, evenement_externe_id)`. |
| `provision_transport` | Provision puis règlement | `id`, `paiement_id`, `commande_id`, `montant`, `sens`, `statut`, `fait_generateur`, `cle_idempotence` | `cle_idempotence` unique ; index `(commande_id, statut)`. |
| `rattrapage_paiement` | Paiement sans cotation | `id`, `paiement_id`, `statut`, `decide_par`, `motif`, `decide_le`, `cotation_id` | `paiement_id` unique. |
| `remboursement` | Remboursement total ou partiel | `id`, `paiement_id`, `montant`, `moyen`, `reference`, `statut`, `cle_idempotence` | `cle_idempotence` unique. |
| `course` | Ordre de transport | `id`, `numero`, `axe_id`, `engin_requis_id`, `poids_total_kg`, `prix_transport`, `statut`, `transporteur_id`, `vehicule_id`, `chauffeur_id` | `numero` unique ; index `(statut, axe_id)`. |
| `arret` | Point de livraison d'une course | `id`, `course_id`, `commande_id`, `zone_id`, `repere`, `latitude`, `longitude`, `ordre_livraison`, `ordre_chargement`, `statut` | Index `(course_id, ordre_livraison)`. |
| `position` | Point de géolocalisation | `id`, `course_id`, `latitude`, `longitude`, `horodatage_client`, `horodatage_serveur`, `source`, `appareil_id` | Index `(course_id, horodatage_serveur)` ; partitionnement différé. |
| `chargement` | Constat de départ | `id`, `commande_id`, `course_id`, `point_chargement_id`, `poids_kg`, `sacs`, `numero_scelle`, `photo_document_id`, `agent_id`, `horodatage_client`, `horodatage_serveur`, `operation_synchro_id` | `commande_id` **unique** ; `operation_synchro_id` unique. |
| `livraison` | Constat d'arrivée | `id`, `arret_id`, `poids_constate_kg`, `sacs_constates`, `conformite`, `scelle_conforme`, `photo_document_id`, `signature_document_id`, `latitude`, `longitude`, `declare_par`, `horodatage_client`, `horodatage_serveur`, `operation_synchro_id` | `arret_id` unique ; `operation_synchro_id` unique. |
| `litige` | Dossier de litige | `id`, `numero`, `commande_id`, `type`, `montant_conteste`, `statut`, `decision`, `motif`, `decide_par`, `decide_le`, `recours_jusqu_au` | `numero` unique ; index `(commande_id, statut)`. |
| `document` | Fichier stocké et signé | `id`, `type`, `nom`, `mime`, `taille`, `empreinte_sha256`, `url_objet`, `televerse_par`, `cree_le` | `empreinte_sha256` indexé ; accès par URL signée. |

#### Transverse

| Table | Rôle | Champs structurants | Contraintes et index |
|---|---|---|---|
| `cle_idempotence` | Rejeu maîtrisé des écritures | `id`, `portee`, `cle`, `empreinte_requete`, `statut`, `reponse_json`, `cree_le`, `expire_le` | Unique `(portee, cle)`. |
| `boite_envoi` | Événements à publier | `id`, `type_evenement`, `agregat_type`, `agregat_id`, `payload_json`, `statut`, `tentatives`, `prochaine_tentative_le`, `cree_le`, `traite_le` | Index `(statut, prochaine_tentative_le)`. |
| `modele_message` | Gabarits approuvés par canal | `id`, `canal`, `code`, `version`, `contenu`, `statut`, `approuve_par`, `approuve_le` | Unique `(canal, code, version)`. |
| `message_canal` | Trace d'envoi | `id`, `canal`, `destinataire`, `modele_id`, `variables_json`, `statut`, `reference_fournisseur`, `envoye_le`, `erreur` | Index `(canal, statut)`. |
| `session_canal` | État d'une conversation | `id`, `canal`, `identifiant_externe`, `compte_id`, `etat`, `contexte_json`, `expire_le` | Unique `(canal, identifiant_externe)`. |
| `synchro_operation` | Opération hors ligne reçue | `id`, `appareil_id`, `operation_id`, `type`, `payload_json`, `horodatage_client`, `recu_le`, `statut`, `resultat_json` | Unique `(appareil_id, operation_id)`. |
| `appareil` | Terminal connu | `id`, `utilisateur_id`, `identifiant`, `type`, `cle_publique`, `dernier_vu_le` | `identifiant` unique. |
| `evenement_audit` | Journal en ajout seul | `id`, `horodatage`, `acteur_type`, `acteur_id`, `action`, `objet_type`, `objet_id`, `valeurs_json`, `empreinte_precedente`, `empreinte` | Index `(objet_type, objet_id)` ; index `horodatage`. |
| `compteur` | Numérotation par exercice | `annee`, `type`, `valeur` | Clé primaire `(annee, type)`. |

### 5.4 Les contraintes qui protègent l'argent et la preuve

Ces contraintes ne sont pas des « bonnes pratiques » : chacune ferme une fraude ou un doublon identifié dans le dossier.

| Contrainte | Table | Règle protégée | Ce qu'elle empêche |
|---|---|---|---|
| Unicité de `cotation.numero` | `cotation` | `RG-COT-02` | Deux cotations portant la même référence de paiement. |
| Unicité de `commande.cotation_id` | `commande` | `RG-COT-06` | Deux bons pour un paiement. |
| Unicité de `chargement.commande_id` | `chargement` | `RG-CMD-05`, `RG-CHG-04` | Un second enlèvement sur le même bon. |
| Unicité de `livraison.arret_id` | `livraison` | `RG-POD-09` | Deux constats concurrents sur le même arrêt. |
| Unicité de `paiement.reference_externe` | `paiement` | `RG-PAY-02` | Le même encaissement enregistré deux fois. |
| Unicité de `(fournisseur, evenement_externe_id)` | `paiement_evenement` | `RG-PAY-02` | Le rejeu d'une notification bancaire. |
| Unicité de `provision_transport.cle_idempotence` | `provision_transport` | `RG-PAY-04`, `P-04` | Une double provision ou un double règlement. |
| Unicité de `(appareil_id, operation_id)` | `synchro_operation` | `RG-CHG-06`, `RG-POD-07` | Une opération hors ligne appliquée deux fois. |
| Contrainte de statut en `CHECK` | Toutes les tables à statut | `RG-COT-05`, `RG-CMD-07` | Un statut inventé par un script ou une requête manuelle. |

### 5.5 Migrations et jeux de données

- `sequelize-cli` versionné ; une migration par changement de schéma, nommée `AAAAMMJJHHMM-description.js`.
- Toute migration est testée sur une base vide **et** sur une copie de la base de recette. Une migration qui échoue sur une base peuplée est refusée.
- Procédure de déploiement en deux temps (expansion puis contraction) pour toute colonne renommée ou supprimée : ajouter, écrire dans les deux, basculer la lecture, supprimer. Aucune coupure de service.
- Seeds :
  - `seeds/reference.js` : profils, permissions, canaux de paiement **sans plafond**, paramètres **sans valeur** — ils échouent volontairement si PPC ne les a pas fournis.
  - `seeds/demo.js` : jeu de démonstration préfixé `DEMO`, interdit en production par un contrôle de démarrage.
- Aucune donnée réelle de PPC dans le dépôt. Les fixtures de test sont synthétiques et signalées comme telles.

---

## 6. Contrats d'API

### 6.1 Conventions

| Sujet | Convention |
|---|---|
| Base | `/api/v1` ; les canaux utilisent les mêmes services, jamais des endpoints différents. |
| Format | JSON UTF-8 ; dates ISO 8601 en UTC ; montants `{ "montant": 125000, "devise": "USD", "unite": "mineure" }`. |
| Authentification | `Authorization: Bearer <jeton>` ; jetons d'accès de 15 minutes, rafraîchissement de 30 jours, révocation en base. |
| Idempotence | En-tête `Idempotency-Key` **obligatoire** sur toute écriture de cotation, paiement, chargement et livraison (`P-04`). |
| Corrélation | `X-Correlation-Id` accepté ou généré ; retourné dans chaque réponse et présent dans chaque log (`P-10`). |
| Erreurs | `{ "code": "COTATION_EXPIREE", "message": "…", "champ": "…", "correlation_id": "…" }` — jamais de code technique affiché au client (`RF-TR-04`). |
| Codes HTTP | 200 lecture, 201 création, 202 traitement asynchrone, 400 validation, 401 authentification, 403 permission, 404 introuvable, 409 conflit d'état, 422 règle métier, 429 limite, 500 incident. |
| Pagination | Curseur `?apres=<curseur>&limite=50`, tri explicite ; pas d'offset sur les journaux. |
| Versionnement | Préfixe d'URL ; une version reste servie au moins six mois après l'annonce de son remplacement. |

### 6.2 Catalogue des endpoints

| Domaine | Méthode et chemin | Permission | Idempotent | Règle principale |
|---|---|---|---|---|
| Comptes | `POST /sessions/otp` | publique, limitée | non | `RG-KYC-01` |
| Comptes | `POST /sessions` | publique, limitée | non | `RG-KYC-01` |
| Comptes | `POST /sessions/rafraichir` | jeton de rafraîchissement | non | — |
| Comptes | `POST /comptes` | publique, limitée | oui | `RG-KYC-01`, `RG-KYC-02` |
| Comptes | `GET /comptes/moi` | `compte.lire_soi` | — | — |
| Comptes | `POST /comptes/moi/verifications` | `compte.verifier_soi` | oui | `RG-KYC-04` |
| Comptes | `PATCH /comptes/moi` | `compte.modifier_soi` | non | — |
| Référentiels | `GET /produits` | `catalogue.lire` | — | `RG-COT-01` (aucun prix anonyme) |
| Référentiels | `GET /prix` | `catalogue.lire` | — | `RF-M2-01` |
| Référentiels | `GET /zones` | `catalogue.lire` | — | `US-M6-02` |
| Référentiels | `POST /produits` | `catalogue.gerer` | non | `US-M2-03` |
| Référentiels | `POST /prix` | `prix.publier` | oui | `US-M2-03` |
| Référentiels | `POST /baremes` | `bareme.publier` | oui | `US-M11-02`, `RG-TAR-02` |
| Référentiels | `PUT /parametres/{cle}` | `configuration.ecrire` | non | `P-05` |
| Cotation | `POST /cotations` | `cotation.creer` | oui | `US-M3-01`, `RG-COT-01` |
| Cotation | `GET /cotations/{numero}` | `cotation.lire` | — | `US-M3-02` |
| Cotation | `GET /cotations/{numero}/pdf` | `cotation.lire` | — | `US-M3-02` |
| Cotation | `POST /cotations/{numero}/remplacement` | `cotation.creer` | oui | `RG-COT-08` |
| Paiement | `POST /paiements` | `paiement.initier` | oui | `RG-COT-04`, `RG-PAY-21` |
| Paiement | `GET /paiements/{id}` | `paiement.lire` | — | `US-M4-01` |
| Paiement | `POST /paiements/{id}/annulation` | `paiement.annuler` | oui | `RG-PAY-20` |
| Paiement | `POST /webhooks/paiements/{fournisseur}` | signature du fournisseur | oui | `RG-PAY-01`, `RG-PAY-02` |
| Paiement | `POST /paiements/{id}/rattachement` | `paiement.rattacher` | oui | `RG-COT-07`, `US-M3-04` |
| Paiement | `POST /paiements/{id}/remboursement` | `paiement.rembourser` | oui | `RG-PAY-07` à `RG-PAY-09` |
| Bon | `GET /commandes/{numero}` | `commande.lire` | — | `US-M3-03` |
| Bon | `GET /commandes/{numero}/qr` | `commande.lire` | — | `RG-CMD-03` |
| Bon | `POST /commandes/{numero}/annulation` | `commande.annuler` | oui | `RG-CMD-07` |
| Bon | `POST /commandes/{numero}/mandataire` | `commande.mandataire` | oui | `US-M3-06` |
| Vérification | `POST /verifications/bon` | `bon.verifier` | oui | `RF-M3-04` |
| Exécution | `POST /chargements` | `chargement.enregistrer` | oui | `RG-CHG-01` à `RG-CHG-06` |
| Exécution | `POST /livraisons` | `livraison.constater` | oui | `RG-POD-01` à `RG-POD-09` |
| Exécution | `POST /courses/{id}/positions` | `course.positionner` | non | `US-M7-01` |
| Transporteurs | `POST /transporteurs` | `transporteur.candidater` | oui | `US-M10-01` |
| Transporteurs | `POST /transporteurs/{id}/documents` | `transporteur.documenter` | oui | `RG-TRP-03` |
| Transporteurs | `POST /transporteurs/{id}/homologation` | `transporteur.homologuer` | non | `RG-TRP-01`, `RG-TRP-02` |
| Transporteurs | `GET /courses/disponibles` | `course.lire` | — | `RG-AFF-03` |
| Transporteurs | `POST /courses/{id}/acceptation` | `course.accepter` | oui | `RG-AFF-05` |
| Transporteurs | `POST /courses/{id}/refus` | `course.refuser` | oui | `RG-AFF-05` |
| Litiges | `POST /litiges` | `litige.declarer` | oui | `RG-LIT-01` |
| Litiges | `POST /litiges/{numero}/decision` | `litige.trancher` | non | `RG-LIT-05`, `RG-LIT-06` |
| Litiges | `POST /litiges/{numero}/recours` | `litige.recours` | oui | `RG-LIT-08` |
| Historique | `GET /comptes/moi/commandes` | `commande.lire_soi` | — | `US-M9-01` |
| Historique | `GET /recus/{numero}` | `recu.lire` | — | `US-M9-02` |
| Historique | `GET /exports/commandes` | `export.produire` | — | `WCL-02` |
| Pilotage | `GET /indicateurs` | `pilotage.lire` | — | `US-M11-03` |
| Canaux | `POST /canaux/{canal}/messages` | signature de la passerelle | oui | `IF-10` |
| Canaux | `POST /canaux/{canal}/bac-a-sable` | `canal.tester` | non | `IF-09` |
| Synchronisation | `POST /synchronisations/operations` | `appareil.synchroniser` | oui | `RG-CHG-06`, `RG-POD-07` |
| Exploitation | `GET /sante/vivant` | publique | — | Supervision |
| Exploitation | `GET /sante/prete` | publique, restreinte | — | Supervision |

### 6.3 Payloads de référence

**Créer une cotation** — `POST /cotations`

```json
{
  "produit": "CIM-50KG",
  "quantite_sacs": 600,
  "option_achat": "B",
  "zone_livraison": "ZONE-EXEMPLE",
  "point_chargement": "PC-EXEMPLE",
  "repere": "En face du grand manguier, après l'école"
}
```

Réponse `201` : `numero` (`COT-2026-000123`), lignes détaillées, `total`, `valide_jusqu_au`, `statut` = `EMISE`. Le client ne peut pas modifier la quantité après émission : il demande un remplacement (`RG-COT-08`).

**Initier un paiement** — `POST /paiements`

```json
{
  "cotation": "COT-2026-000123",
  "canal_paiement": "CANAL-EXEMPLE",
  "telephone_payeur": "+243000000000"
}
```

Réponse `202` : `paiement.id`, `statut` = `EN_ATTENTE`, `instruction` fournie par l'adaptateur. **Aucun bon n'est créé à ce stade.**

**Notification de paiement** — `POST /webhooks/paiements/{fournisseur}`

Le corps est conservé tel quel dans `paiement_evenement.payload_json`. La signature est vérifiée avant toute lecture métier. La réponse est `200` même si le paiement est déjà traité (rejeu), avec `resultat` = `DEJA_TRAITE`.

**Enregistrer un chargement** — `POST /chargements`

```json
{
  "bon": "BON-2026-000456",
  "code_controle": "A1B2C3D4",
  "poids_kg": 30000,
  "sacs": 600,
  "numero_scelle": "SC-EXEMPLE",
  "photo_document_id": "…",
  "horodatage_client": "2026-12-07T08:15:00Z",
  "operation_id": "…"
}
```

Réponse `201` : chargement, `commande.statut` = `CHARGE`, événement d'audit. Un second appel avec le même `operation_id` retourne la même réponse ; un second appel avec un autre `operation_id` est refusé par la contrainte d'unicité (`RG-CMD-05`).

**Synchroniser des opérations hors ligne** — `POST /synchronisations/operations`

```json
{
  "appareil": "…",
  "operations": [
    { "operation_id": "…", "type": "CHARGEMENT", "horodatage_client": "…", "payload": { } }
  ]
}
```

Réponse `207` avec un résultat par opération : `APPLIQUEE`, `DEJA_APPLIQUEE`, `REJETEE` avec motif. Aucune opération n'est perdue silencieusement.

### 6.4 Correspondance interfaces → API

| Interface | Endpoints principaux | Ce qui doit être vrai |
|---|---|---|
| **IF-01** Application client | `/sessions`, `/comptes`, `/produits`, `/prix`, `/cotations`, `/paiements`, `/commandes`, `/livraisons`, `/litiges` | Aucun prix sans identité ; aucun bon sans paiement confirmé. |
| **IF-02** Web client | Mêmes endpoints + `/exports` | Parcours identique, densité d'écran différente. |
| **IF-03** Application chauffeur | `/courses`, `/chargements`, `/livraisons`, `/synchronisations/operations` | Fonctionne hors ligne ; opérations idempotentes. |
| **IF-04** Portail transporteur | `/transporteurs`, `/courses/disponibles`, `/courses/{id}/acceptation` | Aucune course sans homologation valide. |
| **IF-05** Console de chargement | `/verifications/bon`, `/chargements` | Vérification locale possible ; usage unique. |
| **IF-06** Back-office PPC | `/prix`, `/baremes`, `/parametres`, `/paiements`, `/litiges`, `/indicateurs` | Publication et décision réservées aux permissions dédiées. |
| **IF-07** Console dépôt | `/commandes/{numero}`, `/chargements` | Le dépôt est un point de retrait, jamais un vendeur parallèle. |
| **IF-08** Console d'exploitation | `/sante/*`, `/parametres`, journaux | Aucune donnée métier modifiable sans trace. |
| **IF-09** Console des canaux | `/canaux/*`, `/modeles-message`, `/indicateurs` | Modèles approuvés, routage configurable, bac à sable. |
| **IF-10** WhatsApp, Telegram, SMS, USSD | `/canaux/{canal}/messages` | Même moteur de session, mêmes règles, même dossier. |
| **IF-11** E-mail transactionnel | `/canaux/email/*` | Cotation, lien signé, bon et reçu ; aucune règle propre. |

---

## 7. Règles métier et implémentation

### 7.1 Machines à états

```mermaid
stateDiagram-v2
    [*] --> EMISE : cotation créée
    EMISE --> PAYEE : paiement confirmé
    EMISE --> EXPIREE : échéance atteinte
    EMISE --> REMPLACEE : nouvelle version
    EMISE --> ANNULEE : demande client ou PPC
    PAYEE --> [*] : bon émis
```

```mermaid
stateDiagram-v2
    [*] --> INITIE : ordre créé
    INITIE --> EN_ATTENTE : envoyé au fournisseur
    EN_ATTENTE --> CONFIRME : notification authentifiée
    EN_ATTENTE --> REFUSE : refus du fournisseur
    EN_ATTENTE --> A_VERIFIER : délai dépassé
    A_VERIFIER --> CONFIRME : rapprochement humain
    A_VERIFIER --> REFUSE : décision humaine
    CONFIRME --> REMBOURSE : remboursement total
    CONFIRME --> REMBOURSE_PARTIEL : remboursement partiel
```

```mermaid
stateDiagram-v2
    [*] --> EMIS : paiement confirmé
    EMIS --> CHARGE : chargement validé
    EMIS --> EXPIRE : non chargé dans le délai
    EMIS --> ANNULE : décision PPC avec remboursement
    CHARGE --> CLOTURE : livraison constatée
    CHARGE --> LITIGE : écart ou scellé rompu
    LITIGE --> CLOTURE : décision PPC
```

**Règles de transition.** Une transition interdite renvoie `409 CONFLIT_ETAT`, jamais un succès silencieux. Chaque transition écrit un `evenement_audit` dans la même transaction. Aucun état n'est modifiable par une requête directe en base : les scripts d'exploitation passent par le service.

### 7.2 Numérotation

Format retenu, lisible au téléphone (document 05 §3.2) : `COT-2026-000123`, `BON-2026-000456`, `LIT-2026-000012`, `CMD-2026-000789` pour la course.

Implémentation atomique dans la transaction :

```sql
INSERT INTO compteur (annee, type, valeur)
VALUES (:annee, :type, LAST_INSERT_ID(1))
ON DUPLICATE KEY UPDATE valeur = LAST_INSERT_ID(valeur + 1);

SELECT LAST_INSERT_ID() AS valeur;
```

La clé primaire `(annee, type)` garantit qu'aucun numéro n'est réutilisé, même en cas de concurrence. Le numéro est attribué **dans la transaction qui crée l'objet** : un échec libère le numéro, il ne crée pas de trou visible côté client.

### 7.3 Calcul du barème

La formule est celle de l'annexe A1 :

$$\text{Coût}_{transport} = \left( CF_{axe} + CTK_{axe} \times D_{axe} \times P_{tonnes} \right) \times K_{saison} \times K_{detour}$$

**Implémentation sans flottant.** Les coefficients sont stockés en entiers :

| Donnée | Stockage | Exemple de test (valeurs fictives, jamais publiées) |
|---|---|---|
| `cout_fixe` | unités mineures | `100000` |
| `frais_annexes` | unités mineures | `0` (dans cet exemple) |
| `cout_tonne_km_milli` | unités mineures × 1 000 | `250000` |
| `distance_km` | entier | `300` |
| `poids_kg` | entier | `30000` |
| `coefficient_saison` | base 10 000 | `10000` = 1,00 |
| `coefficient_detour` | base 10 000 | `11000` = 1,10 |

Le calcul se fait en entiers, avec un seul arrondi à la fin :

1. `variable = arrondi( cout_tonne_km_milli × distance_km × poids_kg / 1 000 000 )`
2. `base = cout_fixe + variable + frais_annexes`
3. `total = arrondi( base × coefficient_saison × coefficient_detour / 100 000 000 )`

Avec les valeurs de l'exemple, la partie variable vaut 2 250 000 unités mineures, la base 2 350 000 et le total 2 585 000 après application du détour. Ce résultat est un **cas de test**, pas un tarif.

Les valeurs de l'exemple servent aux tests unitaires ; **elles ne constituent pas un tarif PPC**. Le prix réel vient de la table `ligne_bareme`, publiée par un utilisateur porteur de `bareme.publier`.

**Contrôles obligatoires** :

- une ligne de barème absente pour l'axe et l'engin demandés produit un refus explicite, jamais un prix par défaut ;
- le barème appliqué est conservé sur la cotation (`bareme_id`) et sur le bon (`empreinte`) : un recalcul ultérieur ne change pas le prix payé (`RG-TAR-02`, `RG-TAR-07`) ;
- un coefficient de saison en vigueur à la date de cotation est figé dans la cotation, pas recalculé à l'affichage ;
- une dérogation tarifaire exige `tarif.deroger`, un motif et une date de fin (`RG-TAR-08`).

### 7.4 Arrondis et devise

- Devise de référence unique, paramétrée ; aucun taux de change implicite dans le code.
- Règle d'arrondi paramétrée (`arrondi_mode` : demi-supérieur par défaut, `arrondi_pas` en unités mineures).
- Le total est calculé à partir des lignes arrondies, jamais l'inverse : le client doit pouvoir additionner ce qu'il voit.
- Un écart d'un centime entre le total et la somme des lignes est un défaut bloquant en recette (`RG-COT-03`).

### 7.5 Idempotence, transactions et concurrence

| Opération | Verrou | Contrainte | Résultat attendu |
|---|---|---|---|
| Créer un paiement | `SELECT ... FOR UPDATE` sur la cotation | `paiement.cle_idempotence` unique | Un seul paiement par clé ; une cotation ne peut pas être payée deux fois par le même ordre. |
| Confirmer un paiement | `FOR UPDATE` sur `paiement` | `(fournisseur, evenement_externe_id)` unique | Un rejeu ne crée ni second paiement ni seconde provision. |
| Émettre le bon | `FOR UPDATE` sur la cotation | `commande.cotation_id` unique | Un seul bon, même sous concurrence. |
| Provisionner le transport | `FOR UPDATE` sur `paiement` | `provision_transport.cle_idempotence` unique | Une seule provision, un seul règlement. |
| Charger un bon | `FOR UPDATE` sur `commande` | `chargement.commande_id` unique | Un seul chargement ; le second est refusé. |
| Constater une livraison | `FOR UPDATE` sur `arret` | `livraison.arret_id` unique | Un seul constat ; une correction est un nouvel événement. |
| Synchroniser hors ligne | Aucune écriture directe | `(appareil_id, operation_id)` unique | `DEJA_APPLIQUEE` retourné, jamais une erreur opaque. |

**Règle de transaction.** Une transaction ne contient aucun appel réseau. L'appel à l'intégrateur de paiement se fait **avant** la transaction de confirmation, ou après elle via la boîte d'envoi. Un paiement confirmé et un bon émis sont toujours dans la même transaction locale.

### 7.6 RBAC et permissions

Les **permissions** sont des constantes de code, citées dans les routes. Les **rôles** sont des données, attribuées par PPC. Aucun nom de rôle n'est codé en dur (document 08, §4).

| Permission | Ce qu'elle autorise | Rôles cibles à valider avec PPC |
|---|---|---|
| `catalogue.lire` | Voir produits et prix autorisés | Client, agent, administrateur |
| `catalogue.gerer` | Créer ou retirer un produit | Administration PPC |
| `prix.publier` | Publier une grille de prix | Administration PPC — **distincte** du contrôle financier |
| `bareme.publier` | Publier un barème | Administration PPC |
| `tarif.deroger` | Dérogation nominative et datée | Direction commerciale PPC |
| `transporteur.instruire` | Examiner un dossier | Administration PPC |
| `transporteur.homologuer` | Prononcer ou révoquer | Administration PPC |
| `paiement.rapprocher` | Rapprocher un paiement | Contrôle financier |
| `paiement.rattacher` | Rattacher un paiement sans cotation | Contrôle financier |
| `paiement.rembourser` | Déclencher un remboursement | Contrôle financier, avec double validation au-delà du seuil (`RG-PAY-12`) |
| `provision.valider` | Libérer une provision | Contrôle financier |
| `litige.instruire` | Instruire un dossier | Administration PPC |
| `litige.trancher` | Décider | Administration PPC |
| `chargement.enregistrer` | Enregistrer un chargement | Agent d'expédition |
| `livraison.constater` | Constater une livraison | Client ou agent mandaté |
| `configuration.ecrire` | Modifier un paramètre | Exploitation APIX, avec trace |
| `audit.lire` | Consulter le journal | Audit interne PPC |
| `export.produire` | Exporter des données | Administration et contrôle financier |

**Application.** L'autorisation est vérifiée **côté API** sur chaque route, même si le bouton est masqué. Un refus est journalisé avec l'identité, la permission demandée et l'objet. Le contrôleur ne décide jamais de l'autorisation : le middleware le fait avant lui.

### 7.7 Journal d'audit

- Écriture en ajout seul, dans la même transaction que l'action métier.
- Chaque entrée contient : acteur (type et identifiant), action, objet, valeurs utiles, horodatage, empreinte précédente, empreinte courante.
- L'empreinte est calculée sur le contenu canonique de l'entrée et l'empreinte précédente (`MD-07`).
- Le journal n'est jamais modifiable par l'API ; seule une lecture filtrée est exposée.
- Un contrôle quotidien vérifie la continuité de la chaîne et alerte en cas de rupture.

### 7.8 Signature et vérification du bon

- Paire de clés **Ed25519** générée hors ligne ; clé privée en coffre, clé publique publiée par l'API et mise en cache par les consoles.
- Contenu signé : identifiant, numéro, titulaire, produit, quantité, poids, option, prix total, zone, version (`RG-CMD-03`).
- QR : identifiant, version, empreinte, signature. La console vérifie **hors ligne** avec la clé publique.
- Le code de contrôle à huit caractères est dérivé du numéro et de l'empreinte, jamais de l'identifiant seul : il sert de secours lisible en cas de scanner hors service.
- Rotation de clé : deux clés publiques valides pendant la durée de vie maximale d'un bon ; un bon signé avec l'ancienne clé reste vérifiable.
- La vérification hors ligne ne remplace pas le contrôle serveur : le chargement est enregistré localement puis synchronisé, et un doublon détecté à la synchronisation est traité comme une anomalie bloquante (document 03 §6.3).

### 7.9 Tolérances et litiges

| Paramètre | Règle | Valeur |
|---|---|---|
| Tolérance de poids ou de sacs | `RG-CHG-03`, `RG-POD-04` | `[À VALIDER PPC]` — 1 % ou 2 sacs proposé, jamais codé |
| Délai de déclaration d'un litige | `RG-LIT-02` | 48 heures proposées |
| Délai de recours | `RG-LIT-08` | 15 jours proposés |
| Seuil de double validation d'une libération | `RG-PAY-12` | `[À VALIDER PPC]` |
| Délai de règlement du transporteur | `Q-02` | **inconnu à ce jour** — ne jamais annoncer un délai en réunion |

Le calcul de l'écart est fait une seule fois, dans le service de preuve, et conservé. L'ouverture d'un litige est un **événement**, pas un champ modifié : la livraison d'origine reste intacte, le litige la référence.

---

## 8. Intégrations externes

### 8.1 Principe : un port, un adaptateur, un mock

Chaque intégration est décrite par une interface interne (port), implémentée par un adaptateur réel et par un mock utilisable en développement. Aucun module métier n'importe un adaptateur concret.

```ts
// integrations/paiement/port.ts
export interface PaymentProviderPort {
  initier(ordre: OrdrePaiement): Promise<InstructionPaiement>;
  verifierSignature(entetes: Record<string, string>, corps: Buffer): boolean;
  lireEvenement(corps: Buffer): EvenementPaiement;
  rembourser(demande: DemandeRemboursement): Promise<ResultatRemboursement>;
}

// integrations/sap/port.ts — lecture seule
export interface ErpCataloguePort {
  lireProduits(): Promise<ProduitErp[]>;
  lirePrix(dateEffet: Date): Promise<PrixErp[]>;
}

// integrations/apix/port.ts
export interface CertificationPort {
  certifier(demande: DemandeCertification): Promise<ResultatCertification>;
  verifier(reference: string): Promise<StatutCertification>;
}
```

### 8.2 Tableau des intégrations

| Intégration | Sens | Critique | Contrat attendu | Question | Comportement si indisponible |
|---|---|---|---|---|---|
| Intégrateur de paiement fourni par PPC | Les deux | Oui | **Flexpaie pour le pilote** ; nom, mode d'appel, notification signée, remboursement, frais | `Q-68`, `Q-69` | Paiement `EN_ATTENTE`, aucun bon émis, alerte à l'exploitant. |
| APIX — certification CIMA | Sortant | Oui | Format, délai, garanties | `T-01` à `T-03` | File d'attente, statut `CERTIFICATION_EN_COURS`, aucune validation sans réponse. |
| SAP ECC — catalogue et prix | Entrant | Élevé | Mode d'échange, mandant de test, fréquence | `Q-62`, `Q-63` | Dernière grille publiée conservée ; aucune écriture dans SAP. |
| Banque — encaissement et règlements | Les deux | Oui | Format de fichier ou API, référence | `Q-53` | Rapprochement manuel, règlement suspendu. |
| Passerelle SMS | Sortant | Élevé | Compte, expéditeur, coût | `Q-60`, `Q-61` | Repli WhatsApp ou notification in-app. |
| WhatsApp Business | Les deux | Moyen | Compte marchand, gabarits | `Q-56` | Repli SMS ; session mise en attente. |
| Telegram | Les deux | Faible | Bot, jeton | — | Aucun impact sur les autres canaux. |
| USSD | Les deux | Élevé | Passerelle, encaissement | `Q-69` | Encaissement prévu, à démontrer ; sinon canal consultatif. |
| E-mail | Sortant | Moyen | Domaine, réputation | — | Nouvelle tentative, trace visible. |
| Stockage objet | Les deux | Oui | Bucket, clés, rétention | — | Refus d'enregistrer une preuve sans stockage : jamais de perte silencieuse. |

### 8.3 Modes dégradés

| Panne | Ce que voit le client | Ce que voit PPC | Ce qui est interdit |
|---|---|---|---|
| Intégrateur de paiement indisponible | « Paiement en attente, vous serez notifié » | File `A_VERIFIER` | Émettre un bon sur promesse. |
| Notification tardive | Statut mis à jour à la réception | Événement horodaté et rapproché | Créer un second bon. |
| SAP indisponible | Dernier prix publié, avec date | Alerte de fraîcheur | Inventer un prix. |
| Passerelle SMS indisponible | Notification dans l'application | Échec visible | Marquer le message comme envoyé. |
| Stockage de preuve indisponible | « Réessayez, votre saisie est conservée localement » | Alerte | Valider un chargement sans photo. |

### 8.4 Sécurité des webhooks

- Vérification de signature **avant** lecture du corps métier, avec le secret du fournisseur.
- Fenêtre temporelle bornée ; un événement trop ancien est rejeté et journalisé.
- Conservation du payload brut et de son empreinte.
- Réponse `200` sur un événement déjà traité, pour éviter les relances infinies.
- Aucun webhook ne déclenche directement une écriture métier : il crée un `paiement_evenement`, puis le service de paiement décide.
- En développement, la signature est vérifiée avec un secret de test ; le mock ne doit jamais être activé en production (contrôle au démarrage).

---

## 9. Canaux conversationnels et textuels

### 9.1 Un moteur de session, cinq adaptateurs

Le parcours est identique partout : **identifier → choisir le produit → quantité → option → zone → cotation → paiement → bon**. Seuls le rendu et le découpage en messages changent.

```mermaid
flowchart LR
    IN["Message entrant<br/>WhatsApp, Telegram,<br/>SMS, USSD, e-mail"] --> ADP["Adaptateur<br/>normalise en intention"]
    ADP --> SES["Moteur de session<br/>états et intentions"]
    SES --> SVC["Services métier<br/>cotation, paiement, bon"]
    SVC --> REN["Rendu par canal<br/>texte, menu, e-mail"]
    REN --> OUT["Message sortant"]
```

- `session_canal` conserve l'état, le compte associé et le contexte utile.
- Un adaptateur ne contient **aucune règle de prix, de statut ou de paiement** : il traduit, il ne décide pas.
- Une session expire après une durée paramétrée ; un message hors session propose de reprendre au début.
- Le même dossier est retrouvable par son numéro, quel que soit le canal.

### 9.2 Contraintes par canal

| Canal | Entrée | Sortie | Contrainte structurante | Parité MVP |
|---|---|---|---|---|
| WhatsApp Business | Message texte, boutons | Texte, gabarits approuvés | Gabarits à faire approuver avant mise en service | Cotation, paiement, bon |
| Telegram | Message texte, boutons | Texte, clavier | Aucun compte marchand à négocier | Cotation, paiement, bon |
| SMS | Mots-clés `COT`, `PAY`, `BON`, `ETAT` | Texte court, code de retrait | Coût par message ; pas de pièce jointe | Cotation, paiement, bon |
| USSD | Menus numérotés | Texte de session | Session courte ; pas d'internet | Cotation, paiement, bon (encaissement prévu, `Q-69`) |
| E-mail | Lien signé | HTML et PDF | Asynchrone ; pas de conversation | Cotation, lien de paiement, bon, reçu |

### 9.3 Règle de parité

Un scénario de recette est joué sur **chaque canal** avec les mêmes données : cotation, paiement confirmé, bon. Un canal qui ne peut pas payer n'est pas déclaré « MVP complet » : il reste consultatif et le MVP n'est pas annoncé terminé (document 05 §3.3, `Q-61`).

---

## 10. Sécurité et données personnelles

| Sujet | Mesure | Réf. |
|---|---|---|
| Code à usage unique | Haché en base, 5 minutes, 3 tentatives, limitation par téléphone et par IP | `RG-KYC-01` |
| Jetons | Accès 15 minutes, rafraîchissement 30 jours, révocation en base, rotation à chaque usage | `ENF-SECU-01` |
| Mots de passe internes | `argon2id`, jamais en clair, jamais dans les logs | `P-09` |
| Permissions | Vérification côté API, refus par défaut, journalisation | `P-09` |
| Données personnelles | Minimisation : téléphone comme clé d'usage, e-mail facultatif, pas de pièce d'identité dans les logs | `ENF-CONF-01` |
| Documents | Stockage objet privé, URL signée courte, empreinte SHA-256, accès par permission | `MD-06` |
| Transport | HTTPS obligatoire, HSTS, cookies de session internes `Secure` et `SameSite` | `ENF-CONF-01` |
| Journal | Aucune donnée sensible dans `valeurs_json` ; identifiants et références seulement | `P-06` |
| Sauvegarde | Quotidienne, chiffrée, restauration testée tous les mois | `ENF-DISP-01` |
| Secrets | Variables d'environnement, jamais dans le dépôt ; rotation documentée | `P-09` |

**Conservation.** Les durées de conservation des pièces, preuves et journaux sont à fixer avec PPC (`ENF-SECU-02` propose 10 ans pour l'audit). Le code applique une durée paramétrée, jamais une constante.

**Limitation de débit.** Les endpoints publics (`/sessions/otp`, `/comptes`) sont limités par téléphone, par IP et par fenêtre. Un dépassement renvoie `429` avec un délai d'attente, jamais une erreur technique.

---

## 11. Hors-ligne et synchronisation

### 11.1 Ce qui fonctionne hors ligne

| Parcours | Capacité | Durée cible | Réf. |
|---|---|---|---|
| Chauffeur : feuille de route | Complète | 72 heures | `ENF-OFFL-01` |
| Chauffeur : livraison, photo, signature | Complète | 72 heures | `RG-POD-07` |
| Agent d'expédition : vérifier et charger | Complète | 12 heures | `RG-CHG-06` |
| Client : consulter une commande chargée | Lecture seule | Illimitée | Document 03 §7.1 |
| Client : créer et payer | Non — réseau requis | — | — |

### 11.2 Contrat de synchronisation

- Chaque opération locale porte un `operation_id` UUID généré par l'appareil et un horodatage local.
- L'envoi est un lot ordonné ; le serveur répond un résultat par opération, jamais un échec global muet.
- Le serveur conserve l'horodatage local **et** ajoute son propre horodatage (`RG-CHG-06`).
- Une opération déjà connue retourne `DEJA_APPLIQUEE` avec le résultat d'origine.
- Un conflit de propriété (deux appareils, deux chargements) est rejeté et remonté comme anomalie bloquante : le serveur ne choisit pas arbitrairement.

### 11.3 Règles de résolution

| Donnée | Règle | Motif |
|---|---|---|
| Mouvement d'argent | Le serveur fait foi ; un doublon est rejeté | Aucune tolérance sur les montants (`P-04`). |
| Preuve de livraison | Premier arrivé au serveur fait foi ; les suivants sont conservés comme preuves concurrentes | Toute tentative supplémentaire est une information. |
| Position | Fusion sans conflit | Les points ne se contredisent pas. |
| Statut de course | Le serveur fait foi | Évite les allers-retours d'état. |
| Référentiel | Version serveur ; rechargement obligatoire si obsolète | Un barème périmé ne doit jamais s'appliquer. |

### 11.4 Protocole de recette hors ligne

1. Charger la feuille de route, passer l'appareil en mode avion.
2. Enregistrer un chargement et une livraison.
3. Redémarrer l'application : les opérations sont toujours présentes.
4. Rétablir le réseau : les opérations sont transmises une fois, dans l'ordre.
5. Rejouer le lot : aucune duplication.
6. Modifier l'horloge de l'appareil : l'écart est signalé, l'horodatage serveur reste la référence.

---

## 12. Environnements, industrialisation et exploitation

### 12.1 Environnements et lieu d'exécution

**Décision de travail : aucun build ni test n'est exécuté sur un poste local.** Le poste sert à éditer et à relire ; la compilation, les tests, les migrations et la construction d'image se font sur GitHub. **En revanche, l'hébergement de l'application commence en local**, via Docker Compose, avant tout hébergeur cloud.

| Environnement | Usage | Où il s'exécute | Données | Intégrations |
|---|---|---|---|---|
| **Codespaces (développement)** | Édition, tests unitaires rapides, reproduction d'un défaut | Machine GitHub (conteneur de développement) | Synthétiques `DEMO` | Mocks |
| **CI (GitHub Actions)** | Lint, typage, tests, migrations, image | Runner GitHub `ubuntu-latest` | Base MySQL éphémère | Mocks et fixtures |
| **Poste local (hébergement)** | Exécution de l'API et du worker pour la recette fonctionnelle | Docker Compose sur le poste | Synthétiques `DEMO` | Mocks |
| **Recette** | Validation métier et recette PPC | Hébergement local d'abord, puis environnement dédié | Jeu pilote synthétique | Bac à sable du fournisseur |
| **Production** | Pilote | Hébergement à choisir avant E12 | Réelles | Réelles |

> **Ce que GitHub ne fait pas.** GitHub exécute les builds et les déploiements ; il n'héberge pas l'application. **Décision du 07/12/2026 : l'hébergement est local pour commencer.** Le choix d'un hébergeur cloud (Azure Container Apps, Render, Railway ou équivalent) est reporté à E12 ; le pipeline produit déjà une image publiable dans GitHub Container Registry.

Variables validées au démarrage : `DATABASE_URL`, `JWT_SECRET`, `PAYMENT_PROVIDER`, `PAYMENT_WEBHOOK_SECRET`, `STORAGE_*`, `SMS_*`, `MAIL_*`, `PUBLIC_BASE_URL`, `ENV`. Un démarrage en production avec une valeur de démonstration échoue.

### 12.2 Tout exécuter et construire sur GitHub

#### Dépôt de code

Le dépôt actuel `fbb-ppc-apix` est **public** pour servir la présentation sur GitHub Pages. Y placer le code exposerait l'API, les schémas et les secrets de test. **Décision du 07/12/2026 : le code vit dans un dépôt privé distinct, `fbb-ppc-platform`.** Le dépôt de présentation reste inchangé ; son README renvoie vers ce plan, qui reste la référence fonctionnelle.

| Élément | Dépôt de présentation | Dépôt de code (recommandé) |
|---|---|---|
| Visibilité | Public | **Privé** |
| Contenu | Documents, wireframes, site publié | API, back-office, workflows, infrastructure |
| Build | Aucun | GitHub Actions |
| Secrets | Aucun | Environnements GitHub `recette` et `production` |

Si PPC impose un dépôt unique, le code peut rester dans `fbb-ppc-apix`, mais le dépôt devient public : cette décision doit être écrite et assumée.

#### Workflows

| Workflow | Déclencheur | Contenu | Statut requis |
|---|---|---|---|
| `ci.yml` | `pull_request`, `push` sur `main` | Lint, typage, tests unitaires, tests d'intégration avec MySQL, migrations à blanc, tests de contrat, build | Oui, bloquant |
| `verrou.yml` | Manuel | Régénère `package-lock.json` après ajout d'une dépendance et publie l'artefact | Non |
| `securite.yml` | `pull_request`, planification hebdomadaire | `npm audit`, CodeQL, contrôle des dépendances | Oui, bloquant sur vulnérabilité critique |
| `image.yml` | `push` sur `main`, étiquette | Image Docker poussée dans GitHub Container Registry, SBOM | Oui |
| `deploiement-recette.yml` | `workflow_run` de `ci.yml` réussi | Migration, déploiement recette, test de santé | Automatique |
| `deploiement-production.yml` | Manuel, environnement `production` | Migration, déploiement, test de santé, validation humaine | **Approbation obligatoire** |
| `e2e-nocturne.yml` | Planification quotidienne | Scénarios de bout en bout et parité des canaux | Non bloquant, alerte |

**Règles d'exécution :**

- Un seul job par étage ; `concurrency` annule les exécutions obsolètes sur une même branche.
- Permissions du jeton `GITHUB_TOKEN` limitées au strict nécessaire (`contents: read`, `packages: write` seulement pour l'image).
- Cache npm par empreinte de `package-lock.json` ; pas de cache de `node_modules` entre versions de Node.
- MySQL 8 fourni comme **conteneur de service** avec contrôle de santé ; base `apix_test` recréée à chaque job.
- Aucune dépendance à Docker Compose dans la CI : les services sont déclarés dans le workflow.
- Le stockage objet est simulé par un adaptateur de test ; un test de contrat MinIO tourne une fois par nuit, pas à chaque pull request.
- Les migrations sont jouées sur une base vide **et** sur une base chargée avec le jeu `DEMO`. Un échec bloque la fusion.
- Les rapports de tests, la spécification OpenAPI et le SBOM sont publiés en artefacts.

#### Secrets et environnements

| Secret ou variable | Portée | Contenu |
|---|---|---|
| `DATABASE_URL` | Environnement | Chaîne de connexion de l'environnement, jamais dans le dépôt. |
| `JWT_SECRET` | Environnement | Généré par environnement, rotation documentée. |
| `PAYMENT_PROVIDER` | Environnement | Nom de l'adaptateur, pas une clé. |
| `PAYMENT_WEBHOOK_SECRET` | Environnement | Secret fourni par l'intégrateur, distinct en recette et en production. |
| `STORAGE_*` | Environnement | Bucket, région, clés. |
| `SMS_*`, `MAIL_*` | Environnement | Comptes de test en recette, comptes réels en production. |
| `PUBLIC_BASE_URL` | Environnement | URL de l'environnement. |

- Les secrets de production sont stockés dans l'environnement GitHub `production`, avec approbation obligatoire **lorsque le plan GitHub le permet** ; ils ne sont jamais lisibles depuis une pull request.
- Les workflows de pull request n'ont accès à aucun secret de production.
- Un secret compromis est révoqué et remplacé, jamais réutilisé.

#### Protection de branche

- Objectif : `main` protégée, pull request obligatoire, checks `ci` verts, historique linéaire, pas de force push.
- Les migrations et les changements de schéma exigent une revue supplémentaire.
- Un correctif urgent passe par une pull request, jamais par un push direct.

> **Constat du 07/12/2026.** Sur un dépôt **privé** avec le plan GitHub gratuit, la protection de branche et l'approbation obligatoire des déploiements sont refusées (`403` et `422`). Les environnements `recette` et `production` sont créés, mais sans règle d'approbation. Trois options, à trancher : passer le dépôt en GitHub Pro, rendre le dépôt public (déconseillé), ou tenir la discipline par procédure (pull request systématique, CI requise dans la revue). Tant que la protection n'est pas active, **aucun push direct sur `main` n'est autorisé par l'équipe**, même si GitHub ne l'empêche pas techniquement.

### 12.3 Déploiement

| Étape | Contenu | Où | Bloquant |
|---|---|---|---|
| `lint` | ESLint, Prettier | GitHub Actions | Oui |
| `typecheck` | TypeScript strict | GitHub Actions | Oui |
| `test:unit` | Services, calculs, machines à états | GitHub Actions | Oui |
| `test:integration` | API + MySQL de service, migrations à blanc | GitHub Actions | Oui |
| `test:contrat` | Adaptateurs avec fixtures fournies | GitHub Actions | Oui |
| `build` | Compilation et image | GitHub Actions | Oui |
| `image` | Publication dans GitHub Container Registry | GitHub Actions | Oui |
| `migrate:recette` | Migration sur la base de recette | Environnement `recette` | Oui avant déploiement |
| Déploiement recette | Automatique après `ci` vert | Environnement `recette` | — |
| Déploiement production | Manuel, après validation de recette | Environnement `production` | **Approbation si disponible** |

**Procédure de migration.** Sauvegarde, migration, vérification de santé, vérification d'un dossier témoin, puis réouverture. En cas d'échec : arrêt, restauration, analyse. Aucune migration destructive sans double validation. Le retour arrière se fait par l'image précédente, pas par une migration inverse improvisée.

### 12.4 Observabilité et alertes

| Indicateur | Seuil d'alerte | Action |
|---|---|---|
| Paiements en `EN_ATTENTE` depuis plus de 15 minutes | Plus de 5 | Vérifier l'intégrateur, contacter PPC. |
| Notifications de paiement rejetées | Plus de 1 par heure | Vérifier le secret et l'horloge. |
| Travaux en échec dans la boîte d'envoi | Plus de 10 | Rejouer après diagnostic ; trace visible. |
| Cotations expirées non purgées | Plus de 100 | Vérifier le worker. |
| Erreurs 500 | Plus de 1 % des requêtes sur 5 minutes | Incident. |
| Espace disque ou stockage objet | Plus de 80 % | Purge ou extension. |
| Chaîne d'audit rompue | 1 | Incident majeur, gel des écritures sensibles. |

Chaque alerte renvoie vers un runbook : paiement bloqué, webhook en échec, worker arrêté, restauration, incident de preuve.

---

## 13. Tests et Definition of Done

### 13.1 Pyramide de tests

| Niveau | Portée | Outils | Cible |
|---|---|---|---|
| Unitaire | Calcul du barème, arrondis, machines à états, numérotation, règles de plafond | Vitest ou Jest | 80 % sur `modules/*/service.ts` et `shared/` |
| Intégration | Routes, middlewares, transactions, contraintes uniques, migrations | Supertest + MySQL | Tous les endpoints du §6.2 |
| Contrat | Adaptateurs paiement, APIX, SAP, messages | Fixtures réelles ou mocks signés | Un test par message du contrat |
| Bout en bout | Parcours nominal et exceptions, par canal | API + consoles | Scénarios du §13.2 |
| Terrain | Hors-ligne, double usage, horloge | Appareils réels | Protocole du §11.4 |

**Pas d'objectif de couverture globale.** La couverture est mesurée là où une erreur coûte de l'argent ou une preuve : services de cotation, paiement, bon, chargement, livraison et calculs monétaires.

### 13.2 Scénarios critiques

| Scénario | Ce qui est vérifié | Réf. |
|---|---|---|
| Parcours nominal option B | Cotation, paiement, bon, chargement, livraison, reçu | J1 à J7 |
| Parcours option A | Aucune course, aucune provision, bon de sortie et mandataire | `RG-PAY-04`, `US-M3-06` |
| Paiement refusé | Aucun bon, cotation toujours payée possible, message clair | `RG-PAY-20` |
| Notification rejouée | Un seul paiement, un seul bon | `RG-PAY-02`, `RG-COT-06` |
| Notification tardive | Paiement confirmé, bon émis une fois, alerte | `RG-PAY-01` |
| Cotation expirée | Paiement refusé, stock libéré, nouvelle cotation exigée | `RG-COT-05` |
| Paiement sans cotation | File de rattrapage, décision humaine tracée | `RG-COT-07` |
| Bon présenté deux fois | Second usage refusé et journalisé | `RG-CMD-05` |
| Écart de poids hors tolérance | Litige ouvert, part contestée gelée | `RG-POD-04`, `RG-LIT-04` |
| Scellé rompu | Litige ouvert, preuve conservée | `RG-POD-05` |
| Hors ligne puis reconnexion | Aucune perte, aucun doublon | `RG-CHG-06`, `RG-POD-07` |
| Parité des canaux | Même dossier, même statut sur cinq canaux | Document 05 §3.3 |
| Publication de prix sans permission | Refus API, journalisé | `prix.publier` |
| Transporteur sans assurance | Affectation refusée | `RG-TRP-03` |

### 13.3 Definition of Done

Une tâche n'est terminée que si :

1. le code est revu et les références `RG-` / `US-` sont citées dans le service ;
2. les tests unitaires et d'intégration passent, y compris les cas de rejeu ;
3. la migration est versionnée et testée sur base vide et sur copie de recette ;
4. l'endpoint est décrit dans OpenAPI et le contrat est à jour ;
5. les permissions sont déclarées, appliquées et testées (succès et refus) ;
6. les erreurs sont traduites en message lisible, sans code technique ;
7. l'action produit un événement d'audit ;
8. les paramètres sont dans `parametre`, aucune valeur métier en dur ;
9. le mode dégradé est documenté et testé ;
10. la démonstration est faite sur le jeu `DEMO` et la documentation utilisateur mise à jour.

### 13.4 Definition of Ready

Avant d'écrire la première ligne de code métier, les éléments suivants doivent être réunis. Ils conditionnent le démarrage, pas la poursuite.

| Élément | Pourquoi il est requis | Statut au 07/12/2026 |
|---|---|---|
| Plan de développement validé et tracé sur les douleurs | Évite de construire hors périmètre | **Fait** — ce document |
| Wireframes et inventaire des interfaces | Chaque écran doit trouver son endpoint | **Fait** — document 05 et `assets/wireframes` |
| Dépôt de code dédié, privé, avec `main` protégée | Le dépôt de présentation est public | **Fait** — `fbb-ppc-platform` créé le 07/12/2026 |
| Workflow `ci.yml` vert sur un squelette | Aucun build local ; la CI est le seul juge | **Fait** — premier passage vert le 07/12/2026 |
| Environnements GitHub `recette` et `production` | Séparer les secrets et les approbations | **Partiel** — environnements créés, approbation indisponible sur dépôt privé Free |
| `Q-51` durée de validité d'une cotation | Bloque l'expiration des cotations | **Réponse rapportée** — 48 heures, à paramétrer |
| `Q-55` annuaire des agents PPC | Bloque l'authentification interne cible | **Réponse rapportée** — OpenID Connect / SSO ; métadonnées à obtenir |
| `Q-68` intégrateur de paiement | Bloque tout paiement réel | **Réponse rapportée** — Flexpaie pour le pilote ; spécification à obtenir |
| `Q-69` encaissement USSD et SMS | Bloque la complétude du MVP | **Réponse rapportée** — oui, à démontrer techniquement |
| Contrats APIX et SAP, ou mocks approuvés | Évite de deviner un format | **Partiel** — SAP en service web/API (`Q-62`) ; contrat et mandant de test à obtenir |
| Hébergement local retenu | GitHub construit l'image mais n'héberge pas | **Fait** — Docker Compose, décision du 07/12/2026 |
| Validation du périmètre pilote par PPC | Porte de sortie E0 | **Non bloquant** — validation verbale, à formaliser plus tard |

**Verdict de démarrage.** E0 à E12 (noyau) sont livrés : le MVP est **complet sous réserves**. Aucun flux financier réel ne démarre avant réception de la spécification Flexpaie (`Q-68`), et l'ouverture réelle des canaux SMS et USSD reste conditionnée à la démonstration d'encaissement (`Q-69`).

**État au 07/12/2026.** E0 (socle, CI, migrations), E1 (comptes, OTP, sessions JWT, RBAC, KYC, plafonds, audit chaîné), E2 (produits, prix versionnés, zones, axes, engins, barèmes, paramètres, canaux de paiement), E3 (cotation, calcul du transport en entiers, numérotation atomique, réservation, expiration, remplacement, PDF), E4 (paiement idempotent, webhook signé, provision transport, remboursement, rattrapage), E5 (bon de commande idempotent, signature Ed25519, QR, code de contrôle, mandataire, annulation, expiration, PDF), E6 (documents de preuve, chargement unique, livraison client, litige automatique, synchronisation hors ligne), E7 (transporteurs, pièces et homologation, véhicules, chauffeurs, courses, acceptation/refus, positions) et E8 (ouverture des litiges par le client, le transporteur ou PPC, délai de déclaration, gel de la provision de transport, décision motivée avec montants retenu et libéré, recours borné à quinze jours, audit) et E9 (moteur de parcours unique, rattachement vérifié des identités de canal, grammaire SMS/USSD, cinq adaptateurs WhatsApp, Telegram, SMS, USSD et e-mail, parcours USSD borné à quatre écrans, boîte d'envoi rejouable, notification du bon émis et des décisions de litige, test de parité des cinq canaux) et E10 (recherche transversale qui suit les liens, dossier de vente complet, file d'exceptions avec la permission attendue, indicateurs de pilotage calculés depuis la base, export des ventes en CSV, console des canaux et page statique de back-office sans étape de build) et E11 (reçu certifié émis dans la transaction du bon avec empreinte et signature vérifiables, historique client filtrable et cloisonné par compte, export tableur horodaté et empreinté, page publique de vérification sans donnée personnelle) et E12 (jeu pilote refusant toute valeur non validée par PPC, relevé de charge en lecture avec seuil de 800 ms au 95e centile, sauvegarde horodatée avec empreinte et restauration refusée si le fichier a été modifié, état de supervision sans donnée sensible, runbooks de supervision, de sauvegarde et d'incident, 17 scénarios de recette et support de formation par rôle) sont livrés dans `fbb-ppc-platform` et fusionnés sur `main` (PR #14, commit `42c19f0`, CI `47936101819` verte). Le back-office a ensuite reçu ses **actions d'écriture** — décision de litige, rattachement d'un paiement, homologation d'un transporteur — dans la PR #15 (commit `cefa797`, CI `48082717631` verte), toujours en appelant les endpoints métier existants. Le MVP est donc **complet sous réserves** : paiement réel Flexpaie bloqué par `Q-68`, encaissement espèces/virement au-delà du seuil à spécifier, stockage des preuves local en attendant MinIO/S3, score transporteur à pondérer avec PPC, comptes marchands WhatsApp, bot Telegram et passerelle SMS/USSD à ouvrir côté fournisseurs, délai de règlement transporteur non fixé (`Q-02`), mandant SAP de test manquant (`Q-63`). Le suivi détaillé est tenu dans `ETAT.md` à la racine du dépôt de code ; les modalités d'exploitation (fréquence de sauvegarde, alerte, métriques) restent à arbitrer avec PPC.

---

## 14. Plan de livraison

Les durées sont **indicatives** et servent à ordonner, pas à promettre. Elles reprennent l'ordre de grandeur du dossier (3 semaines de cadrage, 3 de conception, 10 à 12 de MVP, 4 de pilote) et doivent être replanifiées après réception des dépendances.

| Étape | Contenu | Durée indicative | Porte de sortie | Douleurs couvertes |
|---|---|---|---|---|
| **E0 — Socle et décisions** | Dépôt, environnements, CI, conventions, ADR, contrats d'API, mise à jour du document 03 | 1 à 2 semaines | Un endpoint de santé déployé en recette ; migrations et CI vertes ; décisions `Q-55`, `Q-68`, `Q-51` obtenues ou contournées par un paramètre. | Toutes (socle) |
| **E1 — Comptes, accès, audit** | OTP, sessions, RBAC, KYC, plafonds, journal d'audit | 2 à 3 semaines | Un agent PPC autorisé se connecte ; un client non vérifié est plafonné ; un refus de permission est journalisé. | DOU-01, DOU-13 |
| **E2 — Référentiels** | Produits, prix versionnés, zones, axes, barèmes, paramètres, canaux et plafonds | 2 semaines | Un prix publié avec `prix.publier` est visible ; un barème sans valeur par défaut bloque le calcul. | DOU-02, DOU-08, DOU-10, DOU-14 |
| **E3 — Cotation** | Calcul ciment et transport, numérotation, réservation, expiration, PDF | 2 semaines | Le total égale les lignes ; une cotation expirée n'est pas payable. | DOU-02, DOU-03, DOU-14 |
| **E4 — Paiement** | Initiation, webhooks, confirmation, provision, rattrapage, remboursement, cash, virement | 3 semaines | Un paiement référencé produit une provision ; un rejeu ne double rien ; un paiement sans cotation part en revue. | DOU-03, DOU-08, DOU-11 |
| **E5 — Bon** | Émission idempotente, numérotation, signature, QR, mandataire, annulation | 2 semaines | Un paiement confirmé produit un seul bon, vérifiable hors ligne, à usage unique. | DOU-03, DOU-04, DOU-12 |
| **E6 — Exécution et preuve** | Chargement, livraison, photos, scellés, tolérances, litige automatique | 3 semaines | Un bon chargé ne peut pas l'être deux fois ; un écart hors tolérance ouvre un litige. | DOU-05, DOU-06 |
| **E7 — Transporteurs et courses** | Homologation, véhicules, affectation, acceptation, positions | 2 à 3 semaines | Aucune course sans homologation et assurance valides ; une course non acceptée passe en arbitrage. | DOU-06, DOU-09 |
| **E8 — Litiges** | Ouverture, instruction, décision, recours, gel de la part contestée | 2 semaines | Une décision libère ou retient la part contestée, avec trace. | DOU-05 |
| **E9 — Canaux** | Moteur de session, cinq adaptateurs, boîte d'envoi, parité | 3 à 4 semaines | Le scénario cotation-paiement-bon passe sur chaque canal ; `Q-69` confirmée et démontrée. | DOU-07, DOU-11 |
| **E10 — Back-office et pilotage** | Dossiers, paiements non rapprochés, catalogue, transporteurs, litiges, tableau de bord, console des canaux | 3 semaines | PPC traite une exception de bout en bout sans accès direct à la base. | DOU-01, DOU-08, DOU-09, DOU-10, DOU-13 |
| **E11 — Historique et reçus** | Historique, reçu vérifiable, exports | 1 à 2 semaines | Le client retrouve une commande par son numéro et télécharge un reçu intègre. | DOU-06, DOU-12 |
| **E12 — Pilote** | Jeu pilote, charge, sauvegarde, supervision, formation, recette | 4 semaines | Les scénarios du §13.2 passent sur le périmètre pilote ; PPC confirme les critères de passage. | Toutes |

**Chemin critique.** `Q-68` (spécification Flexpaie) bloque E4 et E9. `Q-69` (démonstration de l'encaissement USSD/SMS) bloque la clôture d'E9. `Q-63` (mandant SAP de test) bloque la recette E2 ; `Q-62` est orienté service web/API. `Q-55` (métadonnées OpenID Connect) bloque E1 pour l'annuaire des agents. `Q-51` est répondue à 48 heures et reste un paramètre. Aucune de ces réponses ne doit être remplacée par une valeur inventée.

**Hypothèse d'équipe à confirmer.** Deux développeurs back-end, un développeur front-end, un testeur et un product owner à temps partiel. Cette hypothèse sert au séquencement ; elle n'est pas une proposition commerciale.

---

## 15. Backlog détaillé

Chaque tâche indique les fichiers principaux, la règle de référence et le critère de sortie. Les identifiants `Ex-yy` sont stables et peuvent être suivis dans l'outil de gestion de projet.

### E0 — Socle technique

| ID | Tâche | Fichiers | Réf. | Critère de sortie |
|---|---|---|---|---|
| E0-01 | Initialiser le projet Node.js et TypeScript, lint et formatage | `package.json`, `tsconfig.json`, `.nvmrc` | RC-07 | `npm run lint` et `npm run typecheck` passent **dans la CI**. |
| E0-02 | MySQL 8 et stockage simulé dans la CI | `.github/workflows/ci.yml`, `tests/contrat/stockage` | RC-07 | Le job d'intégration démarre un service MySQL sain ; aucun Docker Compose requis. |
| E0-03 | Validation de la configuration au démarrage | `src/config/env.ts` | RC-03 | Un démarrage sans secret échoue avec un message clair. |
| E0-04 | Application Express, corrélation, erreurs, santé | `src/app.ts`, `src/server.ts` | P-10 | `/sante/vivant` répond ; chaque réponse porte un identifiant de corrélation. |
| E0-05 | Sequelize, migrations, conventions | `db/migrations`, `src/config/database.ts` | MD-01 à MD-11 | Migration initiale jouée sur base vide **et** sur base `DEMO`. |
| E0-06 | Workflow `ci.yml` : lint, typecheck, tests, migration à blanc, build | `.github/workflows/ci.yml` | RC-09 | Les checks sont requis sur `main` ; une branche cassée est refusée. |
| E0-07 | Squelette OpenAPI et schémas zod | `src/shared/schemas`, `openapi.yaml` | §6 | La spécification est générée, publiée en artefact et versionnée. |
| E0-08 | ADR monolithe modulaire et mise à jour du document 03 | `docs/adr/001-monolithe.md` | RC-07 | Le document 03 ne recommande plus NestJS/PostgreSQL sans mention de l'arbitrage. |
| E0-09 | Conteneur de développement GitHub Codespaces | `.devcontainer/devcontainer.json` | §12.1 | Un Codespace démarre avec Node, MySQL et les extensions utiles, sans installation manuelle. |
| E0-10 | Protection de branche, environnements et secrets | réglages GitHub | §12.2 | Environnements `recette` et `production` créés ; protection de branche activée si le plan le permet, sinon discipline de pull request documentée. |

### E1 — Comptes, accès et audit

| ID | Tâche | Fichiers | Réf. | Critère de sortie |
|---|---|---|---|---|
| E1-01 | Modèles compte, utilisateur, vérification, plafond | `modules/comptes/modeles.ts` | RG-KYC-02 | Les trois profils et les plafonds sont créables. |
| E1-02 | OTP : envoi, hachage, expiration, tentatives, limitation | `modules/comptes/service-otp.ts` | RG-KYC-01 | Un code expiré ou 4e essai est refusé. |
| E1-03 | Sessions JWT et rafraîchissement | `modules/comptes/service-session.ts` | ENF-SECU-01 | Un jeton révoqué est inutilisable. |
| E1-04 | RBAC : permissions constantes, rôles en base, middleware | `shared/permissions.ts`, `middleware/autorisation.ts` | §7.6 | Un refus est journalisé et testé. |
| E1-05 | Journal d'audit chaîné | `modules/audit/service.ts` | MD-07 | Une altération de ligne rompt la chaîne et alerte. |
| E1-06 | Téléversement KYC et instruction | `modules/comptes/service-kyc.ts` | RG-KYC-04 | Un rejet exige un motif ; une validation est tracée. |
| E1-07 | Plafonds par profil et palier | `modules/comptes/service-plafond.ts` | RG-KYC-03, RG-PAY-19 | Un dépassement est bloqué avec message et action. |
| E1-08 | Tests de compte et de permission | `tests/unit/comptes`, `tests/integration/comptes` | §13.2 | Succès et refus couverts. |

### E2 — Référentiels

| ID | Tâche | Fichiers | Réf. | Critère de sortie |
|---|---|---|---|---|
| E2-01 | Produits et prix versionnés | `modules/referentiels/service-prix.ts` | US-M2-03 | Une nouvelle publication crée une version, jamais une mise à jour. |
| E2-02 | Zones, axes et points de chargement | `modules/referentiels/service-zones.ts` | US-M6-02, US-M11-05 | Une zone sans axe est refusée. |
| E2-03 | Barèmes, lignes et coefficients de saison | `modules/referentiels/service-bareme.ts` | RG-TAR-01 à RG-TAR-05 | Une ligne manquante bloque le calcul. |
| E2-04 | Paramètres métier | `modules/referentiels/service-parametre.ts` | P-05 | Une clé sans valeur n'a pas de valeur par défaut en production. |
| E2-05 | Canaux de paiement et plafonds | `modules/referentiels/service-canaux.ts` | RG-PAY-13, annexe A3 | Un canal inactif n'est jamais proposé. |
| E2-06 | Lecture SAP derrière un port | `integrations/sap/*` | Q-62, Q-63 | Le mock permet le développement ; aucune écriture SAP. |
| E2-07 | Seeds de référence et de démonstration | `db/seeders/*` | RC-04 | Les seeds de production échouent si PPC n'a pas fourni les valeurs. |

### E3 — Cotation

| ID | Tâche | Fichiers | Réf. | Critère de sortie |
|---|---|---|---|---|
| E3-01 | Calcul du prix ciment | `modules/cotation/service-prix.ts` | RG-COT-03 | Le prix dépend du profil, de la zone et de la date. |
| E3-02 | Calcul du transport en entiers | `modules/cotation/service-transport.ts` | RG-TAR-03 | Le résultat est reproductible et sans flottant. |
| E3-03 | Création, numérotation, réservation | `modules/cotation/service.ts` | RG-COT-02 | Le numéro est unique et la réservation créée dans la même transaction. |
| E3-04 | Expiration et libération | `modules/cotation/service-expiration.ts` | RG-COT-05 | Une cotation expirée n'est plus payable. |
| E3-05 | Remplacement et version | `modules/cotation/service-remplacement.ts` | RG-COT-08 | L'ancienne reste consultable et marquée remplacée. |
| E3-06 | PDF de cotation | `modules/cotation/pdf.ts` | US-M3-02 | Le PDF reprend numéro, date, validité et lignes. |
| E3-07 | API client et tests | `modules/cotation/routes.ts` | US-M3-01 | Aucun prix pour un compte non identifié. |

### E4 — Paiement

| ID | Tâche | Fichiers | Réf. | Critère de sortie |
|---|---|---|---|---|
| E4-01 | Modèle et états du paiement | `modules/paiement/modeles.ts` | RG-PAY-01 | Les transitions interdites renvoient `409`. |
| E4-02 | Initiation via le port de paiement | `modules/paiement/service-initiation.ts` | RG-COT-04 | Sans cotation valide, aucun ordre n'est généré. |
| E4-03 | Webhook signé et journal d'événements | `modules/paiement/service-webhook.ts` | RG-PAY-02 | Un rejeu ne crée pas de second événement. |
| E4-04 | Confirmation et provision | `modules/paiement/service-confirmation.ts` | RG-PAY-04 | La provision n'existe que si l'offre comprend le transport. |
| E4-05 | Rattrapage sans cotation | `modules/paiement/service-rattrapage.ts` | RG-COT-07 | La décision est humaine, motivée et tracée. |
| E4-06 | Remboursement total et partiel | `modules/paiement/service-remboursement.ts` | RG-PAY-07 à RG-PAY-09 | Le remboursement suit le moyen d'origine si possible. |
| E4-07 | Routage des canaux et plafonds | `modules/paiement/service-routage.ts` | RG-PAY-14, RG-PAY-15 | Un canal incapable d'encaisser le montant n'est pas proposé. |
| E4-08 | Espèces via agent | `modules/paiement/service-especes.ts` | RG-PAY-11 | La référence de dépôt est unique et rapprochée. |
| E4-09 | Virement au-delà du seuil | `modules/paiement/service-virement.ts` | RG-PAY-17 | Le rapprochement est humain et bloquant. |
| E4-10 | Tests de rejeu, de refus et de notification tardive | `tests/integration/paiement` | §13.2 | Les trois scénarios passent. |
| E4-11 | Adaptateur Flexpaie et tests de contrat | `integrations/paiement/flexpaie.ts` | `Q-68` | Dès réception de la spécification : initiation, notification signée, remboursement testés sur le mandant. |

### E5 — Bon de commande

| ID | Tâche | Fichiers | Réf. | Critère de sortie |
|---|---|---|---|---|
| E5-01 | Émission idempotente | `modules/bon/service-emission.ts` | RG-COT-06 | Une seule commande par cotation. |
| E5-02 | Numérotation et code de contrôle | `modules/bon/service-numero.ts` | RG-CMD-02 | Le code est unique et lisible. |
| E5-03 | Signature Ed25519 et QR | `shared/signature.ts` | RG-CMD-03 | La signature se vérifie avec la clé publique. |
| E5-04 | Endpoint de vérification et cache des clés | `modules/bon/service-verification.ts` | RF-M3-04 | Une console hors ligne vérifie un bon valide. |
| E5-05 | Mandataire et code d'enlèvement | `modules/bon/service-mandataire.ts` | US-M3-06 | Le code est à usage unique et lié au mandataire. |
| E5-06 | Annulation et expiration | `modules/bon/service-annulation.ts` | RG-CMD-06, RG-CMD-07 | Aucune modification après paiement, seulement annulation tracée. |
| E5-07 | PDF et notification du bon | `modules/bon/pdf.ts` | US-M3-03 | Le bon porte les mentions obligatoires. |
| E5-08 | Tests de double émission et de double usage | `tests/integration/bon` | §13.2 | Les deux refus sont vérifiés. |

### E6 — Chargement, livraison et preuve

| ID | Tâche | Fichiers | Réf. | Critère de sortie |
|---|---|---|---|---|
| E6-01 | Contrôle du bon et chargement | `modules/execution/service-chargement.ts` | RG-CHG-01, RG-CHG-04 | Un bon expiré ou déjà chargé est refusé. |
| E6-02 | Photos, documents et empreintes | `modules/execution/service-document.ts` | MD-06, RG-CHG-05 | Aucun chargement sans photo ni ticket de pesée. |
| E6-03 | Clôture du bon et événement | `modules/execution/service-cloture.ts` | RG-CMD-05 | La clôture est irréversible et tracée. |
| E6-04 | Constat de livraison | `modules/execution/service-livraison.ts` | RG-POD-01 à RG-POD-03 | Le client seul constate ; la position absente est signalée. |
| E6-05 | Tolérance et litige automatique | `modules/execution/service-ecart.ts` | RG-POD-04, RG-POD-05 | Un écart hors tolérance ouvre un litige. |
| E6-06 | Synchronisation hors ligne | `modules/execution/service-synchro.ts` | RG-CHG-06, RG-POD-07 | Aucune perte, aucun doublon. |
| E6-07 | Tests de double usage et de mode avion | `tests/e2e/terrain` | §11.4 | Le protocole complet passe. |

### E7 — Transporteurs et courses

| ID | Tâche | Fichiers | Réf. | Critère de sortie |
|---|---|---|---|---|
| E7-01 | Transporteur, documents, homologation | `modules/transporteurs/service-homologation.ts` | RG-TRP-01 à RG-TRP-05 | Une pièce expirée bloque l'affectation. |
| E7-02 | Véhicules et compatibilité engin | `modules/transporteurs/service-vehicule.ts` | RG-AFF-02 | Un engin incompatible n'est pas proposé. |
| E7-03 | Création de course et affectation | `modules/transporteurs/service-affectation.ts` | RG-AFF-03, RG-AFF-04 | Sans acceptation, la course passe en arbitrage. |
| E7-04 | Acceptation et refus | `modules/transporteurs/service-reponse.ts` | RG-AFF-05 | Le désistement est tracé. |
| E7-05 | Chauffeur et feuille de route | `modules/transporteurs/service-chauffeur.ts` | US-M10-03 | La feuille de route est disponible hors ligne. |
| E7-06 | Positions par lot | `modules/execution/service-position.ts` | US-M7-01 | Les points sont ajoutés sans conflit. |
| E7-07 | Tests d'homologation et de compatibilité | `tests/integration/transporteurs` | §13.2 | Les refus sont vérifiés. |

### E8 — Litiges

| ID | Tâche | Fichiers | Réf. | Critère de sortie |
|---|---|---|---|---|
| E8-01 | Ouverture et numérotation | `modules/litiges/service-ouverture.ts` | RG-LIT-01, RG-LIT-03 | Trois parties peuvent déclarer. |
| E8-02 | Gel de la part contestée | `modules/litiges/service-gel.ts` | RG-LIT-04 | Seule la part contestée est gelée. |
| E8-03 | Instruction et décision | `modules/litiges/service-decision.ts` | RG-LIT-05, RG-LIT-06 | La décision porte sens, montants et motif. |
| E8-04 | Recours | `modules/litiges/service-recours.ts` | RG-LIT-08 | Le recours est borné dans le temps. |
| E8-05 | Notifications aux parties | `modules/litiges/service-notification.ts` | RG-LIT-07 | Chaque partie est notifiée sur son canal. |
| E8-06 | Tests de gel et de libération | `tests/integration/litiges` | §13.2 | Le solde de la course est correct. |

### E9 — Canaux

| ID | Tâche | Fichiers | Réf. | Critère de sortie |
|---|---|---|---|---|
| E9-01 | Moteur de session et intentions | `modules/canaux/service-session.ts` | IF-10 | Le parcours est identique quel que soit le canal. |
| E9-02 | Adaptateur WhatsApp | `integrations/messages/whatsapp.ts` | US-M7-05 | Les gabarits approuvés sont utilisés. |
| E9-03 | Adaptateur Telegram | `integrations/messages/telegram.ts` | US-M7-05 | Le bot répond et crée un dossier. |
| E9-04 | Adaptateur SMS | `integrations/messages/sms.ts` | US-M7-04 | `COT`, `PAY`, `BON`, `ETAT` fonctionnent. |
| E9-05 | Adaptateur USSD | `integrations/messages/ussd.ts` | US-M7-04 | Les menus numérotés aboutissent au bon. |
| E9-06 | Adaptateur e-mail | `integrations/messages/email.ts` | IF-11 | Cotation, lien signé, bon et reçu. |
| E9-07 | Boîte d'envoi, reprises et traces | `modules/canaux/service-envoi.ts` | P-04 | Un échec est visible et rejoué. |
| E9-08 | Tests de parité | `tests/e2e/canaux` | §9.3 | Le même scénario passe sur cinq canaux. |

### E10 — Back-office et pilotage

| ID | Tâche | Fichiers | Réf. | Critère de sortie |
|---|---|---|---|---|
| E10-01 | Coque, authentification et permissions | `web/backoffice` | §7.6 | Un rôle sans permission ne voit pas l'action et est refusé par l'API. |
| E10-02 | Recherche et dossier de vente | `web/backoffice/dossiers` | US-M11-03 | Une vente est retrouvée par numéro de cotation, bon ou litige. |
| E10-03 | Paiements non rapprochés et rattachement | `web/backoffice/paiements` | US-M3-04 | La décision est motivée et tracée. |
| E10-04 | Catalogue, prix et barèmes | `web/backoffice/referentiels` | US-M11-02 | La publication est réservée à la permission. |
| E10-05 | Transporteurs et homologation | `web/backoffice/transporteurs` | US-M11-01 | Les pièces et échéances sont visibles. |
| E10-06 | Litiges | `web/backoffice/litiges` | US-M11-04 | La décision produit un mouvement financier tracé. |
| E10-07 | Tableau de bord et exports | `web/backoffice/pilotage` | US-M11-03 | Les indicateurs sont calculés depuis la base. |
| E10-08 | Console des canaux | `web/backoffice/canaux` | IF-09 | Modèles, routage et bac à sable sont utilisables. |

### E11 — Historique et reçus

| ID | Tâche | Fichiers | Réf. | Critère de sortie |
|---|---|---|---|---|
| E11-01 | Historique client filtrable | `modules/pilotage/service-historique.ts` | US-M9-01 | Seules les commandes du compte sont visibles. |
| E11-02 | Reçu vérifiable | `modules/pilotage/service-recu.ts` | US-M9-02 | Le reçu porte un numéro et une empreinte vérifiable. |
| E11-03 | Exports tableur et PDF | `modules/pilotage/service-export.ts` | WCL-02 | L'export est horodaté et signé. |
| E11-04 | Page publique de vérification | `web/verification` | US-M9-02 | Aucune donnée personnelle n'est exposée. |

### E12 — Pilote et exploitation

| ID | Tâche | Fichiers | Réf. | Critère de sortie |
|---|---|---|---|---|
| E12-01 | Jeu de données pilote validé par PPC | base de recette | RC-04 | Un axe, un produit, des prix réels publiés par PPC. |
| E12-02 | Test de charge léger | `tests/charge` | ENF-PERF-01 | 95 % des lectures sous 800 ms sur le jeu pilote. |
| E12-03 | Sauvegarde et restauration testées | runbook | ENF-DISP-01 | Une restauration complète est chronométrée et réussie. |
| E12-04 | Supervision et alertes | `src/config/logger.ts`, tableau de bord | §12.3 | Chaque alerte a un runbook. |
| E12-05 | Formation et manuels | documentation | — | Les agents PPC traitent une exception sans développeur. |
| E12-06 | Recette de bout en bout | `tests/e2e/pilote` | §13.2 | Les scénarios passent sur le périmètre pilote. |
| E12-07 | Runbooks d'incident | `docs/runbooks` | §12.3 | Paiement bloqué, webhook, worker, preuve. |

---

## 16. Risques de réalisation

| Réf. | Risque | Signal d'alerte | Parade |
|---|---|---|---|
| RR-01 | Le contrat de l'intégrateur de paiement arrive après le début du développement. | Aucune spécification à la fin d'E2. | Développer derrière le port avec un mock ; ne pas figer le modèle de paiement sur un fournisseur. |
| RR-02 | L'encaissement depuis USSD et SMS n'est pas démontré. | `Q-69` annoncée oui mais sans preuve technique. | Exiger une démonstration avant la clôture E9 ; sinon canaux consultatifs, MVP non déclaré complet. |
| RR-03 | L'accès SAP de test n'est pas disponible. | `Q-63` sans réponse à E2. | Travailler avec la dernière grille publiée et un import manuel contrôlé ; aucune écriture SAP. |
| RR-04 | Le périmètre grossit en cours de route (groupage, score, IA). | Nouvelle demande sans `DOU` ni décision. | Appliquer RC-01 et RC-10 ; passage par le comité produit. |
| RR-05 | Le hors ligne est traité comme un « plus » en fin de projet. | Absence de tests en mode avion avant E6. | Protocole du §11.4 joué dès E6, sur appareil réel. |
| RR-06 | Les plafonds opérateurs changent ou sont mal saisis. | Refus de paiement sur des montants courants. | Table `canal_paiement`, contrôle à la saisie, alerte si un canal n'a pas été revu depuis 90 jours. |
| RR-07 | Les preuves sont perdues ou altérées. | Empreinte absente, stockage indisponible. | Refus d'enregistrer sans stockage, empreinte obligatoire, sauvegarde testée. |
| RR-08 | L'équipe code des règles non validées « pour avancer ». | Constante métier dans le code, test qui fige une valeur inventée. | RC-02 et RC-03 en revue ; test de démarrage production. |
| RR-09 | Le back-office contourne les règles du terrain. | Création manuelle de bon, prix saisi sans dérogation. | Aucun endpoint de création directe de bon ; dérogation nominative et datée. |
| RR-10 | La performance se dégrade avec les photos et les positions. | Temps de réponse supérieur à 800 ms sur l'historique. | Compression avant envoi, pagination, index, archivage des positions anciennes. |

---

## 17. Décisions bloquantes

### 17.1 Réponses rapportées le 07/12/2026

Ces réponses ont été rapportées par le porteur, d'après les échanges avec PPC. Elles ne sont pas encore signées : le plan les traite comme des paramètres par défaut et des orientations.

| Question | Réponse rapportée | Ce qui reste à obtenir | Effet |
|---|---|---|---|
| **Q-02** Règlement des transporteurs | Configurable, **72 heures par défaut** | Moyen, ordonnateur, avances et retenues | Paramètre `reglement.delai_heures` |
| **Q-51** Validité d'une cotation | **48 heures** | Confirmation écrite | Paramètre `cotation.validite_heures` |
| **Q-55** Annuaire des agents | **OpenID Connect / SSO** | Métadonnées et règles de rôle | Adaptateur OIDC, comptes locaux en attendant |
| **Q-62** Mode d'échange SAP | **Service web / API** | Contrat d'échange | Port `ErpCataloguePort` en lecture |
| **Q-63** Mandant SAP de test | Non communiqué | Accès et données de test | Bloque la recette E2 |
| **Q-68** Intégrateur de paiement | **Flexpaie pour le pilote** | Spécification, notification, mandant de test, frais | Adaptateur Flexpaie derrière le port |
| **Q-69** Encaissement USSD/SMS | **Oui, prévu** | Mécanisme et démonstration | E9 complet si démontré |

> **Provenance.** Réponses du 07/12/2026, non signées par PPC. Toute réponse écrite ultérieure prévaut sur ce tableau.

| Question | Ce qu'elle bloque | Contournement temporaire autorisé | Ce qui est interdit |
|---|---|---|---|
| **Q-51** Durée de validité d'une cotation | E3, calcul d'expiration | Paramètre `cotation.validite_heures` saisi en recette | Une durée codée en dur. |
| **Q-52** Traitement d'un virement sans cotation | E4, file de rattrapage | File de revue manuelle, aucune affectation automatique | Rattacher sur simple montant. |
| **Q-55** Annuaire des agents PPC | E1, authentification interne | Comptes locaux avec `argon2`, rôles en base | Supposer un Active Directory ou un fournisseur. |
| **Q-56** Périmètre WhatsApp | E9 | Parcours complet derrière un drapeau de fonctionnalité | Livrer un canal à moitié et le déclarer complet. |
| **Q-58** Multi-portefeuilles | E4 | Paiement unique uniquement | Fractionner pour contourner un plafond. |
| **Q-59** Compte marchand business | E4 | Virement au-delà du plafond | Promettre un plafond supérieur sans contrat. |
| **Q-61** Ordre des canaux | E9, planning | Construire le moteur puis les adaptateurs dans l'ordre du dossier | Retirer un canal du MVP sans décision. |
| **Q-62** Mode d'échange SAP | E2 | Import de grille contrôlé, mock | Deviner un IDoc ou un service web. |
| **Q-63** Mandant SAP de test | E2, recette | Jeu de recette synthétique | Recetter sur la production. |
| **Q-64** Export des comptes Digiciment | Reprise des identités | Création manuelle des comptes pilotes | Inventer un historique. |
| **Q-68** Intégrateur de paiement | E4, E9 | Mock derrière le port | Appeler un opérateur en direct. |
| **Q-69** Encaissement USSD et SMS | Clôture d'E9 | Canaux consultatifs | Déclarer le MVP complet. |
| **Q-02** Délai de règlement du transporteur | E4, E8 | Provision sans échéance annoncée | Annoncer « sous 24 h » ou tout autre délai. |

---

## 18. Indicateurs du pilote

Les définitions et la valeur de départ sont arrêtées avec PPC avant le pilote. Aucun résultat n'est annoncé sans méthode de calcul écrite.

| Indicateur | Définition | Source | Seuil de décision |
|---|---|---|---|
| Part des transactions numériques | Commandes APIX sur le total de l'axe pilote | `commande`, `paiement` | À fixer avec PPC ; la base de 10 à 20 % est documentée, pas une cible. |
| Commandes sans intervention | Dossiers sans action manuelle PPC | `evenement_audit` | À fixer ; mesurer d'abord la situation actuelle. |
| Paiements rapprochés | Paiements confirmés rattachés à une cotation | `paiement` | Plus de 95 % en régime nominal. |
| Abandons cotation vers paiement | Cotations émises non payées | `cotation` | À suivre ; un pic signale un problème de canal ou de prix. |
| Livraisons avec preuve complète | Livraisons avec photo, poids, scellé, constat | `livraison`, `document` | 100 % des livraisons du pilote. |
| Exceptions traitées | Dossiers en revue et durée de traitement | `litige`, `rattrapage_paiement` | Durée à réduire par rapport à la mesure initiale. |
| Doublons et pertes | Bons réutilisés, opérations perdues | `evenement_audit`, `synchro_operation` | Zéro toléré. |

---

## 19. Références du dossier

- [Note de cadrage](01-note-de-cadrage.md) — douleurs, parcours, risques, jalons J1 à J7.
- [Spécifications fonctionnelles](02-specifications-fonctionnelles.md) — récits `US-`, exigences `RF-`, priorités MVP/V1/V2.
- [Architecture technique](03-architecture-technique.md) — principes `P-`, modèle de données `MD-`, intégrations, hors-ligne.
- [Présentation du MVP et des interfaces](05-presentation-mvp-interfaces.md) — interfaces `IF-`, écrans, parité des canaux.
- [Note de positionnement](06-note-de-positionnement.md) — vente, automatisation, preuve, limitation du périmètre.
- [Règles de gestion](../annexes/regles-de-gestion.md) — règles `RG-` opposables.
- [Questions ouvertes PPC](../annexes/questions-ouvertes-ppc.md) — questions `Q-`.
- [Plafonds des canaux de paiement](../annexes/plafonds-canaux-paiement.md) — annexe A3.
- [Parité des canaux](../annexes/parite-des-canaux.md) — annexe A4.
- [Reprise Digiciment et SAP](../annexes/reprise-digiciment-sap.md) — annexe A5.
