# Chtipasse

Prochains passages des transports en commun et disponibilité des vélos en libre-service d'un réseau,
à partir de ses données ouvertes. Lille (Ilévia, V'Lille) est le premier réseau.

## Réseau

**Réseau** :
Ensemble des lignes, arrêts et stations vélos d'un territoire, décrit par ses données ouvertes et son fuseau horaire.
_Avoid_ : Opérateur, Ilévia (c'est un réseau parmi d'autres)
_En_ : Network

**Métropole lilloise** :
Territoire couvert par le réseau de Lille : Lille et les communes qui l'entourent (Roubaix, Tourcoing, Villeneuve-d'Ascq…), dans le nord de la France.
_Avoid_ : Grande ville, Lille (quand on parle de tout le territoire)
_En_ : Lille metropolitan area

**Ligne** :
Service identifié par un nom court affiché aux voyageurs (« 10 », « TRAM », « M1 ») et un mode.
_Avoid_ : Route
_En_ : Line

**Mode** :
Type de transport d'une ligne : bus, tram ou métro. Les Lianes sont des bus.
_Avoid_ : Type de ligne
_En_ : Transport mode

**Course** :
Trajet d'un véhicule sur une ligne, d'un bout à l'autre, un jour de service donné.
_Avoid_ : Trip, voyage, service
_En_ : Trip

**Arrêt** :
Lieu nommé où les voyageurs montent, tel qu'ils le désignent (« Marais ») ; il regroupe un ou plusieurs quais.
_Avoid_ : Zone d'arrêt, station (réservé aux vélos), stop
_En_ : Stop

**Quai** :
Point physique d'un arrêt où le véhicule s'arrête, souvent un par sens de circulation.
_Avoid_ : Arrêt physique, poteau
_En_ : Platform

**Direction** :
Libellé affiché par une course pour indiquer où elle va (« Lille Flandres ») ; c'est par lui que le voyageur filtre ses passages.
_Avoid_ : Terminus, headsign, sens
_En_ : Headsign

**Destination** :
Arrêt que le voyageur veut atteindre. À ne pas confondre avec la Direction, qui est affichée par la course.
_Avoid_ : Arrivée, but
_En_ : Destination

**Ligne directe** :
Ligne dont au moins une course dessert la Destination après l'arrêt demandé, sans correspondance.
_Avoid_ : Trajet direct
_En_ : Direct line

**Référentiel** :
Description théorique complète du réseau : lignes, arrêts, courses, horaires et calendrier.
_Avoid_ : GTFS, base, données statiques
_En_ : Timetable

## Temps

**Jour de service** :
Journée d'exploitation à laquelle appartient une course ; une course qui roule après minuit appartient à la veille.
_Avoid_ : Date, jour calendaire
_En_ : Service day

**Passage** :
Moment où une course dessert un arrêt, tel qu'annoncé au voyageur.
_Avoid_ : Départ, horaire
_En_ : Departure

**Passage théorique** :
Passage tiré du référentiel, sans information sur la position réelle du véhicule.
_Avoid_ : Horaire prévu, planifié
_En_ : Scheduled departure

**Temps réel** :
Prévision issue du suivi des véhicules, qui remplace le passage théorique d'une course suivie.
_Avoid_ : Live, en direct
_En_ : Realtime

**Propagation du retard** :
Report du dernier retard connu d'une course sur ses arrêts suivants, que le temps réel ne détaille pas.
_En_ : Delay propagation

**Course annulée** :
Course que le temps réel signale comme supprimée ; elle n'a plus aucun passage.
_En_ : Cancelled trip

## Vélos

**Station** :
Point de location V'Lille, avec une capacité et une disponibilité. Le mot est réservé aux vélos.
_Avoid_ : Borne
_En_ : Bike station

**Disponibilité** :
État d'une station à un instant : vélos à prendre, places pour déposer, et si elle est en service.
_En_ : Availability

**Hors service** :
Station qui n'est ni installée, ni ouverte à la location ou au dépôt.
_En_ : Out of service

## Usage

**Recherche** :
Ce que le voyageur demande, dit ou écrit, en langage libre ou sous forme de commande.
_Avoid_ : Question, requête, phrase, query
_En_ : Query

**Commande** :
Forme canonique d'une recherche, en mots-clés (`bus 10 marais -d flandres`), vers laquelle toute phrase libre est traduite.
_Avoid_ : Ligne de commande, instruction
_En_ : Command

**Recherche floue** :
Tolérance d'une recherche aux noms approximatifs (fautes, accents, phonétique, reconnaissance vocale) ; en cas d'égalité, tous les candidats sont proposés.
_Avoid_ : Correspondance approximative, fuzzy match
_En_ : Fuzzy matching

**Favori** :
Nom donné par le voyageur à une suite de recherches, jouées dans l'ordre.
_Avoid_ : Raccourci, trajet enregistré
_En_ : Favorite

**À proximité** :
Arrêts et stations les plus proches d'une position, à vol d'oiseau.
_Avoid_ : Autour (c'est le mot de la commande, pas le concept)
_En_ : Nearby

**Saisie assistée** :
Construction d'une recherche pas à pas, en choisissant le mode, la ligne, l'arrêt puis la direction parmi ceux qui existent.
_Avoid_ : Assistant, formulaire
_En_ : Guided entry

**Radar** :
Vue des lunettes qui situe autour du voyageur les arrêts et stations à proximité, avec la disponibilité des stations.
_Avoid_ : Carte (réservé à la carte OpenStreetMap de l'appli Android et aux cartes de réponse), HUD, plan
_En_ : Radar

## Lunettes

**Page téléphone** :
Écran de l'appli des lunettes affiché sur le téléphone, dans l'appli Even Hub, où le voyageur gère ses favoris, l'accueil des lunettes et ses réglages.
_Avoid_ : Page de réglages, compagnon
_En_ : Phone page

**Accueil des lunettes** :
Liste choisie et ordonnée par le voyageur (favoris, À proximité, Radar, Chercher) affichée à l'ouverture de l'appli sur les lunettes.
_Avoid_ : Menu, écran principal
_En_ : Glasses home
