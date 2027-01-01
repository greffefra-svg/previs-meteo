import { supabase } from "./supabase-client.js";
let vols = [];
let moisAffiche;
let dateSelectionnee = null;

const calendrier = document.getElementById("calendrier-vols");
const liste = document.getElementById("liste-vols");

function formaterDate(date) {
    const [annee, mois, jour] = date.split("-");
    return `${jour}/${mois}/${annee}`;
}

function dateLocale(annee, mois, jour) {
    return [
        annee,
        String(mois + 1).padStart(2, "0"),
        String(jour).padStart(2, "0")
    ].join("-");
}

function echapper(texte) {
    return String(texte ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caractere]);
}

async function chargerVols() {

    calendrier.innerHTML = "<p>Chargement du calendrier...</p>";

    const { data, error } = await supabase
        .from("vols")
        .select(`
            id,
            numero_vol,
            date,
            titre,
            site_id,
			type_montee,
            sites ( nom )
        `)
        .order("date", { ascending: false });

    if (error) {
        console.error(error);
        calendrier.textContent = "Erreur de chargement : " + error.message;
        return;
    }

   vols = data;

// Récupération des photos et traces associées aux vols

const idsVols = vols.map(vol => vol.id);

const [resultatPhotos, resultatTraces] = await Promise.all([

    supabase
        .from("vol_photos")
        .select("vol_id")
        .in("vol_id", idsVols),

    supabase
        .from("vol_igc_traces")
        .select("vol_id")
        .in("vol_id", idsVols)

]);

if (resultatPhotos.error) {
    console.error("Erreur récupération photos :", resultatPhotos.error);
}

if (resultatTraces.error) {
    console.error("Erreur récupération traces :", resultatTraces.error);
}

const volsAvecPhotos = new Set(
    (resultatPhotos.data || []).map(photo => photo.vol_id)
);

const volsAvecTraces = new Set(
    (resultatTraces.data || []).map(trace => trace.vol_id)
);

vols = vols.map(vol => ({
    ...vol,
    aDesPhotos: volsAvecPhotos.has(vol.id),
    aUneTraceGPS: volsAvecTraces.has(vol.id)
}));

    if (vols.length === 0) {
        calendrier.textContent = "Aucun vol enregistré.";
        return;
    }

    const derniereDate = vols[0].date.split("-").map(Number);

    moisAffiche = {
        annee: derniereDate[0],
        mois: derniereDate[1] - 1
    };

    dateSelectionnee = vols[0].date;

    afficherCalendrier();
}

function afficherCalendrier() {

    const { annee, mois } = moisAffiche;

    const premierJour = new Date(annee, mois, 1);
    const nombreJours = new Date(annee, mois + 1, 0).getDate();

    let decalage = (premierJour.getDay() + 6) % 7;

    const nomMois = premierJour.toLocaleDateString("fr-FR", {
        month: "long",
        year: "numeric"
    });

    const volsParDate = {};

    vols.forEach(vol => {
        if (!volsParDate[vol.date]) {
            volsParDate[vol.date] = [];
        }
        volsParDate[vol.date].push(vol);
    });

    let cases = "";

    for (let i = 0; i < decalage; i++) {
        cases += `<div class="jour-calendrier vide"></div>`;
    }

    for (let jour = 1; jour <= nombreJours; jour++) {

        const date = dateLocale(annee, mois, jour);
        const volsDuJour = volsParDate[date] || [];
		const typesMontee = new Set();

volsDuJour.forEach(vol => {
    const type = (vol.type_montee || "").toLowerCase();

    if (type.includes("alpi")) {
        typesMontee.add("alpi");
    } else if (
        type.includes("motorisée") ||
        type.includes("motorisee") ||
        type.includes("petite marche d'approche")
    ) {
        typesMontee.add("motorise");
    } else if (
        type.includes("rando") ||
        type.includes("mixte")
    ) {
        typesMontee.add("rando");
    }
});

const classeMontee = typesMontee.size === 1
    ? "jour-" + [...typesMontee][0]
    : "";
        const selectionne = date === dateSelectionnee;

        cases += `
    <button
        class="jour-calendrier
        ${volsDuJour.length ? "jour-avec-vol" : ""}
        ${classeMontee}
        ${selectionne ? "jour-selectionne" : ""}"
        data-date="${date}"
        type="button">

        <span class="numero-jour">${jour}</span>

        ${volsDuJour.length
            ? `<span class="indicateur-vol">${volsDuJour.length > 1 ? volsDuJour.length + " vols" : "●"}</span>`
            : ""}

        ${typesMontee.size > 1
            ? `<span class="indicateurs-montee">
                ${[...typesMontee].map(type =>
                    `<span class="indicateur-montee indicateur-${type}"></span>`
                ).join("")}
               </span>`
            : ""}

    </button>
`;
    }

    calendrier.innerHTML = `
        <div class="calendrier-entete">

            <button id="mois-precedent" type="button">←</button>

            <h2>${echapper(nomMois)}</h2>

            <button id="mois-suivant" type="button">→</button>

        </div>

        <div class="grille-calendrier">

            ${["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"]
                .map(jour => `<div class="nom-jour">${jour}</div>`)
                .join("")}

            ${cases}

        </div>
    `;

    document.getElementById("mois-precedent").addEventListener("click", () => {
        moisAffiche.mois--;

        if (moisAffiche.mois < 0) {
            moisAffiche.mois = 11;
            moisAffiche.annee--;
        }

        afficherCalendrier();
    });

    document.getElementById("mois-suivant").addEventListener("click", () => {
        moisAffiche.mois++;

        if (moisAffiche.mois > 11) {
            moisAffiche.mois = 0;
            moisAffiche.annee++;
        }

        afficherCalendrier();
    });

    document.querySelectorAll(".jour-calendrier[data-date]")
        .forEach(bouton => {
            bouton.addEventListener("click", () => {
                dateSelectionnee = bouton.dataset.date;
                afficherCalendrier();
            });
        });

    afficherListe();
}
function genererIconesVol(vol) {

    const icones = [];

    // Photos
    if (vol.aDesPhotos) {
        icones.push(`
            <span class="icone-vol-tooltip" data-tooltip="Avec photos">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="14" rx="2"
                        fill="none" stroke="currentColor" stroke-width="1.2"/>
                    <circle cx="8" cy="10" r="1.5"
                        fill="none" stroke="currentColor" stroke-width="1.1"/>
                    <path d="M4 16l5-5 4 4 3-3 4 4"
                        fill="none" stroke="currentColor" stroke-width="1.2"/>
                </svg>
            </span>
        `);
    }

    // Trace GPS (IGC ou GPX)
    if (vol.aUneTraceGPS) {
        icones.push(`
            <span class="icone-vol-tooltip" data-tooltip="Avec trace GPS">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"
                        fill="none" stroke="currentColor" stroke-width="1.1"
                        stroke-linejoin="round"/>
                    <path d="M9 3v15M15 6v15"
                        fill="none" stroke="currentColor" stroke-width="1"/>
                    <path d="M5 14l3-4 3 2 4-5 4 2"
                        fill="none" stroke="currentColor" stroke-width="1"
                        stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </span>
        `);
    }

    if (!icones.length) return "";

    return `
        <div class="icones-vol-calendrier">
            ${icones.join("")}
        </div>
    `;
}

