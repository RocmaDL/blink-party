# Mème pas peur : d’où viennent les images

## Modèles de mèmes (Internet)

Les modèles animés et fixes sont affichés directement depuis `https://i.imgflip.com`. Aucun n’est copié dans le dépôt :
`apps/server/src/mini-jeux/meme-pas-peur-modeles.ts` ne garde que leur numéro, leur nom, leur adresse, leurs dimensions et leur
nombre de zones de texte. Les droits restent à leurs auteurs. Imgflip est crédité à l’écran (télé et téléphone, avec un lien).

Liste publique, sans clé : <https://api.imgflip.com/get_memes>. Contrôle des adresses et des nouveautés :
`node scripts/meme-pas-peur-modeles.mjs`. Modèles écartés, avec la raison : `scripts/meme-pas-peur-ecartes.json`.

## Images de secours (dans le dépôt)

60 images du domaine public ou CC0, recadrées en 1200 × 800 dans `apps/web/public/mini-jeux/meme-pas-peur/`. Elles servent quand
Internet manque ou qu’un modèle ne se charge pas. Titre, auteur, date et licence sont ceux de la page source.

| Fichier | Titre | Auteur | Date | Licence | Source |
| --- | --- | --- | --- | --- | --- |
| `baillement.webp` | Self-Portrait, Yawning | Joseph Ducreux | avant 1783 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Joseph_Ducreux_%28French%29_-_Self-Portrait,_Yawning_-_Google_Art_Project.jpg) |
| `bain-chiot.webp` | The bath | Harry Whittier Frees | vers 1914 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Harry_Whittier_Frees_-_The_bath.jpg) |
| `arrosoir.webp` | Watering the flowers | Harry Whittier Frees | 1914 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Watering_the_flowers_LCCN2013648297.jpg) |
| `violon.webp` | The fiddler | Harry Whittier Frees | 1914 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:The_fiddler_LCCN2013648301.jpg) |
| `berceau.webp` | When bedtime comes | Harry Whittier Frees | 1914 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:When_bedtime_comes_LCCN2013648302.jpg) |
| `balance.webp` | Weighing the baby | Harry Whittier Frees | 1914 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Weighing_the_baby_LCCN2013648303.jpg) |
| `hiboux.webp` | Owls | Louis Wain | été 1895 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Louis_Wain_Owls_1895.jpg) |
| `animaux-ecole.webp` | School Rules | William Holbrook Beard | 1887 | CC0 | [page](https://commons.wikimedia.org/wiki/File:School_Rules_by_William_Holbrook_Beard,_1887.jpg) |
| `echelle.webp` | The Bookworm | Carl Spitzweg | vers 1850 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Carl_Spitzweg_-_%22The_Bookworm%22.jpg) |
| `robe-orange.webp` | Flaming June | Frederic Leighton | 1895 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Flaming_June,_by_Frederic_Lord_Leighton_%281830-1896%29.jpg) |
| `garcon-rochers.webp` | Boy on the Rocks | Henri Rousseau | entre 1895 et 1897 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Boy_on_the_Rocks_-_1895-7_-_Henri_Rousseau.jpg) |
| `cavalier-rieur.webp` | Portrait of an unknown man (« Le Cavalier riant ») | Frans Hals | 1624 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Cavalier_soldier_Hals-1624x.jpg) |
| `duchesse.webp` | An Old Woman ('The Ugly Duchess') | Quinten Massijs | vers 1513 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Quentin_Matsys_-_A_Grotesque_old_woman.jpg) |
| `lion-dormeuse.webp` | La Bohémienne endormie | Henri Rousseau | 1897 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:La_Boh%C3%A9mienne_endormie.jpg) |
| `rhinoceros.webp` | The Rhinoceros | Albrecht Dürer | 1515 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:The_Rhinoceros_%28NGA_1964.8.697%29_enhanced.png) |
| `chiens-poker.webp` | Poker Game | Cassius Marcellus Coolidge | 1894 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Cassius_Marcellus_Coolidge_-_Poker_Game_%281894%29.png) |
| `cri.webp` | Der Schrei der Natur | Edvard Munch | 1893 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Edvard_Munch,_1893,_The_Scream,_oil,_tempera_and_pastel_on_cardboard,_91_x_73_cm,_National_Gallery_of_Norway.jpg) |
| `lezard.webp` | Boy Bitten by a Lizard | Caravaggio | entre env. 1596 et env. 1599 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Boy_Bitten_by_a_Lizard_by_Caravaggio_%28Florence%29.jpg) |
| `chouette-rieuse.webp` | Malle Babbe | Frans Hals | entre env. 1640 et env. 1646 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Frans_Hals_021.jpg) |
| `poete-parapluie.webp` | Der arme Poet | Carl Spitzweg | 1839 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Carl_Spitzweg_-_Der_arme_Poet_%28Neue_Pinakothek%29.jpg) |
| `roi-soleil.webp` | Portrait de Louis XIV en costume de sacre | Hyacinthe Rigaud | 1701 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Louis_XIV_of_France.jpg) |
| `lievre.webp` | Feldhase | Albrecht Dürer | 1502 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Albrecht_D%C3%BCrer_-_Hare,_1502_-_Google_Art_Project.jpg) |
| `bibliothecaire.webp` | The Librarian | Giuseppe Arcimboldo | 1562 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Bibliotekarien_konserverad_-_Skoklosters_slott_-_97136.tif) |
| `chats-canape.webp` | My Wife's Lovers | Carl Kahler | 1893 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Carl_Kahler_-_My_Wife%27s_Lovers.jpg) |
| `visage-legumes.webp` | Vertumnus | Giuseppe Arcimboldo | 1591 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Vertumnus_%C3%A5rstidernas_gud_m%C3%A5lad_av_Giuseppe_Arcimboldo_1591_-_Skoklosters_slott_-_91503.jpg) |
| `pickpockets.webp` | The Fortune Teller | Georges de La Tour | 1630 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Georges_de_La_Tour_016.jpg) |
| `voyageur.webp` | Der Wanderer über dem Nebelmeer | Caspar David Friedrich | 1817 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Caspar_David_Friedrich_-_Wanderer_above_the_Sea_of_Fog.jpeg) |
| `patineur.webp` | The Skating Minister | Henry Raeburn | années 1790 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Reverend_Robert_Walker_%281755_-_1808%29_Skating_on_Duddingston_Loch.jpg) |
| `danse-paysanne.webp` | The Peasant Dance | Pieter Bruegel the Elder | vers 1567 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Pieter_Bruegel_the_Elder_-_The_Peasant_Dance_-_WGA3499.jpg) |
| `chimpanze-capsule.webp` | Ham the chimp (cropped) | NASA | 31/01/1961 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Ham_the_chimp_%28cropped%29.jpg) |
| `perle.webp` | Meisje met de parel | Johannes Vermeer | 1665 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:1665_Girl_with_a_Pearl_Earring.jpg) |
| `cerf.webp` | The Monarch of the Glen | Edwin Landseer | entre env. 1849 et env. 1851 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:The_Monarch_of_the_Glen,_Edwin_Landseer,_1851.png) |
| `deux-chiens.webp` | Dignity and Impudence | Edwin Landseer | 1839 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Dignity.and.impudence.jpg) |
| `kangourou.webp` | 'The Kongouro from New Holland' (Kangaroo) | George Stubbs | 1772 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:The_Kongouro_from_New_Holland_%28Kangaroo%29_NMM_ZBA5754_%28cropped%29.jpg) |
| `chimpanze-pensif.webp` | Mercury-Atlas 5 Enos with handler (cropped) | NASA | 1961 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Mercury-Atlas_5_Enos_with_handler_%28cropped%29.jpg) |
| `tricheurs-plume.webp` | I bari | Caravaggio | entre env. 1596 et env. 1597 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Caravaggio_-_The_Cardsharps_%281596-97%29_Kimbell_Art_Museum.jpg) |
| `fifre.webp` | The Fifer | Édouard Manet | 1866 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Manet,_Edouard_-_Young_Flautist,_or_The_Fifer,_1866_%282%29.jpg) |
| `docteur-las.webp` | Portrait du docteur Gachet | Vincent van Gogh | juin 1890 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Portrait_of_Dr._Gachet.jpg) |
| `assis-serieux.webp` | Portrait de Louis-François Bertin | Jean-Auguste-Dominique Ingres | 1832 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Louis-Francois_Bertin.jpg) |
| `pelican.webp` | A Pelican and other Birds near a Pool, Known as ‘The Floating Feather’ | Melchior d'Hondecoeter | vers 1680 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Floating_feather.jpg) |
| `chardonneret.webp` | The Goldfinch | Carel Fabritius | 1654 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Fabritius-vink.jpg) |
| `cygne.webp` | The Threatened Swan | Jan Asselijn | 1650 | CC0 | [page](https://commons.wikimedia.org/wiki/File:De_bedreigde_zwaan_Rijksmuseum_SK-A-4.jpeg) |
| `chaperon.webp` | Little Red Riding Hood | Jessie Willcox Smith | 1911 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Little_Red_Riding_Hood_-_J._W._Smith.jpg) |
| `chat-bottes.webp` | Der gestiefelte Kater | Carl Offterdinger | fin du XIXe siècle | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Offterdinger_Der_gestiefelte_Kater_%281%29.jpg) |
| `tortue-lievre.webp` | Tortoise and hare | Arthur Rackham | 1912 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Tortoise_and_hare_rackham.jpg) |
| `vague.webp` | The Great Wave off Kanagawa | Katsushika Hokusai | vers 1830 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Tsunami_by_hokusai_19th_century.jpg) |
| `desespere.webp` | Le Désespéré | Gustave Courbet | entre 1843 et 1845 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Gustave_Courbet_-_Le_D%C3%A9sesp%C3%A9r%C3%A9_%281843%29.jpg) |
| `moqueur.webp` | Self-Portrait in a Mocking Pose | Joseph Ducreux | 1793 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Joseph_Ducreux_-_Self-portrait_of_the_artist_as_a_mocker.jpg) |
| `photo-noce.webp` | La Noce | Henri Rousseau | vers 1905 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Henri_Rousseau,_dit_le_Douanier_-_The_Wedding_Party_-_Google_Art_Project.jpg) |
| `singes-cartes.webp` | Apes playing cards | Suiveur d’Abraham Teniers | milieu du XVIIe siècle | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Abraham_Teniers_-_Kaartspelende_apen.jpg) |
| `licorne.webp` | Virgin and Unicorn (A Virgin with a Unicorn) | Domenichino | entre env. 1604 et 1605 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Domenichounicorndetail.jpg) |
| `cheval-heros.webp` | Bonaparte franchissant les Alpes au Grand-Saint-Bernard | Jacques-Louis David | 1800 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:David_-_Napoleon_crossing_the_Alps_-_Malmaison2.jpg) |
| `barbe-bleue.webp` | Barbe-Bleue | Gustave Doré | 1862 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Barbebleue2a.jpg) |
| `dragon-bosse.webp` | Mythical Creature, Dragon | Friedrich Justin Bertuch | 1806 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Friedrich-Johann-Justin-Bertuch_Mythical-Creature-Dragon_1806.jpg) |
| `bouffon-triste.webp` | Stańczyk | Jan Matejko | 1862 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Jan_Matejko,_Sta%C5%84czyk.jpg) |
| `pieuvre.webp` | Le Poulpe Colossal | Pierre Denys de Montfort, Étienne Claude Voysard | 1801 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Le_Poulpe_Colossal.jpg) |
| `hermine.webp` | Dama z gronostajem | Leonardo da Vinci | non indiquée | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Lady_with_an_Ermine_-_Leonardo_da_Vinci_%28adjusted_levels%29.jpg) |
| `triple-portrait.webp` | Charles I (1600-49) | Anthony van Dyck | 1635-1636 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Sir_Anthony_Van_Dyck_-_Charles_I_%281600-49%29_-_Google_Art_Project.jpg) |
| `bouc.webp` | The Scapegoat | William Holman Hunt | 1854 | Domaine public | [page](https://commons.wikimedia.org/wiki/File:William_Holman_Hunt_-_The_Scapegoat.jpg) |
| `agneau-plante.webp` | Borametz, or the Vegetable Lamb of Tartary (cropped) | Auteur inconnu | XVIIe siècle | Domaine public | [page](https://commons.wikimedia.org/wiki/File:Borametz,_or_the_Vegetable_Lamb_of_Tartary_%28cropped%29.jpg) |
