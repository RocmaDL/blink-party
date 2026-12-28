// Mots courants et corrects, choisis à la main pour « Ça va sauter » : ce que tapent les bots, et l’exemple montré après
// une explosion. Rien de vulgaire, aucun nom propre. Le script scripts/ca-va-sauter-mots.py vérifie que chacun est au
// dictionnaire, et ne garde que les lettres qui en ont plusieurs. Après un ajout : relancer le script.
export const MOTS_COURANTS = `
abandonner abeille abricot absence absolument accepter accident accompagner accord accordéon accrocher accueil achat acheter
acrobate acteur action activité actrice addition admirer adopter adorable adorer adresse adulte adversaire aéroport affaire
affiche affreux agenda agent agiter agneau agréable agriculteur aide aider aiguille ailleurs aimable aimant aimer aliment
allergie allumer allumette alphabet altitude amande ambiance ambulance amener ami amitié amour ampoule amusant amuser ananas
ancien ancre âne ange animal animation année anniversaire annonce annoncer annuaire antenne août apercevoir appareil
appartement appeler appétit applaudir apporter apprendre approcher après aquarium araignée arbitre arbre architecte argent
argile armoire arracher arranger arrêter arrière arrivée arriver arrosoir article artichaut artiste ascenseur asperge aspirateur
assembler assiette assister association assurance astronaute atelier athlète attacher attaque atteindre attendre attention
atterrir attraper auberge aubergine audace augmenter aujourd’hui aurore autobus automne automobile autoroute autour autre autruche
avaler avance avancer avant avantage avenir aventure averse avertir aveugle avion avocat avoir avouer bagage bague baguette
baignoire bain baiser baisser balade balai balance balançoire balayer balcon baleine ballon banane bandage bande bandeau
bandit banque banquier banquise barbe barque barrage barrière bascule basket bassin bataille bateau bâtiment bâton batterie bavard
beauté beignet berceau berger besoin bétail bête beurre biberon bibliothèque bicyclette bijou billet biscuit bizarre blague
blaireau blanc blanche blessure bleu blond bloquer bocal boire boisson boîte bonbon bonheur bonhomme bonjour bonnet bonsoir
botte boucher boucherie bouchon boucle bouclier boue bouée bouger bougie bouillon boulanger boulangerie boule bouquet bourgeon
boussole bouteille boutique bouton bracelet branche branchement bras brebis bretelle bricolage bricoler brillant briller brioche
brique briquet brochette bronzer brosse brouette brouillard brouillon bruit brûler brume brusquement brutal bulle bureau buisson
but butin cabane cabine cabinet cacahuète cacao cacher cachette cadeau cadenas cadre café cage cahier caillou caisse calamar
calcul calculatrice calendrier calme camarade caméra camion campagne camper camping canapé canard canari candidat caniche canoë
cantine capable capitaine capitale capuche caramel caravane caresse carnaval carnet carotte carré carreau carrefour carrière carte
carton cascade caserne casque casquette casser casserole castor catalogue catastrophe cauchemar cause cave caverne ceinture
célèbre célibataire centaine centimètre central centre cercle céréale cerf cerise certain certainement cerveau chagrin chaîne
chaise chaleur chambre chameau champ champagne champignon champion championnat chance chandelle changement changer chanson chant
chanter chanteur chapeau chapitre charbon charcuterie charger chariot charmant charpentier charrue chasse chasser chasseur chat
châtaigne château chaton chaud chaudière chauffage chauffeur chaussette chaussure chauve chemin cheminée chemise chêne chenille
chercher cheval chevalier cheveu cheville chèvre chien chiffre chimie chimpanzé chocolat choisir choix chorale chose chouette
chuchoter chute cible cicatrice ciel cigale cigogne cil cinéma cinquante circuit circulation cirque ciseau citadelle citoyen
citron citrouille clair clairière classe classement classique clavier client climat cloche clocher clôture clou clown cochon
code coeur coffre cogner coiffeur coiffure coin colère colis collection collège coller collier colline colombe colonie colonne
combat combattre combien comédie comédien comète comique commande commander commencer comment commerce commissaire commode commun
compagnie compagnon comparer compartiment complet compléter compliment compliqué comprendre compte compter comptoir concert
concierge concombre concours condition conduire conducteur conférence confiance confiture confortable congélateur connaissance
connaître conseil conséquence conserver console constater construction construire contact conte content contenu continent continuer
contour contraire contrat contre contrôle contrôleur convaincre convenir conversation coquelicot coquillage coquille corbeau
corbeille corde cordonnier corne corps correct correction corriger corsaire cosmonaute costume côté coton couche coucher coude
coudre couler couleur couleuvre couloir coup coupable couper couple courage courageux courant courgette courir couronne courrier
cours course court cousin coussin couteau coûter coutume couture couvercle couvert couverture couvrir crabe craie craindre crapaud
cravate crayon créer crémerie crêpe creuser crevette crier crime crinière criquet cristal critique crocodile croire croisière
croissant croix croquer croquette croûte cruauté cube cueillir cuillère cuir cuire cuisine cuisiner cuisinier cuisse cuivre culotte
cultiver culture curieux curiosité cyclable cycliste cygne cylindre dalle dame danger dangereux danse danser danseur date dauphin
débarquer débarrasser debout débrouiller début décembre décider décision déclarer décollage décoration découper découverte découvrir
décrire défaut défendre défense défi défiler dégât déguisement déguster dehors déjeuner délicat délicieux délivrer demain demander
déménager demeurer demi démolir dent dentelle dentifrice dentiste départ dépasser dépêcher dépense dépenser déplacer déposer
dernier dérouler derrière descendre désert désigner désir désoler désordre dessert dessin dessiner dessous dessus destination
détail détective détester détour détruire dette devant développer devenir deviner devinette devoir dévorer dictée dictionnaire
différence différent difficile difficulté digérer digestion dimanche dimension diminuer dindon dîner dinosaure diplôme dire direct
directeur direction diriger discours discussion discuter disparaître disposer dispute disputer disque distance distraction
distribuer distributeur divers diviser division docteur document doigt domaine domestique dompteur donner dormir dortoir dos
dossier douane double doucement douceur douche douleur doute douter doux douzaine dragon drapeau dresser droguerie droit droite
drôle durée durer durcir eau écaille écarter échange échanger échapper écharpe échasse échec échelle éclabousser éclair éclairage
éclairer éclater école écolier économie écorce écouter écran écraser écrevisse écrire écriture écrivain écureuil écurie éducation
effacer effet effort effrayant égalité église égoïste élastique électricien électricité électrique élégant éléphant élevage élève
élever éliminer embarquer embarras embouteillage embrasser émission emmener émotion empêcher empereur emplacement emploi employer
employeur emporter empreinte emprunter encadrer enchanter encore encourager encre endormir endroit énergie énervé enfance enfant
enfermer enfin enfoncer enlever ennemi ennui ennuyer énorme énormément enquête enregistrer ensemble ensoleillé ensuite entendre
enterrer entier entonnoir entourer entraînement entraîner entraîneur entre entrée entreprise entrer enveloppe envie environ
envoler envoyer épais épaule épée épicerie épicier épinard épingle époque épouser épouvantail épreuve éprouver épuiser équilibre
équipage équipe équipement équitation erreur escabeau escalade escalader escalier escargot esclave espace espèce espérer espion
espoir esprit essayer essence essentiel essuyer estomac estrade étable étage étagère étaler étang étape état été éteindre étendre
éternuer étincelle étiquette étoile étonnant étonner étouffer étourdi étrange étranger être étrier étroit étude étudiant étudier
européen évasion événement évident éviter exact exactement exagérer examen examiner excellent exception excitation excursion
excuse excuser exemple exercice exister expédition expérience explication expliquer exploit explorateur explorer explosion exposer
exposition express expression expulser extérieur extraordinaire extrême fable fabriquer façade fâcher facile facilement façon
facteur facture faible faiblesse faim faire falaise familial famille fantaisie fantastique fantôme farce farine fasciné fatigue
fatiguer faucon faute fauteuil faux faveur favori félicitation féliciter féminin femme fenêtre fer fermer fermeture fermier féroce
ferraille fesse festin festival fête feu feuillage feuille feutre fève ficelle fiche fidèle fier fièvre figure fil filet fille film
fils final finir flacon flamant flamme flaque flèche fleur fleurir fleuriste fleuve flocon flotter flûte foire foncer fondre fontaine
football force forcer forêt forgeron forme formidable formule fort forteresse fortune fossé fou foudre fougère fouiller foulard
foule four fourchette fourmi fourmilière fourniture fourrure foyer fracture fragile fraise framboise franc français franchir frapper
fraude frein freiner fréquent frère friandise frigo frire frisson frissonner frite froid fromage fromagerie front frontière frotter
fruit fuite fumée furieux fusée futur gadget gagnant gagner galerie galette galop gamelle gant garage garantie garçon garde garder
gardien gare garer gâteau gauche gaufre géant gelée généreux général génial genou genre gens gentil gentiment géographie gerbe geste
gibier gigantesque gilet girafe girouette glace glacial glacier glaçon glisser globe gloire gomme gonfler gorge gorille gourde
gourmand goût goûter goutte gouvernement gouverner grâce grain graine graisse grammaire gramme grand grandir grange grappe gratter
gratuit grave gravure grenier grenouille griffe griffer grillage grille griller grimace grimper grincer grippe gris grogner gronder
gros grosse grotte groupe grue guépard guêpe guérir guerre guerrier gueule guide guider guirlande guitare gymnase gymnastique
habile habiller habit habitant habitation habiter habitude hache haie haine hamac hamster hanche handball haricot harmonica harpe
hasard haut hauteur hélicoptère herbe hérisson héritage hériter héros hésiter heure heureux hibou hier hippopotame hirondelle
histoire hiver homard homme honnête honneur honte hôpital horaire horizon horloge horreur horrible hors hôtel hôtesse houle housse
huile huit huître humain humeur humide humour hurler hutte hygiène hypothèse iceberg idéal idée identité idiot igloo ignorer île
image imaginaire imagination imaginer imiter immense immeuble immobile impatient imperméable important impossible impression
imprimante imprimer imprudent incendie incident incroyable indien indiquer individu industrie infirmier information informatique
ingénieur inondation inquiet inquiéter insecte insister inspecteur installation installer instant instituteur instruction
instrument insulte intelligent intention interdire intéressant intéresser intérêt intérieur international interroger intervenir
invention inventer inventeur invitation inviter invisible itinéraire ivoire jaguar jalousie jaloux jamais jambe jambon jardin
jardinage jardinier jaune javelot jeter jeton jeu jeudi jeune jeunesse joie joindre joli jongleur jonquille joue jouer jouet joueur
jour journal journaliste journée joyeux judo juge juger juillet juin jumeau jumelle jument jungle jupe jurer jus jusque juste
justement justice kangourou karaté kayak kilogramme kilomètre kimono kiosque kiwi koala labourer labyrinthe lac lacet lâcher
laine laisse laisser lait laitue lame lampadaire lampe lancer langage langouste langue lapin large largeur larme lavabo lavage lavande
laver lecteur lecture légende léger légume lendemain lent lentement lentille léopard lessive lettre lever levier lèvre lexique lézard
liane libellule liberté librairie libre licorne lien lierre lièvre ligne lilas limace limite limonade linge lion liquide lire lisse
liste lit litre livraison livre livrer locataire location locomotive loge logement logique loin loisir long longtemps longueur loterie
louer loup loupe lourd loutre louve lucarne luge lumière lumineux lundi lune lunette lutin lutte lutter luxe lycée machine mâchoire
madame magasin magicien magie magique magnétique magnifique maigre maille maillot main maintenant maintenir maire mairie maison
maître maîtresse majorité majuscule malade maladie maladroit malheur malheureux malice malin mammifère manche mandarine manège manger
mangue manière manifestation mannequin manoir manque manquer manteau manuel maquillage maquette marathon marbre marchand marchandise
marche marché marcher mardi marée marge marguerite mari mariage marier marin marine marionnette marmelade marmite marmotte marque
marquer marraine marron marronnier marteau masculin masque massage masse match matelas matelot matériel mathématique matière matin
mauvais maximum mayonnaise mécanicien méchant médaille médecin médicament méduse meilleur mélange mélanger mélodie melon membre
mémoire menace menacer ménage mensonge menteur menthe mentir menton menu menuisier mer merci mercredi mercure mère meringue mériter
merle merveille merveilleux message mesure mesurer métal météo méthode métier mètre métro meuble miauler micro microbe midi miel
miette mieux milieu militaire mille milliard millier million mince mine mineur minuit minuscule minute miracle miroir mission mixte
mobile mode modèle moderne modeste moineau moins mois moitié moment monde moniteur monnaie monsieur monstre montagne monter montre
montrer monument moquer moquette morceau mordre morse mort morue mosaïque mot moteur motif moto mou mouche mouchoir mouette mouiller
moule moulin mourir mousse moustache moustique moutarde mouton mouvement moyen muguet mulet multiplication multiplier munir mur mûr
muraille mûre murmurer muscle museau musée musicien musique mystère mystérieux nager nageoire nageur naissance naître nappe narine
natation nation nature naturel naufrage navet navette navigateur navire nécessaire négatif neige neiger nénuphar nerveux nettoyage
nettoyer neuf neveu niche nid nièce noeud noir noisette noix nom nombre nombreux nommer nord normal normalement notaire note noter
nougat nouille nounours nourrir nourriture nouveau nouvelle novembre noyau noyer nuage nuit nuisible nuque nylon oasis obéir
obéissant objectif objet obligatoire obliger obscur obscurité observation observatoire observer obstacle obtenir occasion occuper
océan octobre odeur odorat oeil oeuf oeuvre office officiel officier offrir oie oignon oiseau olive ombre omelette oncle ongle opéra
opération opérer opinion orage orange orchestre orchidée ordinateur ordonnance ordonner ordre ordure oreille oreiller organe organiser
organisation orgue orgueil orientation original origine orphelin orteil ortie oser otarie oublier ouest ouragan ours oursin outil
ouvert ouverture ouvrage ouvrier ouvrir ovale oxygène page paiement paille pain paire paisible palais palier palme palmier pamplemousse
panda panier panique panneau pansement pantalon panthère pantin pantoufle paon papa papaye papeterie papier papillon paquebot paquet
parachute parade paradis paragraphe parapluie parasol parc parcours pardon pardonner pareil parent paresseux parfait parfaitement
parfois parfum parking parler parmi parole parquet parrain part partage partager partenaire participer particulier partie partir
partout passage passager passé passeport passer passion passionnant pastèque pastille pâte pâtée patience patient patienter patin
patinage patinoire pâtisserie pâtissier patrie patron patrouille patte paupière pause pauvre pavé pavillon payer pays paysage paysan
peau pêche pêcher pêcheur pédale peigne peindre peine peintre peinture pelle pelote pelouse peluche pencher pendant pendule pensée
penser pente perceuse perche perdre perdrix père période perle permanent permettre permis permission perroquet perruche perruque
persil personnage personne personnel perte peser petit pétale pétanque peuple peur phare pharmacie pharmacien phoque photo
photographe photographie phrase physique pianiste piano pièce pied piège pierre piéton pieuvre pigeon pile pilier pilote piloter
pilule piment pinceau pingouin pintade pion pipette pirate pirogue piscine piste pistache placard place placer plafond plage plainte
plaire plaisanter plaisanterie plaisir plan planche plancher planète planeur plante planter plaque plastique plat plateau plâtre
plein pleurer pleuvoir plier plombier plongée plongeoir plonger plongeur pluie plumage plume plusieurs plutôt pluvieux pneu poche
poêle poème poésie poète poids poignée poignet poing point pointe pointure poire poireau pois poisson poissonnier poitrine poivre
poivron poli police policier politesse politique pollution pomme pommier pompe pompier poney pont populaire population porcelaine port
portail porte portefeuille porter porteur portière portrait position positif posséder possible poste poster pot potage potager poterie
potion potiron poubelle pouce poudre poulailler poulain poule poulet poulpe poumon poupée pourboire pourquoi poursuite poursuivre
pourtant pousser poussette poussière poussin pouvoir prairie pratique précaution précieux précipice précis préférence préférer
premier prendre prénom préparation préparer présence présent présentation présenter président presque presser pression prêt prêter
preuve prévenir prévision prévoir prier prière primaire prince princesse principal principe printemps prison prisonnier privé prix
problème procès prochain produire produit professeur profession professionnel profiter profond profondeur programme progrès projet
projecteur promenade promener promesse promettre prononcer propos proposer proposition propre propreté propriétaire protection
protéger prouver proverbe province provision provoquer prudence prudent prune prunier public publicité puce puis puissance puissant
puits pull punaise punir punition purée puzzle pyjama pyramide python quai qualité quand quantité quarante quart quartier quatorze quatre
quelque quelquefois question questionnaire queue quiche quille quinzaine quinze quitter quotidien raccourci racine raconter radar
radeau radiateur radio radis rafale raisin raison raisonnable ralentir ramage ramasser rame ramener ramer rampe rang rangement ranger
rapide rapidement rappeler rapport raquette rare rarement raser rasoir rassembler rassurer rat râteau rattraper rayon rayure réaction
réalité récemment recette recevoir réchauffer recherche rechercher récipient récit réciter réclamer récolte récolter recommencer
récompense reconnaître record recopier récréation rectangle reculer récupérer redevenir réduction réduire réel réfléchir réflexion
réfrigérateur refuge refuser regard regarder régime région règle règlement régler regretter régulier rein reine rejoindre relâcher
relation relever relier religion remarquable remarque remarquer remercier remettre remonter remorque remplacer remplir remuer renard
rencontre rencontrer rendre renfermer renne renoncer renouveler renseignement rentrée rentrer renverser réparation réparer repas
repasser repérer répéter répétition répondre réponse reportage reporter repos reposer repousser reprendre représentation représenter
reproduire reptile requin réserve réserver résistance résister résoudre respect respecter respiration respirer responsable ressembler
ressort restaurant rester résultat résumé retard retenir retirer retour retourner retrouver réunion réunir réussir réussite réveil
réveiller révéler revenir rêve rêver revoir révolution revue rhinocéros rhume riche richesse rideau ridicule rien rigoler rincer rire
risque risquer rivage rivière riz robe robinet robot robuste roche rocher roi roller roman rond ronde ronfler ronger rose roseau rosier
rossignol roue rouge rouille rouleau rouler roulotte route routier roux royaume ruban rubis ruche rude rue ruelle rugby rugir ruine
ruisseau rumeur ruse rusé rythme sable sabot sabre sac sachet sacoche safari sage sagesse saignant sain saisir saison salade saladier
sale salé saleté salière salir salle salon saluer salut samedi sandale sandwich sang sanglier sanglot santé sapin sardine satisfait
sauce saucisse saucisson sauf saule saumon saut sauter sauterelle sauvage sauver sauvetage sauveteur savant saveur savoir savon
savourer scarabée scénario scène science scientifique scie scier scolaire scooter score scorpion sculpter sculpteur sculpture séance
seau sec sécher sécheresse séchoir second secondaire seconde secouer secourir secours secret secrétaire secteur sécurité seigneur
semaine semblable sembler semelle semer semoule sens sensation sensible sentier sentiment sentir séparation séparer septembre série
sérieux seringue serpent serre serrer serrure serrurier serveur service serviette servir seul seulement sévère siècle siège sieste
siffler sifflet signal signature signe signer signifier silence silencieux silhouette simple simplement singe sirène sirop situation
situer ski skieur société soif soigner soigneux soin soir soirée soixante sol soldat soleil solide solitaire solution sombre sommeil
sommet son sonner sonnerie sonnette sorcier sorcière sort sortie sortir souci soucoupe soudain souder souffle souffler souffrir
souhait souhaiter souk soulager soulever soulier souligner soupçon soupe souper soupir soupirer souple source sourcil sourd sourire
souris sous soustraction souterrain soutenir souvenir souvent spaghetti sparadrap spatial spécial spécialiste spectacle spectaculaire
spectateur splendide sport sportif squelette stade stage station statue steak stock store stylo sucre sucrer sucrerie sud suffire suggérer
suite suivant suivre sujet superbe supérieur supermarché supplément supporter supposer suprême sur sûrement surface surgir surmonter
surnom surprendre surprise surtout surveillance surveiller survivre suspect suspendre symbole sympathique symphonie système tabac
table tableau tablette tablier tabouret tache tâche taille tailler tailleur taire talent talon tambour tamis tandis tant tante taper
tapis tapisserie taquiner tard tarif tarte tartine tas tasse taureau taxi technique téléphone télescope télévision témoin température
tempête temple temps tendre tendresse tenir tennis tente terminer terminus terrain terrasse terre terrible terrier terrifiant testament
tête texte théâtre thermomètre thon ticket tiède tige tigre tilleul timbre timide tirage tirelire tirer tiroir tissu titre toboggan
toile toilette toit tomate tombe tomber tombola tondeuse tonneau tonnerre torche tordre tornade torrent tortue total toucher toujours
toupie tour tourbillon tourisme touriste tourner tournesol tournevis tournoi tousser tout toux trace tracer tracteur tradition
traduire trahir train traîneau traîner trait traitement trajet trampoline tranche tranquille tranquillement transformer transparent
transpirer transport transporter travail travailler travers traverser trèfle treize tremblement trembler tremper trentaine trente
très trésor tresse triangle tribu tribunal tricher tricot tricoter trimestre triomphe triste tristesse trois trompe tromper trompette
tronc trône trop trophée trottinette trottoir trou troupe troupeau trousse trouver truc truite tuba tube tuile tulipe tunnel turban
turbulent tuyau type tyran unique uniforme union unité univers université urgence urgent usage user usine ustensile utile utiliser
vacance vacances vaccin vache vague vaillant vain vaincre vainqueur vaisseau vaisselle valable valeur valise vallée valoir valse vanille
vapeur variété vase vaste vautour veau vedette végétal véhicule veille veiller veine vélo velours vendanges vendeur vendre vendredi
venger venin venir vent vente ventilateur ventre ver verbe verger verglas vérifier vérité vernis verre verrou vers verser version vert
vertical vertige veste vestiaire vêtement vétérinaire viande victime victoire vide vidéo vider vie vieillard vieillir vieux vif vigne
vignette village ville vin vinaigre vinaigrette vingt vingtaine violence violent violet violette violon violoniste vipère virage virgule
visage viser visible visite visiter visiteur vitamine vite vitesse vitrail vitre vitrine vivant vivre vocabulaire voeu voici voie voilà
voile voilier voir voisin voisinage voiture voix volaille volant volcan voler volet voleur volley volonté volontaire volume vote voter
vouloir voyage voyager voyageur voyelle vrai vraiment vue wagon yaourt yoga zèbre zéro zone zoo
`;
