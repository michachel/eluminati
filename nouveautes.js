// Nouveautés d'Élu'minati, telles qu'affichées aux élus (tuile « Nouveautés »).
// À compléter à chaque version, en mots simples : ce que ça change pour l'élu, pas comment c'est fait.
// Le détail technique reste dans NOUVEAUTES.txt.
window.NOUVEAUTES = [
  { v: "3.24", date: "29 décembre 2026", titre: "Renommer une rue", points: [
    "Flyers : les administrateurs peuvent renommer une rue dans Réglages › Rues et lotissements, avec le lien « Renommer » sous son nom.",
    "Le nouveau nom s'affiche partout, suivi du nom d'origine entre parenthèses, par exemple « Rue Jean Jaurès (Rue des Cerisiers) ». La rue reste au même endroit sur la carte.",
    "Pour revenir au nom d'origine, videz la case et validez."
  ]},
  { v: "3.23", date: "24 décembre 2026", titre: "Se voir sur la carte pendant la tournée", points: [
    "Dans Flyers, pendant une campagne en cours, le bouton « Partager ma position » montre aux autres élus où vous êtes sur la carte.",
    "Vous voyez aussi ceux qui partagent : un point à la couleur de leur groupe, avec leur prénom.",
    "Le partage s'arrête quand vous appuyez sur « Arrêter », à la fin de la campagne, ou tout seul au bout de 3 heures. Rien n'est gardé après la tournée.",
    "L'écran reste allumé pendant le partage : le téléphone ne donne plus sa position quand il est en veille."
  ]},
  { v: "3.22.1", date: "22 décembre 2026", titre: "Animations en boucle", points: [
    "Les blasons et bandeaux animés de la signature tournent maintenant en boucle, sans s'arrêter."
  ]},
  { v: "3.22", date: "22 décembre 2026", titre: "Les battues", points: [
    "Nouvelle tuile Battues : les jours de battue à Cépet et à Villematier, avec l'état du jour (battue ou pas aujourd'hui).",
    "Les « Admin Battues » ajoutent une date, la passent en possible ou annulée, ajoutent une remarque, directement depuis le téléphone.",
    "Ils téléchargent ensuite battues.json pour mettre à jour le site de la mairie : plus besoin de la macro Excel."
  ]},
  { v: "3.21", date: "19 décembre 2026", titre: "Signatures de fêtes", points: [
    "Signature : choisissez un bandeau « Joyeuses fêtes » ou « Meilleurs vœux 2027 », un petit dessin animé à droite de votre signature.",
    "Le site www.cepet.fr peut être ajouté à la signature.",
    "Blason Noël refait : le père Noël passe en traîneau au-dessus du blason, le bonhomme de neige reste.",
    "Nouveaux boutons « Télécharger en image » et « Télécharger en GIF animé » : la signature en un seul fichier, à glisser où vous voulez."
  ]},
  { v: "3.20", date: "16 décembre 2026", titre: "Un blason Tirelire", points: [
    "Signature : nouveau blason Tirelire, un cochon rose avale des pièces d'or et sautille de joie à chacune."
  ]},
  { v: "3.19", date: "13 décembre 2026", titre: "Un bandeau aux couleurs de la saison", points: [
    "Le haut de l'appli change de couleurs et de petit décor selon la période : Noël (guirlande et neige), hiver, printemps, été et automne.",
    "Vous préférez le bandeau habituel ? Roue dentée › Apparence › Bandeau de saison › Désactivé."
  ]},
  { v: "3.18", date: "13 décembre 2026", titre: "Prochain événement toujours visible", points: [
    "La grande tuile « Prochain événement » montre l'événement à venir, sinon celui qui est en cours (« Événement en cours »), sinon « Pas d'événement prévu pour le moment ».",
    "Elle ne disparaît plus de l'accueil au bout de quelques secondes.",
    "Grand rangement du code de l'appli, pour qu'elle reste facile à faire évoluer. Rien ne change dans son utilisation."
  ]},
  { v: "3.17", date: "13 décembre 2026", titre: "Accueil rangé, Journal pour tous", points: [
    "Nouvelle tuile « Backoffice » : le site de la mairie, IntraMuros et le panneau lumineux sont rangés dedans. On voit leurs trois icônes sur la tuile.",
    "La tuile « Journal » est maintenant visible par tous les élus : qui a fait quoi et quand dans l'appli.",
    "Annuaire : les administrateurs peuvent créer des listes directement dans l'appli (associations, prestataires…), sans passer par le fichier Word. Une liste peut être cachée aux élus de l'opposition.",
    "Mes objectifs : plus de bouton À faire / Tout. Les cartes terminées sont rangées en bas de chaque tableau, repliées.",
    "Pour les administrateurs : une tuile « Administration » regroupe la gestion des élus et tous les réglages de l'appli. La roue dentée ne garde que le thème et la déconnexion."
  ]},
  { v: "3.16", date: "11 décembre 2026", titre: "Découvrir l'appli dès le code", points: [
    "Avec le code donné par la mairie, on entre tout de suite dans l'appli et on peut l'utiliser pendant 3 jours.",
    "Un encadré rappelle de relier son compte Nextcloud avant la fin du délai : c'est ce qui garde l'accès ensuite, ouvre les documents et agendas, et redonne les droits d'administrateur à ceux qui en ont."
  ]},
  { v: "3.15", date: "11 décembre 2026", titre: "Un journal pour les administrateurs", points: [
    "Nouvelle tuile « Journal », réservée aux administrateurs : qui a fait quoi et quand, dans toute l'appli (permanences, élus et accès, salle des fêtes, campagnes de flyers, annuaire, affichage, réglages), avec un filtre par appli.",
    "Les actions sur les permanences sont gardées un mois, le reste six mois."
  ]},
  { v: "3.14", date: "11 décembre 2026", titre: "Prévenu quand vous êtes de permanence", points: [
    "Quand un administrateur vous inscrit sur une permanence, l'appli vous prévient à l'ouverture : « Vous êtes de permanence le samedi … », avec un bouton pour l'ajouter à votre agenda.",
    "La tuile Permanences porte une pastille « Nouveau » tant que vous n'avez pas vu cette affectation."
  ]},
  { v: "3.13", date: "11 décembre 2026", titre: "Journal des permanences", points: [
    "Pour les administrateurs : en bas de la tuile Permanences, un journal indique qui a créé, modifié ou supprimé une permanence, changé les élus, ou réservé et libéré un rendez-vous, et quand.",
    "Le jour d'une permanence se choisit maintenant dans la liste des samedis libres.",
    "Les permanences passées, leurs rendez-vous et le journal sont effacés automatiquement au bout d'un mois."
  ]},
  { v: "3.12", date: "11 décembre 2026", titre: "Permanences : le calendrier du samedi", points: [
    "Un calendrier des samedis en haut de la tuile Permanences : chaque samedi reste en orange tant qu'aucune permanence avec un élu n'y est validée, puis passe en vert, avec les élus et les rendez-vous écrits dans la case.",
    "Les permanences ont toujours lieu le samedi de 9 h à 12 h, à la mairie : il suffit de choisir le samedi et les élus, une permanence à la fois.",
    "Pour les Admin Permanences : « Duo au hasard » tire deux élus parmi le maire et les adjoints (en priorité ceux qui en ont le moins), « Compléter au hasard » ajoute le second.",
    "Les rendez-vous s'ajoutent un par un avec leur heure et leur durée.",
    "La fenêtre « Quoi de neuf » se ferme d'un coup avec la croix en haut, sans tout faire défiler ; seules les nouveautés de la dernière version sont dépliées.",
    "Depuis une permanence, la flèche retour ramène au calendrier des permanences, et non plus à l'accueil."
  ]},
  { v: "3.11", date: "11 décembre 2026", titre: "Les permanences d'élus", points: [
    "Nouvelle tuile « Permanences » : les permanences à venir, avec les élus de permanence et, dans chacune, les rendez-vous libres ou réservés.",
    "Filtres « RDV libres » et « Les miennes » pour voir d'un coup d'œil ce qui reste à pourvoir et vos propres permanences.",
    "« Ajouter à mon agenda » enregistre une permanence dans l'agenda de votre téléphone, avec un rappel une heure avant.",
    "Les « Admin Permanences » créent les permanences (répétées chaque semaine si besoin), choisissent les élus et gèrent les rendez-vous. Les autres élus consultent."
  ]},
  { v: "3.10", date: "10 décembre 2026", titre: "Réserver la salle des fêtes depuis l'appli", points: [
    "Les élus « Admin Salle des fêtes » peuvent ajouter, modifier ou supprimer une réservation directement dans l'appli : touchez « + Nouvelle réservation », ou touchez une réservation pour la changer.",
    "C'est enregistré dans l'agenda Nextcloud de la mairie, avec votre propre compte. Les autres élus voient le planning sans pouvoir le modifier.",
    "Après une mise à jour, l'appli vous montre ce qui a changé depuis votre dernière visite.",
    "La tuile du prochain événement est encadrée, avec « Prochain événement » écrit en gros au-dessus de l'affiche entière.",
    "Dans le calendrier de la salle des fêtes, le nom de la réservation s'affiche directement dans chaque jour réservé."
  ]},
  { v: "3.9", date: "10 décembre 2026", titre: "Réorganiser : plus que le doigt", points: [
    "Les flèches ◀ ▶ disparaissent du mode « Réorganiser les tuiles » : gardez le doigt appuyé sur une tuile puis faites-la glisser."
  ]},
  { v: "3.8", date: "10 décembre 2026", titre: "L'A400M et un buteur toulousain", points: [
    "Signature : l'avion devient un A400M, son nom peint sur le fuselage, qui roule devant le blason de droite à gauche puis décolle.",
    "Rugby : un buteur en maillot cerclé rouge et noir, aux couleurs de Toulouse, passe la transformation, et le Bouclier de Brennus apparaît entre les poteaux."
  ]},
  { v: "3.7", date: "10 décembre 2026", titre: "Page Signature plus rapide", points: [
    "Les blasons à choisir sont maintenant des images fixes : la page s'ouvre et défile sans ramer. Le blason choisi s'anime dans l'aperçu."
  ]},
  { v: "3.6", date: "10 décembre 2026", titre: "Les tuiles se déplacent au doigt", points: [
    "Touchez « Réorganiser les tuiles », gardez le doigt appuyé sur une tuile puis faites-la glisser où vous voulez.",
    "Les mises à jour de l'appli arrivent maintenant tout de suite, sans attendre une dizaine de minutes."
  ]},
  { v: "3.5", date: "10 décembre 2026", titre: "Des blasons pour chaque saison", points: [
    "Noël : une guirlande qui clignote autour du blason et un bonhomme de neige.",
    "Automne : des feuilles qui tombent. Été : un crabe qui emporte le seau à côté du château de sable.",
    "Et aussi un avion cargo qui largue un colis en parachute, et un drop entre les poteaux de rugby."
  ]},
  { v: "3.4", date: "10 décembre 2026", titre: "Plus de blasons animés", points: [
    "Dans la tuile Signature, cinq nouveaux blasons : papillon sur la croix occitane, cigogne et son balluchon, flocons, feu d'artifice et reflet brillant.",
    "Touchez un blason pour voir son animation avant de copier la signature."
  ]},
  { v: "3.3", date: "10 décembre 2026", titre: "Un blason animé dans votre signature", points: [
    "Dans la tuile Signature, choisissez le blason : fixe, ou avec un pivert qui vient le piquer. D'autres animations viendront.",
    "L'animation passe trois fois puis s'arrête. Sur Outlook (ordinateur), seul le blason s'affiche."
  ]},
  { v: "3.2", date: "10 décembre 2026", titre: "Vos tuiles dans l'ordre que vous voulez", points: [
    "Sous les tuiles, « Réorganiser les tuiles » : déplacez-les avec les flèches ◀ ▶, puis « Terminé ». L'ordre est gardé sur votre téléphone seulement, chacun fait le sien. « Ordre par défaut » remet tout comme avant.",
    "La tuile du prochain événement descend d'un cran sur l'accueil.",
    "Des élus peuvent être administrateurs d'une seule partie : les Flyers (gérer les campagnes) ou l'Affichage (placer les panneaux sur la carte).",
    "Dans Affichage, l'administrateur a un bouton pour ouvrir directement le fichier Excel du planning dans Nextcloud."
  ]},
  { v: "3.1", date: "10 décembre 2026", titre: "Un vrai calendrier pour la salle des fêtes", points: [
    "La salle des fêtes s'affiche en calendrier du mois : les jours réservés sont colorés. Touchez un jour pour voir ses réservations.",
    "En dessous, la liste des prochaines réservations. Marche sur tous les téléphones, même hors connexion (dernières infos connues).",
    "FAQ et Affichage marchent aussi quand le dossier MAIRIE est rangé ailleurs dans votre Nextcloud."
  ]},
  { v: "3.0", date: "10 décembre 2026", titre: "Connexion plus sûre avec Nextcloud", points: [
    "Votre compte Nextcloud de la mairie devient votre identité dans Élu'minati.",
    "La première fois : tapez votre code (valable 3 jours, une seule fois), puis reliez Nextcloud. Ensuite votre téléphone est reconnu tout seul, sans code.",
    "Nouveau téléphone ? Touchez « Se connecter avec Nextcloud » sur l'écran de connexion.",
    "Si votre Nextcloud était déjà relié, vous n'avez rien à faire : votre téléphone est reconnu tout seul.",
    "Téléphone perdu : prévenez un administrateur, il le déconnecte à distance."
  ]},
  { v: "2.3", date: "9 décembre 2026", titre: "Les événements de Cépet sur l'accueil", points: [
    "Sur l'accueil, une grande tuile montre l'affiche du prochain événement publié sur IntraMuros.",
    "L'agenda des événements de la mairie est retiré : IntraMuros le remplace."
  ]},
  { v: "2.2", date: "9 décembre 2026", titre: "Objectifs, affichage et nouveaux raccourcis", points: [
    "Mes objectifs : les cartes sont rangées par espace, dans des blocs qu'on ouvre et qu'on ferme. Touchez une carte pour la lire en entier, puis « Modifier dans Nextcloud » pour la changer.",
    "Affichage sur Cépet : une flèche montre de quel côté se lit chaque panneau. Touchez le mois en haut pour sauter directement à un autre mois. La tuile s'ouvre toujours sur la semaine en cours.",
    "Nouvelles tuiles : Site de la mairie (avec l'administration Ametys), IntraMuros (administration et téléchargement de l'appli des habitants) et Panneau lumineux.",
    "Signature : choisissez sa couleur. Le bleu de Cépet est mis par défaut.",
    "Les agendas des agents ne sont plus affichés pour le moment."
  ]},
  { v: "2.1", date: "9 décembre 2026", titre: "Une carte de l'affichage plus claire", points: [
    "Le nom de l'affiche est écrit directement à côté de chaque panneau sur la carte.",
    "Choix de la semaine plus grand et plus simple : grosses flèches, et une frise de semaines à faire glisser. La semaine en cours est repérée par un point orange.",
    "La tuile « Congés agents » est retirée pour l'instant : un outil dédié viendra plus tard.",
    "Annuaire : quand une case contient deux personnes, chacune a maintenant sa propre fiche, avec son numéro."
  ]},
  { v: "2.0", date: "9 décembre 2026", titre: "La carte de l'affichage", points: [
    "Nouvelle tuile Affichage : une carte de Cépet avec les panneaux, et ce que chacun affiche.",
    "Passez d'une semaine à l'autre avec les flèches ou la frise pour voir l'affichage évoluer.",
    "Une seule tuile FAQ : les questions rapides et toutes les fiches « Comment fait-on… ? »."
  ]},
  { v: "1.9", date: "8 décembre 2026", titre: "Les aides se lisent dans l'appli", points: [
    "Touchez une aide : elle s'affiche directement, avec les étapes numérotées et les captures d'écran, sans ouvrir de fichier.",
    "Les fiches ont été réécrites pour être plus courtes et plus claires.",
    "Rangement par thème : Messagerie, Restauration scolaire, Enfance et jeunesse…"
  ]},
  { v: "1.8", date: "8 décembre 2026", titre: "Les nouveautés en un coup d'œil", points: [
    "Cette tuile « Nouveautés » : ce qui change dans l'appli, version après version.",
    "Aides : les fiches s'affichent de nouveau sur tous les ordinateurs."
  ]},
  { v: "1.7", date: "8 décembre 2026", titre: "Les aides « Comment fait-on… ? »", points: [
    "Nouvelle tuile Aides : les fiches pratiques de la mairie (menu de la cantine, plannings, messagerie…).",
    "On cherche un mot dans tout le texte des fiches, et on ouvre la fiche en un geste."
  ]},
  { v: "1.6", date: "8 décembre 2026", titre: "Votre Nextcloud relié", points: [
    "Reliez votre compte Nextcloud une fois pour toutes depuis la tuile Nextcloud.",
    "Nouvelle tuile « Mes objectifs » : les cartes Deck qui vous sont attribuées, avec les échéances.",
    "Mes mails : réglages du téléphone plus clairs et pas-à-pas pour changer son mot de passe."
  ]},
  { v: "1.5", date: "8 décembre 2026", titre: "Un annuaire plus agréable", points: [
    "Photos ou initiales, et boutons pour appeler ou écrire en un geste.",
    "Élus de la majorité et de l'opposition dans deux rubriques séparées."
  ]},
  { v: "1.4", date: "8 décembre 2026", titre: "L'annuaire", points: [
    "Nouvelle tuile Annuaire : élus, services, écoles et salles, avec une recherche.",
    "Le PDF de l'annuaire, toujours dans sa dernière version."
  ]},
  { v: "1.3", date: "8 décembre 2026", titre: "Les flyers en direct", points: [
    "Sur la page Flyers, une petite annonce s'affiche quand un autre élu termine une rue."
  ]},
  { v: "1.2", date: "8 décembre 2026", titre: "Mode sombre et mails", points: [
    "Apparence claire, sombre ou automatique (Réglages).",
    "Mes mails : votre adresse affichée et l'installation sur le téléphone expliquée pas à pas.",
    "Le numéro de version en bas de l'écran."
  ]},
  { v: "1.1", date: "8 décembre 2026", titre: "Les flyers avec votre code", points: [
    "Plus besoin de lien : votre code personnel suffit pour les flyers.",
    "La campagne en cours est mise en avant sur l'accueil, et les anciennes restent consultables."
  ]},
  { v: "1.0", date: "7 décembre 2026", titre: "Bienvenue dans Élu'minati", points: [
    "Une seule appli pour les élus de Cépet : flyers, mails, Nextcloud, agendas, FAQ et signature.",
    "Connexion avec un code personnel, sans mot de passe à retenir."
  ]}
];
