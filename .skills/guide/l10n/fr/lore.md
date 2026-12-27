<!-- source: 53ca93c34695 -->
# Social : Lore

Le Lore, c'est ce qui compose ton monde : la ville, ses règles et ses factions, et la vie privée de chaque personnage. Tu l'écris en courtes entrées. Quand tu joues une scène ou que tu écris dans la Messagerie, le modèle reçoit les entrées qui correspondent au lieu et à ce qui se dit, pour que le café soit le même café à chaque fois. Ouvre-le avec « Plus » en bas du rail, puis « Lore » (sur un téléphone : la tuile « Lore » dans « Plus »).

Le Lore n'est pas un journal de ce qui s'est passé. Ce que les personnages disent dans les chats, les notes que garde la Messagerie et les résumés des scènes restent où ils sont. Le Lore, c'est la partie que tu écris et qui change lentement.

## Deux livres

- **Monde** est un seul livre, partagé par tous dans une scène : la ville, ses lois, une guilde, une crue il y a trois printemps.
- **Personnage** est un livre à part pour chaque personnage. Seul ce personnage le connaît. Dans une scène avec plusieurs personnages, chacun ne reçoit que son propre livre, et le prompt le dit ; les entrées d'un autre personnage ne sont jamais mises sous son nom. Choisis le personnage en haut de l'onglet. Le même livre apparaît dans le profil du personnage, sous **Vie**, onglet **Livre de vie**, à côté des semaines dont le personnage se souvient ; son **Ouvrir dans Lore** t'amène ici avec ce personnage choisi.

Chaque onglet affiche le nombre d'entrées qu'il contient. Appuie sur « Nouvelle entrée » (dans la barre de titre ; sur un téléphone, dans la page) pour en écrire une. Chaque entrée est une carte avec une bande de la couleur de son type, ses mots-clés en puces et son texte (les longs se replient : « Plus »). Les boutons d'une carte : **Modifier** (la boîte de dialogue), **Désactiver** (gardée, mais personne ne la lit ; appuie encore pour la réactiver), **Toujours se rappeler** (l'épingle comme l'interrupteur « Toujours ») et **Supprimer** (demande d'abord). Un champ de recherche cherche dans les titres, les textes et les mots-clés ; les pastilles au-dessus de la liste filtrent par type et montrent combien d'entrées chaque type a.

## Une entrée

- **Titre** (60 caractères) et **type** : lieu, quartier, faction, événement, règle ou autre. Le type est un repère pour toi, sauf pour un événement, qui a un moment (voir Événements plus bas).
- **Ce qui est vrai** : des faits bruts à la troisième personne, jusqu'à 1000 caractères (augmente-le dans Réglages > Lore). Le modèle les lit comme du contexte, jamais comme des ordres ; les crochets et les balises sont retirés.
- **Toujours actif** : l'entrée entre dans chaque scène. Gardes-en peu.
- **Mots-clés** (jusqu'à douze) : l'entrée entre quand l'un d'eux est dit dans les trois dernières lignes de la scène. Un mot-clé peut être une expression ; chacun de ses mots doit être là. Les terminaisons n'importent pas (« gate » trouve « gates », « зона » trouve « зоні »). Écris les mots-clés en anglais et dans chaque langue choisie dans Réglages > Lore.
- **Où elle s'applique** : les quartiers et les lieux de la ville. L'entrée entre quand la scène se passe à l'un de ces lieux, ou n'importe où dans l'un de ces quartiers.
- **Actif** : désactivé garde l'entrée mais les scènes la sautent.
- **Privé** (livre Monde seulement) : jamais montré au forum, aux clubs ni aux messages que les personnages s'écrivent. Les scènes et la Messagerie la lisent quand même.

## Ce que lit une scène

Quand tu entres, et encore à chaque tour, la scène prend des entrées dans cet ordre jusqu'à ce que sa place soit pleine : celles toujours actives, puis celles liées à ce lieu, puis celles liées à ce quartier, puis celles dont un mot-clé a été dit. Les entrées du monde entrent une fois, sous le lieu. Les entrées propres à un personnage entrent dans le bloc de ce personnage. Une entrée qui ne rentre pas est sautée et une plus petite peut encore entrer. Le script d'une scène est écrit à partir du lieu seul (son nom et sa ligne) ; un tour lit aussi les trois dernières lignes.

La place se compte en caractères, réglée dans Réglages > Lore : toujours actives 2500, script d'une scène 6000, tour d'une scène 4000, réponse de la Messagerie 3000, post de forum 2000, message de club 2000, message entre personnages 2000, une entrée 1000. Ce sont des plafonds, pas des objectifs : augmente-les si des entrées sont laissées de côté.

## Ce que lit la Messagerie

Chaque réponse d'un personnage dans la Messagerie, et chaque message qu'il écrit en premier, reçoit le même genre d'entrées : le livre Monde et le livre propre à ce personnage, jamais celui d'un autre. L'ordre est le même (toujours actives, lieu, quartier, mots-clés), et les mots-clés sont cherchés dans les trois derniers messages du chat, les tiens et les siens. Le lieu et le quartier comptent seulement quand « Dire au personnage où il se trouve » est activé dans Réglages > Messagerie ; sinon une entrée de lieu révélerait où se trouve le personnage. On dit au personnage les faits du monde comme contexte où puiser et ses propres faits comme des choses que lui seul sait.

## En savoir plus sur ce lieu

Le formulaire d'un lieu et le formulaire d'un quartier dans la Ville ont un champ « En savoir plus sur ce lieu ». Ce que tu y écris est gardé comme une entrée du livre Monde, liée à ce lieu ou ce quartier, et s'affiche dans la fenêtre Lore comme n'importe quelle autre. Vide le champ pour retirer l'entrée.

## Réglages

Réglages > Lore a un interrupteur (désactivé : rien ne lit le lore), les langues des mots-clés (l'anglais est toujours actif ; ajoute l'ukrainien ou le russe) et les tailles ci-dessus. La première fois que tu ouvres la fenêtre Lore, la langue de l'app est choisie pour toi. Recommencer a une partie « Lore » qui efface chaque entrée ; effacer les personnages prend leurs livres et laisse le livre Monde.

## Événements

Une entrée de type **événement** peut avoir une plage horaire : quand il commence et quand il se termine. Son état suit l'horloge : prévu avant son début, en cours pendant qu'il dure, terminé ensuite. Tu peux aussi fixer l'état à la main.

- Un événement **prévu** n'est encore lu par personne : il n'a pas eu lieu.
- Un événement **en cours**, ou terminé dans les trois derniers jours, est raconté dans chaque prompt comme une entrée toujours active, marqué comme en cours ou récent.
- Un événement **ancien** se retrouve seulement par son lieu, son quartier ou ses mots-clés, comme n'importe quelle autre entrée. Une fois terminé, tu peux lui donner une ligne, « Ce qui s'est passé » : cette ligne est racontée à la place du long texte. Tu n'es pas obligé de l'écrire : quand un événement est terminé et n'a pas de ligne, le modèle en propose une (elle apparaît dans Suggestions, et tu peux la modifier avant d'accepter).
- **Qui en a connaissance** : laisse vide et tout le monde sait. Nomme quelques personnages et seuls eux sont informés ; dans une scène avec plusieurs personnages, le prompt dit qui sait.

