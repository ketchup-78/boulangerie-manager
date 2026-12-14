// Fonction « lire-document » : l'IA (Gemini gratuit) lit une facture fournisseur ou une fiche recette
// (photos ou PDF) et renvoie les lignes en données propres. Rien n'est enregistré ici : le site fait vérifier.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MAX_PAR_JOUR = 300;
const MAX_OCTETS_BASE64 = 14_000_000; // environ 10 Mo de fichiers au total
const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const rep = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const CONSIGNE_FACTURE = `Tu lis une facture ou un bon de livraison d'un fournisseur d'une boulangerie-pâtisserie (une ou plusieurs pages / photos).
Réponds UNIQUEMENT avec un objet JSON, sans autre texte :
{"fournisseur": "nom ou chaîne vide", "date": "AAAA-MM-JJ ou chaîne vide", "prix_en_ttc": false, "lignes": [
  {"designation": "nom court du produit, sans marque ni poids", "nb_unites": 2, "contenu_unitaire": 25, "unite_contenu": "kg", "total_ht": 54.60, "est_matiere": true}
]}
Règles :
- Une entrée par ligne de produit de la facture, dans l'ordre. N'invente aucune ligne.
- "nb_unites" = nombre de sacs / cartons / boîtes / pièces facturés. "contenu_unitaire" = quantité contenue dans UNE unité, avec "unite_contenu" parmi "kg", "g", "L", "mL", "pièce" (ex : sac de 25 kg → 25 et "kg" ; carton de 6 briques de 1 L → 6 et "L" ; 12 œufs → 12 et "pièce").
- Si la facture donne directement une quantité en kg ou en L (ex : « 50 kg à 1,20 €/kg »), mets nb_unites = 50, contenu_unitaire = 1, unite_contenu = "kg".
- Si le contenu n'est pas lisible, mets contenu_unitaire = null et unite_contenu = "".
- "total_ht" = montant total de la ligne, hors taxes, après remise. Si seuls des prix TTC sont affichés, donne les TTC et mets "prix_en_ttc": true.
- "est_matiere" = false pour transport, port, consigne, taxe, emballage, remise globale ; true pour les produits.
- Les nombres sont de vrais nombres (point décimal), pas du texte.`;

