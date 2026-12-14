/* Réglages du service. La clé Supabase « publishable » (ou anon) est publique par nature :
   la sécurité vient des règles d'accès (RLS) de la base. */
const CONFIG={
 marque:"Itinerez",
 supabaseUrl:"https://lslqvckxsqxpvslfogis.supabase.co",
 supabaseCle:"sb_publishable_rjT-XMGprEeL0Ir4goMNvw_krDLdQnw",
 // Moteur de routage Valhalla (OpenStreetMap, sans clé). Laisser vide : serveur public FOSSGIS.
 routage:"",
 prix:"X €",  // prix affiché en attendant le tarif définitif
 essaiJours:14,
 // Paiement : prestataire interchangeable, voir lib/facturation.js. Vide : pas de paiement en ligne.
 // Stripe : lienAbonnement = Payment Link de l'abonnement mensuel, lienGestion = lien du portail client.
 paiement:{fournisseur:"stripe",lienAbonnement:"",lienGestion:""},
 // Mesure d'audience et erreurs (PostHog UE), chargée seulement après accord (lib/suivi.js).
 // La clé de projet PostHog est publique par nature (elle ne permet que d'envoyer des événements).
 posthog:{cle:"phc_PWYqwujCAFRrqo59xLHkIaqYiUkv2PVW0fNH0XrWTbM",hote:"https://eu.i.posthog.com"},
 // Fonctions serveur (Supabase Edge Functions) : résiliation, portail de paiement, suppression du compte.
 fonctions:true,
 // Adresses fixes. dev : nouveautés intégrées ; recette : essais avec les utilisateurs avant la production.
 adresses:{prod:"https://itinerez.vercel.app",recette:"https://itinerez-recette.vercel.app",dev:"https://itinerez-dev.vercel.app"},
 // Versions de test qui peuvent reprendre une session ouverte ailleurs (relais.html, fonction « relais »).
 // Le serveur refait la vérification : cette copie sert seulement à afficher un message clair.
 relaisOrigines:"^(https://itinerez-[a-z0-9-]+-thomas-coudercs-projects\\.vercel\\.app|https://itinerez-(recette|dev)\\.vercel\\.app|http://localhost(:[0-9]+)?)$",
 contact:""
};
