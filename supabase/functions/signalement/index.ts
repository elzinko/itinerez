// Signalement d'un bug depuis une version de test (dev, recette, aperçu de branche).
// Enregistre le signalement (et sa capture d'écran) puis ouvre une issue GitHub qui porte
// la version exacte (commit, branche) : on sait tout de suite quel code est en cause.
// Secrets : GITHUB_TOKEN (jeton « fine-grained » limité au dépôt, droit Issues en écriture),
//           GITHUB_REPO (défaut elzinko/itinerez), RELAIS_ORIGINES (adresses autorisées, facultatif).
// Sans GITHUB_TOKEN, le signalement est seulement enregistré en base.
// Déploiement : supabase functions deploy signalement --no-verify-jwt
import { createClient } from "npm:@supabase/supabase-js@2.119.2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const ORIGINES = new RegExp(
  Deno.env.get("RELAIS_ORIGINES") ??
    "^(https://itinerez-[a-z0-9-]+-thomas-coudercs-projects\\.vercel\\.app|https://itinerez-(recette|dev)\\.vercel\\.app|http://localhost(:[0-9]+)?)$",
);
const DEPOT = Deno.env.get("GITHUB_REPO") ?? "elzinko/itinerez";
const JETON_GH = Deno.env.get("GITHUB_TOKEN") ?? "";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const rep = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const court = (v: unknown, n: number) => String(v ?? "").slice(0, n);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return rep({ erreur: "Méthode non permise" }, 405);
  const origine = req.headers.get("origin") ?? "";
  if (!ORIGINES.test(origine)) return rep({ erreur: "Signalement possible seulement depuis une version de test." }, 403);
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { return rep({ erreur: "Demande illisible." }, 400); }
  const description = court(b.description, 5000).trim();
  if (description.length < 3) return rep({ erreur: "Décrivez le problème en quelques mots." }, 400);
  const version = (b.version && typeof b.version === "object") ? b.version as Record<string, string> : {};
  const contexte = (b.contexte && typeof b.contexte === "object") ? b.contexte : {};
  // Auteur : e-mail vérifié si le bureau est connecté, sinon le nom donné par l'appli chauffeur.
  let auteur: string | null = court(b.auteur, 120) || null;
  const jeton = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (jeton && jeton.split(".").length === 3) {
    const { data } = await db.auth.getUser(jeton);
    if (data?.user?.email) auteur = data.user.email;
  }
  const { data: ligne, error } = await db.from("signalements").insert({
    description, page: court(b.page, 500), origine, version, contexte, auteur,
  }).select("id").single();
  if (error) return rep({ erreur: error.message }, 500);

  // Capture d'écran (JPEG ou PNG en data URL), rangée dans le stockage privé.
  let lienCapture = "";
  const m = String(b.capture ?? "").match(/^data:image\/(jpeg|png);base64,(.+)$/);
  if (m && m[2].length < 4_000_000) {
    const chemin = `${new Date().toISOString().slice(0, 10)}/${ligne.id}.${m[1] === "png" ? "png" : "jpg"}`;
    const octets = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
    const up = await db.storage.from("signalements").upload(chemin, octets, { contentType: `image/${m[1]}` });
    if (!up.error) {
      await db.from("signalements").update({ capture: chemin }).eq("id", ligne.id);
      const s = await db.storage.from("signalements").createSignedUrl(chemin, 60 * 60 * 24 * 180);
      lienCapture = s.data?.signedUrl ?? "";
    }
  }

  let issue = "";
  if (JETON_GH) {
    const commit = court(version.commit, 40), branche = court(version.branche, 120);
    const env = version.env === "production" ? "prod" : (branche || "test");
    const titre = `[${court(env, 40)}] ${description.split("\n")[0].slice(0, 80)}`;
    const corps = [
      description,
      "",
      "| | |",
      "|---|---|",
      `| Page | ${court(origine, 200)}${court(b.page, 300)} |`,
      `| Version | \`${branche || "?"}\` @ ${commit ? `${commit.slice(0, 7)} (https://github.com/${DEPOT}/commit/${commit})` : "inconnue"} |`,
      `| Déploiement | ${court(version.deploiement, 200)} |`,
      `| Auteur | ${auteur ?? "anonyme"} |`,
      `| Signalement | ${ligne.id} |`,
      lienCapture ? `\n![Capture](${lienCapture})` : "",
      "",
      "<details><summary>Contexte technique</summary>\n\n```json\n" + JSON.stringify(contexte, null, 2).slice(0, 6000) + "\n```\n</details>",
    ].join("\n");
    const r = await fetch(`https://api.github.com/repos/${DEPOT}/issues`, {
      method: "POST",
      headers: { Authorization: `Bearer ${JETON_GH}`, Accept: "application/vnd.github+json", "User-Agent": "itinerez-signalement" },
      body: JSON.stringify({ title: titre, body: corps, labels: ["bug", "signalement"] }),
    });
    if (r.ok) {
      issue = (await r.json()).html_url ?? "";
      await db.from("signalements").update({ issue_url: issue }).eq("id", ligne.id);
    }
  }
  return rep({ id: ligne.id, issue });
});