function afficherListe() {

    // =====================================
    // LISTE DES VOLS DU JOUR SÉLECTIONNÉ
    // =====================================

    const volsDuJour = vols.filter(
        vol => vol.date === dateSelectionnee
    );

    function obtenirClasseMontee(vol) {

        const type = (vol.type_montee || "").toLowerCase();

        if (type.includes("alpi")) {
            return "jour-alpi";
        }

        if (
            type.includes("motorisée") ||
            type.includes("motorisee") ||
            type.includes("petite marche d'approche")
        ) {
            return "jour-motorise";
        }

        if (
            type.includes("rando") ||
            type.includes("mixte")
        ) {
            return "jour-rando";
        }

        return "";
    }

    const volsDuJourHtml = volsDuJour.map(vol => {

        const classeMontee = obtenirClasseMontee(vol);

        return `
            <a href="vol.html?id=${encodeURIComponent(vol.id)}"
               class="vol-calendrier ${classeMontee}">

                <div>
    <strong>Vol n°${echapper(vol.numero_vol)}</strong>
    <div class="ligne-titre-vol">
    <span class="titre-vol-calendrier">${echapper(vol.titre)}</span>
    ${genererIconesVol(vol)}
</div>
<small>${echapper(vol.sites?.nom || "Site non renseigné")}</small>
</div>

            </a>
        `;
    }).join("");

    // =====================================
    // TABLEAU DE TOUS LES VOLS
    // =====================================

    const tousLesVolsHtml = [...vols]
        .sort((a, b) => {
            const comparaisonDate = b.date.localeCompare(a.date);

            if (comparaisonDate !== 0) {
                return comparaisonDate;
            }

            return Number(b.numero_vol) - Number(a.numero_vol);
        })
        .map(vol => {

            const classeMontee = obtenirClasseMontee(vol);

            return `
                <a href="vol.html?id=${encodeURIComponent(vol.id)}"
                   class="ligne-tableau-vol ${classeMontee}">

                    <span>${echapper(vol.numero_vol)}</span>
                    <span>${formaterDate(vol.date)}</span>
                    <span>${echapper(vol.titre)}</span>
                    <span>${echapper(vol.sites?.nom || "Site non renseigné")}</span>

                </a>
            `;
        }).join("");

    const dateAffichee = formaterDate(dateSelectionnee);

    // =====================================
    // AFFICHAGE
    // =====================================

    liste.innerHTML = `

        <h2>Vols du ${dateAffichee}</h2>

        ${volsDuJour.length
            ? volsDuJourHtml
            : "<p>Aucun vol ce jour-là.</p>"}

        <h2>Tous les vols</h2>

        <div class="tableau-vols">

            <div class="entete-tableau-vols">
                <span>N° de vol</span>
                <span>Date</span>
                <span>Titre</span>
                <span>Site</span>
            </div>

            ${tousLesVolsHtml}

        </div>

    `;
}


   
   

chargerVols();