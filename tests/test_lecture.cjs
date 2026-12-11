// node tests/test_lecture.cjs : lecture d'une fiche (texte OCR ou PDF) et import Excel.
const assert = require("node:assert/strict");
global.aPos = (p) => p && p.lat != null;
const L = require("../app/lib/lecture.js");

let f = L.ficheDepuisTexte(`FICHE CLIENT
Nom : MARTIN   Prénom : Claire
12 rue Grande
77430 Champagne-sur-Seine
Tél : 06 12 34 56 78
claire.martin@exemple.fr
Infos : Digicode 4512B, bac dans la cour`);
assert.equal(f.nom, "Martin"); assert.equal(f.prenom, "Claire");
assert.equal(f.tel, "06 12 34 56 78"); assert.equal(f.email, "claire.martin@exemple.fr");
assert.equal(f.adr, "12 rue Grande"); assert.equal(f.cp, "77430"); assert.equal(f.ville, "Champagne-sur-Seine");
assert.equal(f.infos, "Digicode 4512B, bac dans la cour");

f = L.ficheDepuisTexte(`Mme Nadia LEFEVRE\n8 allée des Tilleuls, 77250 Moret-Loing-et-Orvanne\nPortable +33 6 00 00 00 03`);
assert.equal(f.nom, "Lefevre"); assert.equal(f.prenom, "Nadia"); assert.equal(f.tel, "06 00 00 00 03");
assert.equal(f.adr, "8 allée des Tilleuls"); assert.equal(f.cp, "77250");

assert.equal(L.colonneDevinee("Tél portable"), "tel");
assert.equal(L.colonneDevinee("CP"), "cp");
assert.equal(L.colonneDevinee("Prénom"), "prenom");
assert.equal(L.colonneDevinee("NOM"), "nom");
assert.equal(L.colonneDevinee("Commentaire"), "infos");
const tab = { tete: ["NOM", "Prénom", "Tél", "Adresse"], corps: [["Blanc", "Hugo", "0600000014", "6 avenue Paul Doumer 77590 Bois-le-Roi"], ["", "", "", ""]] };
const r = L.lignesVersFiches(tab, ["nom", "prenom", "tel", "adr"]);
assert.equal(r.length, 1); assert.equal(r[0].tel, "06 00 00 00 14"); assert.equal(r[0].cp, "77590"); assert.equal(r[0].adr, "6 avenue Paul Doumer");
assert.equal(L.cleTel("+33 6 00 00 00 14"), "0600000014");
// Fiche à étiquettes avec champs propres au type (texte OCR réel d'une fiche d'enlèvement, parties manuscrites bruitées).
const ocr = "Nom : FLORES\n\nPrénom : PASCALE\n\nAdresse : 45 BIS RUE DU BOIS BAUDOIN\nCode postal : 77930\n\nVille : CELY EN BIERE\n\nTéléphone : 06 78 54 97 32\n\nDate d'appel : 02/1 2/2026\nDate d'intervention : 02/12/2026\nMatin / Après-midi : Après-midi\nHeure prévue :\n\nN° pièce : ALLO-10130\n\nVolume estimé 3,00\n\nInertes (gravats) : 1000\nN° de carnet :  Ho>\nEspèces :          ie =)\nSIRET 44479663500019 Tél, 01 64 23 35 54";
const fa = L.ficheDepuisTexte(ocr);
assert.equal(fa.cp, "77930"); assert.equal(fa.ville, "Cely En Biere"); assert.equal(fa.tel, "06 78 54 97 32"); assert.equal(fa.adr, "45 BIS RUE DU BOIS BAUDOIN");
const champs = [{ id: "a", libelle: "Date d'appel", type: "date", qui: "bureau" }, { id: "b", libelle: "Date d'intervention", type: "date", qui: "voit" },
  { id: "c", libelle: "Matin / Après-midi", type: "choix", options: ["Matin", "Après-midi"], qui: "voit" }, { id: "d", libelle: "Heure prévue", type: "heure", qui: "voit" },
  { id: "e", libelle: "N° pièce", type: "texte", qui: "voit" }, { id: "f", libelle: "Volume estimé", type: "nombre", qui: "voit" },
  { id: "g", libelle: "Inertes (gravats)", type: "nombre", qui: "remplit" }, { id: "h", libelle: "N° de carnet", type: "texte", qui: "remplit" }];
assert.deepEqual(L.champsDepuisTexte(ocr, champs), { a: "2026-12-02", b: "2026-12-02", c: "Après-midi", e: "ALLO-10130", f: 3 });

