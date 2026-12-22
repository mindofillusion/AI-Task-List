# Essayer AI Task List 2.4.1 et ChatGPT Web 0.4.1

Cette préversion permet de tester le rapprochement des conversations Work et ChatGPT et l’enrichissement des informations par le navigateur. Les essais automatiques utilisent une page locale et des conversations fictives. Le comportement des interfaces internes de ChatGPT reste à confirmer avec votre compte.

## Préparer le navigateur de test

1. Installez l’archive Windows complète avec `Setup-AI-Task-List.ps1`. Une installation existante peut être mise à jour par la même commande. Le widget déjà importé dans iCUE peut lire le nouveau fichier.
2. Près de l’horloge Windows, faites un clic droit sur **AI Task List Collector**, puis choisissez **Ouvrir le navigateur de test**.
3. Le collecteur utilise Brave, ou Microsoft Edge si Brave est absent, avec un profil distinct stocké sous `%LOCALAPPDATA%\AI-Task-List\test-profile-brave` ou `test-profile-msedge`. Ce profil garde sa propre connexion. Connectez-vous à ChatGPT avec le même compte et le même espace de travail que sur l’autre PC.
4. Dans le panneau AI Task List ouvert dans un autre onglet, choisissez **Activer le suivi local**, puis **Activer l’enrichissement expérimental**.
5. Rechargez l’onglet ChatGPT. Comparez les états dans le panneau, dans la barre latérale et sur iCUE. Le mode de test charge l’extension fournie dans l’archive et prépare la messagerie native. Il fonctionne avant la publication dans les boutiques.

Le navigateur reste visible pour la connexion et les essais. L’extension ouvre le panneau à sa première installation. Vous pouvez aussi le retrouver avec l’icône de l’extension dans la barre du navigateur.

**Restriction du mode de test Brave/Edge :** l’extension fournie dans cette préversion n’est pas encore validée par une boutique. Le lancement avec le profil de test peut la charger, mais un rechargement depuis la page Extensions peut ensuite la désactiver si le mode développeur du profil est désactivé. Si le navigateur affiche cette restriction, ouvrez vous-même `brave://extensions` ou `edge://extensions`, activez le mode développeur et vérifiez que seule l’extension AI Task List souhaitée est activée. L’installateur ne modifie pas ce réglage de sécurité. Cette contrainte concerne le chargement de la préversion ; une installation future depuis la boutique ne suivra pas cette procédure.

Après une mise à jour des fichiers de l’extension de test, fermez toutes les fenêtres de ce profil de test, puis rouvrez-le avec le menu du collecteur. Si vous gardez le profil ouvert, rechargez l’extension depuis `brave://extensions` ou `edge://extensions`, puis rechargez ChatGPT. Un simple rechargement de ChatGPT ne recharge pas le composant d’arrière-plan de l’extension. Le profil de connexion et les préférences sont conservés.

## Diagnostic de l’enrichissement

Depuis la version 0.4.1, le fichier local `%USERPROFILE%\AI-Task-List\sources\chatgpt-web-<pid>.json` contient un objet `capture` en plus des tâches. Il présente des compteurs et non des copies des réponses. Les compteurs repartent à zéro au rechargement de la page. Fermer un onglet retire ses compteurs du total du profil.

- `listRequests` et `detailRequests` : réponses reçues pour une liste ou un détail de conversation sur les chemins reconnus.
- `otherRequests` : autres réponses GET sur le domaine ChatGPT et le préfixe `backend-api`. Seul le nombre est conservé ; ces réponses ne sont pas lues.
- `jsonResponses` et `detailResponses` : réponses JSON analysées ; `mappingResponses` : réponses contenant un graphe de messages avec un nœud courant.
- `modelResponses` et `effortResponses` : réponses contenant au moins une métadonnée explicite reconnue.
- `parseFailures` et `oversizedResponses` : réponses illisibles ou dépassant la limite de 8 Mio.

Si `detailRequests` n’augmente pas lorsqu’une conversation est ouverte puis rechargée, le détail n’a pas été reçu sur un chemin reconnu par cet observateur. Si `mappingResponses` augmente sans `modelResponses`, le parcours reconnu n’a trouvé aucun modèle explicite. Ces diagnostics permettent de distinguer les situations sans attribuer un modèle par supposition.

