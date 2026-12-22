# Historique des versions

## AI Task List 2.4.1

- Le collecteur reconnaît le point bleu « Non lu » dans le libellé accessible des conversations, y compris les discussions épinglées. Le widget conserve ces lignes avec la mention « Terminé · non lu » jusqu’à leur lecture.

## AI Task List 2.4.0

- Sous Windows, le collecteur complète le catalogue local avec les indicateurs de la barre latérale de ChatGPT ou Codex. Il ignore les correspondances ambiguës.
- Le widget distingue les réglages du sélecteur de modèle et le temps minimal depuis la détection. [Fonctionnement et limites](docs/fr/limitations.md)

## Préversion AI Task List 2.3.1 et extension 0.4.1

- Un titre précis reçu en JSON remplace « New chat » sans attendre que le titre provisoire change dans les marqueurs d’activité. Les mises à jour de liste ne suppriment plus le modèle et l’effort déjà reçus dans la même page.
- L’observation de la barre latérale prime sur un ancien état JSON pour éviter qu’un instantané « En cours » bloque ensuite le retrait d’une ligne lue.
- L’enrichissement accepte aussi les réponses enveloppées dans `conversation` ou `data`, les chemins de détail préfixés par `f/` et le champ d’effort explicite `thinking_effort`. Une requête commencée avant le chargement des options peut être traitée si le consentement est actif à la réception de sa réponse.
- Des compteurs locaux de diagnostic distinguent les réponses de liste, de détail et celles contenant des métadonnées. Ils ne contiennent ni texte des messages, ni en-têtes HTTP, ni URL et ne sont pas transmis à un serveur. Ils restent soumis à l’activation de l’enrichissement.
- Les essais du compte réel ont confirmé la remontée du titre et de l’activité depuis l’autre PC, mais pas encore celle du modèle et de l’effort.

## Préversion AI Task List 2.3.0 et extension 0.4.0

- Une observation du navigateur peut actualiser une conversation Work issue de ChatGPT. Les tâches Work exécutées localement conservent leur propre source d’état.
- Les lignes déjà lues sont observées dès l’ouverture du navigateur. La lecture des états locaux privilégie le nouveau stockage SQLite lorsqu’il existe.
- Un enrichissement expérimental, activé séparément, extrait les métadonnées des réponses JSON déjà reçues par le site. Le modèle et l’effort s’affichent uniquement lorsqu’ils sont fournis.
- Le menu du collecteur peut ouvrir Brave ou Edge avec un profil distinct et l’extension de test. [Mode d’emploi et limites du test](browser/TESTING.md)

## AI Task List 2.2.0

- Le collecteur apparaît dans la zone de notification Windows, avec une icône contrastée. Il redémarre le travail de collecte au réveil ou lorsque le fichier d’état cesse de se mettre à jour. Son menu permet aussi de le redémarrer manuellement.
- Le menu prépare le relais de ChatGPT Web pour le navigateur sélectionné ou pour tous les navigateurs détectés. Il ouvre la fiche officielle lorsqu’elle est renseignée dans le catalogue et signale les fiches en attente.
- L’archive Windows réunit le collecteur, le widget et la configuration du navigateur. Le widget 2.1.0 déjà importé peut lire le nouveau fichier d’état.
- Une réorientation pendant une demande conserve le compteur de cette demande. Le widget continue d’afficher le temps de l’objectif lorsqu’il est disponible.

## Extension ChatGPT Web 0.3.0

- Le suivi local se commande dans le panneau de l’extension et reste désactivé avant le premier accord. Le panneau affiche les états visibles dans la barre latérale de ChatGPT.
- L’extension envoie les identifiants, titres et états au collecteur Windows par messagerie native. Elle exclut les fenêtres privées. Le suivi d’une conversation distante dépend de ce que le navigateur connecté affiche.
- Les paquets et les visuels de soumission sont prêts pour Chrome Web Store, Edge Add-ons et Mozilla Add-ons. L’activation depuis le menu dépend de la validation des fiches et de l’ajout de leurs identifiants.

[Installation Windows](README.fr.md#installer-sous-windows) · [Guide du widget](docs/fr/widget.md) · [Publication de l’extension](browser/PUBLICATION.md) · [Confidentialité](PRIVACY.md)
