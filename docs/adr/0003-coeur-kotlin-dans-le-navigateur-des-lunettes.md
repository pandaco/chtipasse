# Le cœur Kotlin exécuté dans le navigateur de l'appli lunettes

L'appli pour les lunettes Even Realities G2 (`apps/even`) est une page web exécutée par l'appli Even Hub du téléphone. Elle n'a pas son propre moteur : elle exécute le cœur Kotlin, compilé pour le navigateur (`libs/web`), dans un Web Worker, et lit sa sortie JSON du contrat pour la mettre en forme sur les lunettes, en français et en anglais. C'est le seul moyen de garder une implémentation unique validée par le contrat (ADR 0001) sans ajouter de serveur. Le Web Worker est imposé par les ports synchrones (ADR 0002) : le navigateur n'autorise les téléchargements synchrones que dans un worker.

## Options écartées

- **Réécrire le cœur en TypeScript** : une quatrième implémentation à tenir alignée sur le contrat, un chantier incompatible avec l'échéance de publication du challenge Even Hub (20 décembre 2026).
- **Déléguer à l'appli Android par un serveur HTTP local** : aucun recalcul et des favoris partagés, mais il faut deux applis, cela ne marche que sous Android, et le trafic HTTP en clair vers localhost depuis la vue web d'Even Hub n'est pas garanti.
- **Ajouter l'anglais et un format « lunettes » dans `presentation`** : cela aurait modifié le contrat, donc le script shell et le serveur MCP, pour les besoins d'une seule cible.

## Conséquences

- Even Hub recharge la page à chaque passage du téléphone en arrière-plan, et seul le stockage du SDK (des chaînes) persiste. Le référentiel est donc retéléchargé et réindexé en mémoire à chaque démarrage. Si cela dépasse quelques secondes sur le téléphone, on ne gardera dans le stockage du SDK que les lignes des favoris et des dernières recherches.
- L'appli lunettes demande une connexion à chaque démarrage, contrairement à l'appli Android, qui garde son référentiel hors ligne.
- Un changement du cœur se vérifie aussi dans la cible navigateur, dans le même monorepo.