// Matériel d'un bon d'intervention (livraison / reprise), texte OCR réel avec numéros manuscrits à côté.
const cat = ["BAC 140 OM", "BAC 140 JA", "BAC 240 OM", "BAC 500 OM", "BAC 660 OM", "Composteur AUTO 800", "BIO SEAU"];
const bon = `N° fiche : 20261211-67
Nom :  RESIDENCE CAHEN MICHEL 1 5 SQUARE CAHEN
) LIVRAISON 30 BIOSEAU GRATUITS
| |               Livraison
f1               1 ComposteurAUTO800 | LE MATIN
2 BAC 500 OM    995181 (251024)
Composteur AUTO 800
Reprise   811370 (153316)
2 BAC 660 OM    764485   (140219)
1 coût d'intervention
VENEUX LES SABLONS
ACTIONS FAITES`;
assert.deepEqual(L.materielDepuisTexte(bon, cat), [
  { a: "Composteur AUTO 800", q: 1, sens: "l" }, { a: "BAC 500 OM", q: 2, sens: "l" },
  { a: "Composteur AUTO 800", q: null, sens: "l" }, { a: "BAC 660 OM", q: 2, sens: "r" }]);
// Article hors catalogue : gardé tel qu'écrit, sans le manuscrit.
assert.deepEqual(L.materielDepuisTexte("Livraison\n1 BAC 770 JA   12345 (678)\n1 coût d'intervention", cat), [{ a: "BAC 770 JA", q: 1, sens: "l" }]);
assert.deepEqual(L.champsDepuisTexte("Livraison\n30 BIO SEAU", [{ id: "m", libelle: "Matériel", type: "materiel", options: cat, qui: "voit" }]), { m: [{ a: "BIO SEAU", q: 30, sens: "l" }] });

// Feuille de route (texte OCR réel) : arrêts numérotés, sans le retour au dépôt ni les distances ; bon manquant signalé.
const feuille = `ô 08:00          à Route de Montereau 77670 vernou la celle
ô  08:05-4       1. 3 RUE LA FONTAINE, 77670, ST MAMMES - 3 Rue La Fontaine, 77670 Saint-Mammès, France
& 08:24-9,1 3. 46 AVENUE GEORGES CLEMENCEAU, 77250, MORET SUR LOING - 46 Avenue Georges Clemenceau,
@ 08:30-9.3 4.80 AVENUE GEORGES CLEMENCEAU, 77250, MORET SUR LOING - 80 Avenue Georges Clemenceau,
& 08:49 --         7.1 SENTIER ELOQUE, 77250, VENEUX LES SABLONS - Veneux-les-Sablons, Moret-Loing-et-Orvanne,
11.4 km           77250 Moret-Loing-et-Orvanne, France
@ 09:01-13 9.1-5 SQUARE CAHEN MICHEL, 77250, VENEUX LES SABLONS - 1 Square Cahen Michel, 77250 Moret-
& 09:23-         11. Route de Montereau 77670 vernou la celle - Route de Montereau, 77670 Vernou-la-Celle-sur-Seine,`;
assert.deepEqual(L.arretsFeuille(feuille).map((a) => a.n), [1, 3, 4, 7, 9]);
assert.deepEqual(L.arretsFeuille("Nom : MARTIN\n12 rue Grande\n77430 Champagne"), []);
const bonsLus = [
  { adr: "3 RUE LA FONTAINE", texte: "N° fiche : 20261211-64" }, { adr: "46 AVENUE GEORGES CLEMENCEAU", texte: "N° fiche : 20261211-62" },
  { adr: "1 SENTIER ELOQUE", texte: "N° fiche : 20261211-60" }, { adr: "5 SQUARE CAHEN pre SGBUARE", texte: "N° fiche : 20261211-67" }];
const al = L.controleBons([L.arretsFeuille(feuille)], bonsLus);
assert.equal(al.length, 2);
assert.match(al[0], /Arrêt n° 4 .*80 AVENUE GEORGES CLEMENCEAU/);
assert.match(al[1], /20261211-61, 20261211-63, 20261211-65, 20261211-66/);

// Type deviné d'après le texte d'une fiche
const TYS = [{ id: "pav", nom: "Bac PAV" }, { id: "allo", nom: "Allô déchets" }, { id: "col", nom: "Collecte à domicile" },
  { id: "liv", nom: "Livraison de bacs et composteurs", champs: [{ type: "materiel", options: ["BAC 240 OM", "Composteur AUTO 800"] }] }];
assert.equal(L.typeDepuisTexte("BON D'INTERVENTION\nLivraison\n1 BAC 240 OM\nReprise", TYS), "liv");
assert.equal(L.typeDepuisTexte("Collecte à domicile : encombrants, 2 m3", TYS), "col");
assert.equal(L.typeDepuisTexte("Mme Martin 3 rue des Lilas", TYS), "");
console.log("lecture : OK");
