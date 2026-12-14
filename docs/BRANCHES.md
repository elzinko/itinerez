# Branches : dev, recette (staging) et production

| Branche | Adresse | Pour qui |
|---|---|---|
| branche de travail (`claude/…`) | aperçu Vercel `itinerez-git-<branche>-thomas-coudercs-projects.vercel.app` | Thomas, pour essayer une nouveauté |
| `dev` | `https://itinerez-dev.vercel.app` | Thomas : toutes les nouveautés acceptées, ensemble |
| `recette` (staging) | `https://itinerez-recette.vercel.app` | les utilisateurs qui testent avant la mise en ligne |
| `main` (production) | `https://itinerez.vercel.app` | tous les clients |

## Le chemin d'une nouveauté

1. Une nouveauté se fait sur sa branche de travail. La pull request vise `dev`.
2. Thomas l'essaie sur l'aperçu de la branche, puis fusionne la pull request dans `dev`.
3. Quand `dev` est stable, pull request `dev` → `recette` : les utilisateurs testent sur la recette, qui ne bouge plus tant qu'on n'y fusionne rien.
4. Quand la recette est validée, pull request `recette` → `main` : Vercel met en production.
5. Une correction urgente part de `main`, puis est reportée dans `recette` et `dev`.

## Mise en place (une seule fois, par Thomas)

- Vercel → projet itinerez → Settings → Git : relier le dépôt GitHub `elzinko/itinerez` (branche de production : `main`).
- Vercel → Settings → Domains → *Add Existing* : `itinerez-dev.vercel.app` (Preview, branche `dev`) et `itinerez-recette.vercel.app` (Preview, branche `recette`).
  Une adresse ajoutée ainsi est publique (la protection Vercel ne s'applique qu'aux adresses générées), comme `itinerez.vercel.app`.
- Supabase → Authentication → URL Configuration → *Redirect URLs* : ajouter
  `https://itinerez-recette.vercel.app/**`, `https://itinerez-dev.vercel.app/**` et `https://*-thomas-coudercs-projects.vercel.app/**`,
  pour que les liens reçus par e-mail (confirmation, mot de passe oublié) reviennent sur la bonne version.

Dev, la recette et les aperçus utilisent la même base Supabase que la production : les comptes, les fiches et les codes chauffeur sont les mêmes partout.
Une migration essayée sur une branche touche donc la base de production.

## Se connecter sur un aperçu sans retaper son mot de passe

Chaque aperçu a sa propre adresse, donc sa propre mémoire de connexion : il faudrait se reconnecter à chaque branche.
Sur une version de test, la page de connexion propose de reprendre la session ouverte un cran au-dessus :
sur un aperçu de branche **« Reprendre ma session de dev »**, sur dev **« … de la recette »**, sur la recette **« … de la production »**.

- Bureau : le bouton ouvre `relais.html` sur l'adresse du dessus, où vous êtes déjà connecté. Un clic sur « Ouvrir connecté » demande à la fonction `relais`
  un lien à usage unique pour votre propre compte, valable seulement vers une adresse de test d'Itinerez. L'aperçu l'échange contre sa propre session :
  la session d'origine reste ouverte.
- Chauffeur : sous « Continuer », le bouton « Reprendre mon chauffeur … » recopie le chauffeur connecté sur l'adresse du dessus.
  « Sortir » sur la version de test ne déconnecte pas l'adresse d'origine.
- Rien de tout cela n'apparaît sur `itinerez.vercel.app`.

Les adresses autorisées sont dans `app/lib/config.js` (`relaisOrigines`, pour l'affichage) et dans la fonction `supabase/functions/relais`
(vérification réelle, modifiable par le secret `RELAIS_ORIGINES`).
Déploiement de la fonction : `supabase functions deploy relais --no-verify-jwt`.