const CONSIGNE_RECETTE = `Tu lis une fiche recette de boulangerie-pâtisserie (photo ou PDF, une ou plusieurs pages).
Réponds UNIQUEMENT avec un objet JSON, sans autre texte :
{"nom_produit": "nom de la recette", "nombre_unites": 20, "poids_unite_g": 350, "ingredients": [
  {"nom": "nom court de l'ingrédient", "quantite": 1000, "unite": "g"}
], "methode": ["Pétrir 4 min en 1re vitesse puis 6 min en 2e vitesse", "Pointage 1 h à 24 °C"]}
Règles :
- "ingredients" : tous les ingrédients de la recette, dans l'ordre, avec la quantité totale du batch indiqué sur la fiche. "unite" parmi "g", "kg", "mL", "L", "pièce". Convertis cl et dl en mL. Pour une unité qui n'est pas dans cette liste (cuillère, pincée...), mets "unite": "autre".
- "nombre_unites" = nombre de pièces / pains / parts que donne la recette, ou null s'il n'est pas écrit. "poids_unite_g" = poids d'une pièce en grammes, ou null.
- "methode" : les étapes de fabrication écrites sur la fiche (pétrissage, température de base, pointage, pesée, façonnage, apprêt, cuisson, etc.), recopiées fidèlement, dans l'ordre, une entrée de texte par étape, en gardant les durées, vitesses et températures. Liste vide [] s'il n'y a aucune indication de méthode. N'invente rien.
- N'invente jamais un ingrédient ou une quantité illisible : saute la ligne.
- Les nombres sont de vrais nombres (point décimal), pas du texte.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const { fichiers, mode } = await req.json();
    if (mode !== "facture" && mode !== "recette") return rep({ erreur: "mode invalide" }, 400);
    if (!Array.isArray(fichiers) || !fichiers.length || fichiers.length > 8) return rep({ erreur: "fichiers invalides" }, 400);
    let total = 0;
    const parts: unknown[] = [];
    for (const f of fichiers) {
      if (!f || typeof f.data !== "string") return rep({ erreur: "fichier invalide" }, 400);
      total += f.data.length;
      const mime = ["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(f.mime) ? f.mime : "image/jpeg";
      parts.push({ inline_data: { mime_type: mime, data: f.data } });
    }
    if (total > MAX_OCTETS_BASE64) return rep({ erreur: "fichiers trop lourds" }, 413);

    const jour = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date());
    const { data: l } = await supabase.from("lectures_etiquettes").select("n").eq("jour", jour).maybeSingle();
    const n = l?.n || 0;
    if (n >= MAX_PAR_JOUR) return rep({ erreur: "limite du jour atteinte" }, 429);
    await supabase.from("lectures_etiquettes").upsert({ jour, n: n + 1 });

    const cleGemini = Deno.env.get("GEMINI_API_KEY");
    if (!cleGemini) return rep({ erreur: "lecture indisponible (pas de clé Gemini)" }, 503);
    const consigne = mode === "facture" ? CONSIGNE_FACTURE : CONSIGNE_RECETTE;

    // Plusieurs essais : Google change parfois ses modèles ou est surchargé (erreur 503).
    let texte = "", dernier = "", surcharge = false;
    const essais: [string, Record<string, unknown> | null, number][] = [
      ["gemini-flash-latest", { thinkingLevel: "low" }, 40000],
      ["gemini-flash-lite-latest", { thinkingLevel: "minimal" }, 25000],
      ["gemini-2.5-flash", { thinkingBudget: 0 }, 30000],
      ["gemini-flash-latest", null, 30000],
    ];
    const debut = Date.now();
    for (let i = 0; i < essais.length && !texte; i++) {
      const [modele, reflexion, delai] = essais[i];
      if (Date.now() - debut > 110000) break;
      let config: Record<string, unknown> = { responseMimeType: "application/json", maxOutputTokens: 8000, temperature: 0 };
      if (reflexion) config.thinkingConfig = reflexion;
      for (let tentative = 0; tentative < 2; tentative++) {
        try {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`, {
            method: "POST",
            headers: { "content-type": "application/json", "x-goog-api-key": cleGemini },
            body: JSON.stringify({ contents: [{ parts: [{ text: consigne }, ...parts] }], generationConfig: config }),
            signal: AbortSignal.timeout(delai),
          });
          if (r.ok) {
            const rj = await r.json();
            texte = (rj.candidates?.[0]?.content?.parts || []).map((p: any) => p.thought ? "" : (p.text || "")).join("");
            if (!texte) dernier += " | " + modele + " vide";
            break;
          }
          const corps = (await r.text()).slice(0, 200).replace(/\s+/g, " ");
          dernier += " | " + modele + " " + r.status + " " + corps.slice(0, 80);
          // Réglage de réflexion refusé : on réessaie le même modèle sans ce réglage
          if (r.status === 400 && /think/i.test(corps) && config.thinkingConfig) { config = { ...config }; delete config.thinkingConfig; continue; }
          if (r.status === 503 || r.status === 429) { surcharge = true; await new Promise((ok) => setTimeout(ok, 1500)); }
          break;
        } catch (e) { dernier += " | " + modele + " " + (e as Error).message; break; }
      }
    }
    if (!texte && surcharge) return rep({ erreur: "Le service de lecture de Google est surchargé en ce moment. Réessaie dans quelques minutes.", surcharge: true, detail: dernier }, 503);
    if (!texte) return rep({ erreur: "La lecture n'a pas marché. Réessaie, ou passe à la suivante.", detail: dernier }, 502);
    const m = texte.match(/\{[\s\S]*\}/);
    if (!m) return rep({ erreur: "réponse illisible" }, 502);
    const o = JSON.parse(m[0]);
    const nb = (v: unknown) => { const x = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(",", ".")); return isFinite(x) ? x : null; };
    const txt = (v: unknown, max: number) => String(v ?? "").slice(0, max);

    if (mode === "facture") {
      const lignes = (Array.isArray(o.lignes) ? o.lignes : []).slice(0, 80).map((x: any) => ({
        designation: txt(x.designation, 80),
        nb_unites: nb(x.nb_unites),
        contenu_unitaire: nb(x.contenu_unitaire),
        unite_contenu: ["kg", "g", "L", "mL", "pièce"].includes(x.unite_contenu) ? x.unite_contenu : "",
        total_ht: nb(x.total_ht),
        est_matiere: x.est_matiere !== false,
      })).filter((x: any) => x.designation);
      return rep({ fournisseur: txt(o.fournisseur, 60), date: /^\d{4}-\d{2}-\d{2}$/.test(o.date || "") ? o.date : "", prix_en_ttc: o.prix_en_ttc === true, lignes });
    }
    const ingredients = (Array.isArray(o.ingredients) ? o.ingredients : []).slice(0, 60).map((x: any) => ({
      nom: txt(x.nom, 80), quantite: nb(x.quantite),
      unite: ["g", "kg", "mL", "L", "pièce", "autre"].includes(x.unite) ? x.unite : "autre",
    })).filter((x: any) => x.nom && x.quantite !== null);
    const methode = (Array.isArray(o.methode) ? o.methode : []).slice(0, 40).map((x: unknown) => txt(x, 700).trim()).filter((x: string) => x);
    return rep({ nom_produit: txt(o.nom_produit, 80), nombre_unites: nb(o.nombre_unites), poids_unite_g: nb(o.poids_unite_g), ingredients, methode });
  } catch (e) {
    return rep({ erreur: "erreur : " + (e as Error).message }, 500);
  }
});
