NOVA — PROTOTYPE DE DÉPART
===========================

Ce dossier est une première base fonctionnelle de NOVA, conçue pour être utilisée depuis un téléphone Android.

CE QUI FONCTIONNE DÉJÀ
- Interface mobile en français.
- Création et suppression d'histoires.
- Création et suppression de personnages.
- Journal de conversation par histoire.
- Mémoire manuelle : souvenirs généraux ou liés à une histoire, classés par type et importance.
- Affichage des souvenirs associés à une histoire lors de son ouverture.
- Sauvegarde locale automatique dans le navigateur.
- Export et import des données en JSON.
- Mise en cache PWA pour une utilisation hors connexion après installation initiale.

CE QUI N'EST PAS ENCORE INTÉGRÉ
- Aucune intelligence artificielle ne génère encore les réponses.
- Aucune génération d'image locale n'est intégrée.
- La mémoire narrative automatique (extraction des faits, résumés, relations et chronologie) reste à développer.
- Les souvenirs de cette version doivent être ajoutés manuellement ; aucune IA ne les extrait encore des messages.
- Ce prototype est une application web installable (PWA), PAS encore un APK Android natif.

POUR L'OUVRIR
Une PWA doit être publiée sur un hébergement HTTPS pour que Chrome puisse l'installer et activer le service worker.
Sur Android, ouvrir le lien dans Chrome puis menu ⋮ > Installer l'application ou Ajouter à l'écran d'accueil.

PROCHAINE ÉTAPE TECHNIQUE
1. Héberger ce prototype depuis un dépôt GitHub.
2. Tester l'interface et les sauvegardes sur le Samsung.
3. Développer le moteur narratif Android local avec llama.cpp et un modèle GGUF adapté à la mémoire disponible.
4. Ajouter une base Room structurée pour personnages, relations, événements et résumés.
5. Évaluer un moteur de génération d'images local compatible avec le téléphone.

IMPORTANT — MODÈLES IA
Plus de 20 Go de stockage libre est utile, mais le stockage seul ne garantit pas les performances.
Il faudra mesurer la mémoire vive disponible, la vitesse et la chauffe du téléphone avant de choisir les modèles. Un modèle de génération d'images local peut être lent et gourmand.