## Résultats à vérifier

| Action | Résultat attendu |
| --- | --- |
| Ouvrir ChatGPT alors qu’un résultat Work déjà lu figure dans la barre latérale | L’observation « lu » peut retirer la ligne conservée par le catalogue local, même si le navigateur n’a pas vu sa génération. |
| Lancer une demande sur l’autre PC | La tâche peut remonter par un marqueur de la barre latérale ou une réponse JSON de liste reçue dans le navigateur de test. |
| Ouvrir une conversation suivie | Si sa réponse JSON fournit un modèle ou un effort explicite, l’enrichissement les ajoute à la ligne du widget. |
| Lire le résultat sur l’autre appareil | La ligne disparaît lorsque le navigateur de test ou le catalogue local reçoit l’état lu correspondant. |
| Désactiver l’enrichissement | La lecture des réponses JSON s’arrête. Le suivi des marqueurs de la barre latérale continue si le suivi local reste activé. |
| Désactiver le suivi local | Les observations de cette extension cessent et son panneau se vide. Le collecteur continue de traiter ses autres sources. |

## Limites de cette préversion

### Résultat de l’essai sur compte réel du 3 décembre 2026

La reprise après activation manuelle de l’extension a été vérifiée : les deux options de suivi sont restées activées, un nouveau fichier de relais a été publié, les compteurs ont augmenté et une conversation terminée puis lue a été transmise avec l’état `idle`. La ligne correspondante était absente du fichier du widget.

En revanche, la demande suivante, lancée depuis l’autre PC, n’a pas été signalée active par ce relais. Pendant l’observation, la barre latérale et les listes reçues ont conservé un état inactif. La lecture de la conversation par l’outil de l’application indiquait elle aussi `idle` et un tour `completed`, avec un horaire de fin correspondant au court message annonçant la méthode. Le texte du résultat final n’est apparu dans cette source que plusieurs minutes après. La confirmation de la fin réelle a ensuite été apportée par l’utilisateur.

Cette observation montre que le statut de ce tour exposé par cette source ne suffisait pas à déterminer la fin du calcul. Elle ne démontre ni une règle générale du serveur, ni l’emplacement précis du défaut. Ne pas utiliser ce message intermédiaire, son horaire ou l’absence de marqueur dans la liste comme preuve qu’aucune génération n’est en cours sur un autre appareil.

Les compteurs ont également confirmé la réception de listes JSON, sans réponse de détail sur les chemins reconnus par l’observateur. Le modèle et l’effort sont restés inconnus. Le chargement initial de la page contient aussi des données intégrées au document ; l’absence d’interception d’un détail JSON ne prouve donc pas l’absence de métadonnées dans le site.

**Conclusion de validation :** le relais local et le retrait d’une ligne terminée ont été vérifiés ; la détection rapide de toutes les demandes distantes et l’enrichissement du modèle et de l’effort restent non validés. Cette préversion ne doit pas être présentée comme une solution complète à ces deux points. Les tests automatisés portent sur les contrats des exemples et ne remplacent pas cette vérification sur compte réel.

L’enrichissement observe les réponses JSON que le site reçoit normalement. Il n’interroge pas lui-même l’historique et ne force pas l’actualisation d’une conversation absente des données reçues. Pour provoquer une lecture normale, rechargez ChatGPT ou ouvrez la conversation concernée. Les états numériques reconnus sont ceux utilisés dans le catalogue étudié. Un état absent ou inconnu apporte seulement des métadonnées et ne permet pas de déclarer une conversation lue.

L’effort reste inconnu si la réponse ne l’expose pas. Le temps écoulé depuis la réception d’une réponse JSON ne remplace pas un chrono de calcul. La lecture entre appareils reste dépendante des mises à jour effectivement reçues. Une ligne encore présente ne prouve donc pas que le résultat n’a pas été lu ailleurs.

La lecture locale des états a aussi été adaptée à `.codex-global-state.sqlite`. Lorsque ce fichier existe, il remplace l’ancienne copie JSON pour cette lecture. Les bases de l’application sont ouvertes en lecture seule.

Pour revenir au suivi habituel, fermez le navigateur de test et désactivez le suivi dans son panneau. L’archive 2.2.0 permet de réinstaller la version précédente du collecteur si nécessaire.