Le modèle pour la ligne proposée se choisit dans Réglages > Modèles, « Lore » (vide : le modèle de la Messagerie).

### Les événements qui arrivent tout seuls

Dans l'onglet Monde, **Règles d'événements…** ouvre le moteur du monde. Une règle est un événement écrit par toi (un titre et un texte) avec une chance par jour, les heures où il peut tomber, un quartier et un lieu facultatifs, et qui l'a vu (vide : tout le monde). Chaque jour le moteur lance les dés pour chaque règle active ; quand ça tombe, l'événement est écrit dans le journal à une heure dans tes plages. Tout le monde le connaît alors comme une nouvelle du monde : raconté comme une entrée toujours active pendant trois jours, puis retrouvé par lieu, quartier ou mots-clés. Le journal est listé sous les entrées du livre du monde, en lecture seule, et les derniers événements sont dans la fenêtre des règles, où tu peux en retirer un. Aucun modèle n'écrit ces événements : les mots sont les tiens.

- Au plus un événement par règle et par jour. Une règle enregistrée à midi n'inscrit pas un événement de 9:00.
- **Se produire maintenant** dans le formulaire d'une règle écrit son événement tout de suite ; ça ne consomme pas le tirage du jour.
- Tant que Réglages > Lore est désactivé, le moteur n'écrit rien. Efface tout avec « Repartir de zéro » > Lore.
- Une règle n'est utilisée que tant que l'app est ouverte : un événement dont l'heure est passée pendant qu'elle était fermée est écrit à l'ouverture, avec l'heure prévue.

## Suggestions

Quand une scène se termine, ou quand un chat se replie dans la note de mémoire du personnage, le modèle peut proposer une entrée de lore (et, quand un événement est terminé, une ligne de ce qui lui est arrivé) : quelque chose sur le monde, ou sur la vie propre d'un personnage, que la scène ou le chat a rendu clair. Une scène peut en proposer jusqu'à deux, un repli une. Elles attendent dans le troisième onglet, **Suggestions**, et rien en elles n'est lu par personne tant que tu n'acceptes pas.

Une carte montre l'entrée, à quel livre elle est destinée (le monde, ou celui d'un personnage), d'où elle vient et, si elle corrige une entrée que tu as, laquelle. **Accepter** crée l'entrée telle quelle. **Modifier d'abord** ouvre le formulaire de l'entrée : change le texte, les mots-clés ou l'endroit où elle s'applique, et pour la suggestion d'un personnage tu peux la mettre dans le livre du monde à la place. **Refuser** la jette, et le même titre n'est pas proposé à nouveau. Une entrée faite ainsi est marquée comme écrite par le modèle. Une suggestion qui corrige une entrée réécrit cette entrée et garde ses réglages.

Jusqu'à trente attendent à la fois ; un modèle qui propose alors que la boîte est pleine est ignoré. Réglages > Lore a un interrupteur, « Les modèles peuvent proposer des entrées » ; désactivé, rien de nouveau n'est demandé.

## Pas encore construit

Le journal de vie, les histoires et le journal intime ne lisent pas le lore. Rien n'est importé de Roleplay : la carte Roleplay d'un personnage n'est jamais lue pour le lore.
