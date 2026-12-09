// Envoie les mails en attente (table courriels) : confirmation de demande, passage prévu, intervention faite, refus.
// Appelée par l'appli (bureau, chauffeur, formulaire public) après chaque action qui peut créer un mail :
// elle ne fait que vider la file, rien d'autre ; l'appeler sans raison ne fait rien.
// Secrets (Supabase > Edge Functions > Secrets) :
//   MAIL_FOURNISSEUR : brevo (par défaut) ou resend
//   MAIL_CLE         : clé d'API du service d'envoi
//   MAIL_EXPEDITEUR  : adresse d'envoi validée chez le service (ex. notifications@itinerez.fr)
//   SITE_URL         : adresse du site pour les liens de suivi (par défaut https://itinerez.vercel.app)
// Sans MAIL_CLE, les mails restent « en attente » (lisibles par le bureau) et partiront une fois la clé posée.
// Déploiement : supabase functions deploy courriels --no-verify-jwt
import { createClient } from "npm:@supabase/supabase-js@2.119.2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const fournisseur = (Deno.env.get("MAIL_FOURNISSEUR") ?? "brevo").toLowerCase();
const cle = Deno.env.get("MAIL_CLE") ?? "";
const expediteur = Deno.env.get("MAIL_EXPEDITEUR") ?? "";
const site = (Deno.env.get("SITE_URL") ?? "https://itinerez.vercel.app").replace(/\/$/, "");

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const rep = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, "Content-Type": "application/json" } });

type Mail = { a: string; sujet: string; texte: string; nom: string; repondre: string };
const echapper = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const html = (t: string) =>
  `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1d2a26">${
    echapper(t).replace(/(https:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, "<br>")
  }</div>`;

async function envoyer(m: Mail) {
  if (fournisseur === "resend") {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${cle}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: `${m.nom} <${expediteur}>`, to: [m.a], subject: m.sujet, text: m.texte, html: html(m.texte), ...(m.repondre ? { reply_to: m.repondre } : {}) }),
    });
    if (!r.ok) throw new Error(`Resend ${r.status} ${(await r.text()).slice(0, 300)}`);
    return;
  }
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": cle, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { name: m.nom, email: expediteur }, to: [{ email: m.a }], subject: m.sujet,
      textContent: m.texte, htmlContent: html(m.texte), ...(m.repondre ? { replyTo: { email: m.repondre } } : {}),
    }),
  });
  if (!r.ok) throw new Error(`Brevo ${r.status} ${(await r.text()).slice(0, 300)}`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!cle || !expediteur) return rep({ envoyes: 0, configure: false });
  const { data, error } = await db.from("courriels")
    .select("id, a, sujet, texte, essais, demandes(suivi), entreprises(nom, contact_email)")
    .eq("statut", "attente").lt("essais", 5).order("cree_le").limit(40);
  if (error) return rep({ erreur: error.message }, 500);
  let envoyes = 0;
  for (const c of data ?? []) {
    // deno-lint-ignore no-explicit-any
    const x = c as any;
    // Réservé tout de suite : deux appels simultanés n'envoient pas deux fois le même mail.
    const { data: pris } = await db.from("courriels").update({ essais: x.essais + 1 }).eq("id", x.id).eq("essais", x.essais).eq("statut", "attente").select("id");
    if (!pris?.length) continue;
    const lien = x.demandes?.suivi ? `${site}/demande.html?s=${x.demandes.suivi}` : site;
    try {
      await envoyer({ a: x.a, sujet: x.sujet, texte: x.texte.replaceAll("{{lien}}", lien), nom: x.entreprises?.nom ?? "Itinerez", repondre: x.entreprises?.contact_email ?? "" });
      await db.from("courriels").update({ statut: "envoye", envoye_le: new Date().toISOString(), erreur: "" }).eq("id", x.id);
      envoyes++;
    } catch (e) {
      const fin = x.essais + 1 >= 5;
      await db.from("courriels").update({ statut: fin ? "erreur" : "attente", erreur: String((e as Error).message).slice(0, 500) }).eq("id", x.id);
    }
  }
  return rep({ envoyes, configure: true });
});
