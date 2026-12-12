# Branches, recette et production

| Branche | Adresse | Pour qui |
|---|---|---|
| branche de travail (`claude/…`) | aperçu Vercel `itinerez-git-<branche>-thomas-coudercs-projects.vercel.app` | Thomas, pour essayer une nouveauté |
| `recette` | `https://itinerez-recette.vercel.app` | Thomas et les utilisateurs qui testent avant la mise en ligne |
| production | `https://itinerez.vercel.app` | tous les clients |

## Le chemin d'une nouveauté

1. Une nouveauté se fait sur sa branche de travail. La pull request vise `recette`.
2. Thomas l'essaie sur l'aperçu de la branche, puis fusionne la pull request dans `recette`.
3. Les utilisateurs testent sur l'adresse de recette, qui ne bouge plus tant qu'on n'y fusionne rien.
4. Quand la recette est validée, on la met en production (pull request `recette` → `main`, puis déploiement production).
5. Une correction urgente de production part de `main`, puis est reportée dans `recette`.

## Mise en place (une seule fois, par Thomas)

- Vercel → projet itinerez → Settings → Domains → *Add* : `itinerez-recette.vercel.app`, branche Git `recette`.
  Une adresse ajoutée ainsi est publique (la protection Vercel ne s'applique qu'aux adresses générées), comme `itinerez.vercel.app`.
- Supabase → Authentication → URL Configuration → *Redirect URLs* : ajouter
  `https://itinerez-recette.vercel.app/**` et `https://*-thomas-coudercs-projects.vercel.app/**`,
  pour que les liens reçus par e-mail (confirmation, mot de passe oublié) reviennent sur la bonne version.

La recette et les aperçus utilisent la même base Supabase que la production : les comptes, les fiches et les codes chauffeur sont les mêmes partout.
Une migration essayée sur une branche touche donc la base de production.

## Se connecter sur un aperçu sans retaper son mot de passe

Chaque aperçu a sa propre adresse, donc sa propre mémoire de connexion : il faudrait se reconnecter à chaque branche.
Sur une version de test, la page de connexion propose **« Reprendre ma session de la recette »** (et sur la recette : **« … de la production »**).

- Bureau : le bouton ouvre `relais.html` sur la recette, où vous êtes déjà connecté. Un clic sur « Ouvrir connecté » demande à la fonction `relais`
  un lien à usage unique pour votre propre compte, valable seulement vers une adresse de test d'Itinerez. L'aperçu l'échange contre sa propre session :
  la session de la recette reste ouverte.
- Chauffeur : sous « Continuer », le bouton « Reprendre mon chauffeur de la recette » recopie le chauffeur connecté sur la recette.
  « Sortir » sur l'aperçu ne déconnecte pas la recette.
- Rien de tout cela n'apparaît sur `itinerez.vercel.app`.

Les adresses autorisées sont dans `app/lib/config.js` (`relaisOrigines`, pour l'affichage) et dans la fonction `supabase/functions/relais`
(vérification réelle, modifiable par le secret `RELAIS_ORIGINES`).
Déploiement de la fonction : `supabase functions deploy relais --no-verify-jwt`.
