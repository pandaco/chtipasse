# Politique de confidentialité — Chtipasse pour Even Hub

*Dernière mise à jour : 10 décembre 2026. Elle s'applique à l'appli Chtipasse pour les lunettes
Even Realities (`net.pandaco.chtipasse`), publiée sur Even Hub. [English version](PRIVACY.md).*

**En bref : Chtipasse ne collecte rien.** Il n'y a ni compte, ni publicité, ni outil de mesure
d'audience, ni rapport de plantage, ni serveur Chtipasse. Tout se calcule sur ton téléphone.

## Ce qui reste sur ton téléphone

| Donnée | Où | Pourquoi |
|---|---|---|
| Tes favoris (noms et questions) | Le stockage de l'appli, dans l'appli Even | Les afficher sur tes lunettes |
| Tes réglages (langue, thème) | Le stockage de l'appli, dans l'appli Even | Les retrouver au prochain lancement |
| Les horaires du réseau | La mémoire du téléphone, le temps que l'appli tourne | Répondre vite |

Chtipasse ne les envoie nulle part. Désinstaller l'appli depuis l'appli Even les supprime.

## Ce que l'appli télécharge

Chtipasse ne fait que **télécharger** des données ouvertes publiques. Il n'envoie ni tes questions,
ni tes favoris, ni ta position. Ce sont les seuls domaines qu'il peut contacter, déclarés dans sa
permission réseau :

| Service | Ce qui est téléchargé |
|---|---|
| `media.ilevia.fr` (données ouvertes Ilévia) | Horaires théoriques (GTFS) et état des stations V'Lille (GBFS) |
| `proxy.transport.data.gouv.fr` (point d'accès national aux données de transport) | Temps réel des bus et des trams (GTFS-RT) |

Comme toute connexion internet, ces services voient l'adresse IP de ton téléphone. Les données de
transport sont les mêmes pour tout le monde : leur téléchargement ne dit rien de ton trajet.

## La position (permission de localisation)

- Elle ne sert qu'à **À proximité**, au moment où tu l'ouvres, pour trouver les arrêts et stations
  V'Lille autour de toi.
- La recherche se fait **sur le téléphone**. La position n'est ni enregistrée, ni envoyée à un
  serveur, ni suivie en arrière-plan.
- Tu peux la refuser : le reste de l'appli fonctionne normalement.

## Enfants

Chtipasse ne collecte aucune donnée, y compris celles des enfants.

## Code ouvert

Tout ce qui est écrit ici est vérifiable : le code de Chtipasse est publié sous licence
[GPL-3.0](../../LICENSE).

## Contact et changements

Pour toute question, ouvre un ticket sur le [dépôt du projet](https://github.com/pandaco/chtipasse/issues).
Si cette politique change, la date en haut de page change aussi, et le changement est visible dans
l'historique du dépôt.
