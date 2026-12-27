
import { supabase } from "./supabase-client.js";
import {
    genererFormulaireVol,
    remplirFormulaireVol
} from "./formulaire-vol.js";
import {
    importerIGC,
    importerGPX
} from "./gestion-medias-vol.js";
import {
    envoyerPhotoR2,
    supprimerPhotoR2,
    estPhotoR2
} from "./gestion-medias-photos.js";
const zone = document.getElementById("formulaire-vol");

const parametres = new URLSearchParams(window.location.search);
const volId = parametres.get("id");


// =====================================
// CONFIGURATION GOOGLE PHOTOS
// =====================================

const GOOGLE_CLIENT_ID =
    "879825514638-1s63shmopkam629f66e74ps0hea39sqn.apps.googleusercontent.com";

const GOOGLE_SCOPE =
    "https://www.googleapis.com/auth/photospicker.mediaitems.readonly";

let googleTokenClient = null;
let callbackJetonGoogle = null;
let sessionGoogle = null;
let fichiersGoogleEnAttente = [];


// =====================================
// CHARGEMENT DE GOOGLE IDENTITY SERVICES
// =====================================

const googleIdentityReady = new Promise((resolve, reject) => {
    const script = document.createElement("script");

    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;

    script.onload = () => {
        googleTokenClient = google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLIENT_ID,
            scope: GOOGLE_SCOPE,

            callback: response => {
                if (!callbackJetonGoogle) return;

                if (response.error) {
                    callbackJetonGoogle.reject(new Error(response.error));
                } else {
                    callbackJetonGoogle.resolve(response.access_token);
                }

                callbackJetonGoogle = null;
            }
        });

        resolve();
    };

    script.onerror = () => {
        reject(new Error("Impossible de charger le service Google."));
    };

    document.head.appendChild(script);
});


// =====================================
// DEMANDE DU JETON GOOGLE
// =====================================

function obtenirJetonGoogle() {
    return new Promise((resolve, reject) => {
        callbackJetonGoogle = { resolve, reject };

        googleTokenClient.requestAccessToken({
            prompt: ""
        });
    });
}

function attendre(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
// =====================================
// AFFICHAGE DU SÉLECTEUR GOOGLE PHOTOS
// =====================================

function afficherSelectionGoogle() {
    const zoneGoogle = document.getElementById("zone-google-photos");

    if (!zoneGoogle || !sessionGoogle) return;

    zoneGoogle.innerHTML = `
        <button id="bouton-ouvrir-google" type="button">
            Ouvrir Google Photos
        </button>

        <button id="bouton-fin-google" type="button">
            J'ai terminé ma sélection
        </button>
    `;

    document.getElementById("bouton-ouvrir-google")
        .addEventListener("click", () => {
            window.open(
                sessionGoogle.pickerUri + "/autoclose",
                "_blank"
            );
        });

    document.getElementById("bouton-fin-google")
        .addEventListener("click", terminerSelectionGoogle);
}


// =====================================
// CRÉATION DE LA SESSION GOOGLE PHOTOS
// =====================================

async function importerDepuisGooglePhotos() {
    const bouton = document.getElementById("importer-google-photos");
    const message = document.getElementById("message-photos");

    bouton.disabled = true;
    message.textContent = "Connexion à Google Photos...";

    try {
    await googleIdentityReady;
	const jeton = await obtenirJetonGoogle();

        message.textContent = "Préparation de la sélection...";

        const reponse = await fetch(
            "https://photospicker.googleapis.com/v1/sessions",
            {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${jeton}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({})
            }
        );

        const resultat = await reponse.json();

        if (!reponse.ok) {
            throw new Error(
                resultat.error?.message ||
                "Impossible de créer la session Google Photos."
            );
        }

        sessionGoogle = {
            id: resultat.id,
            jeton,
            pollingConfig: resultat.pollingConfig,
            pickerUri: resultat.pickerUri
        };

        afficherSelectionGoogle();
bouton.disabled = false;
bouton.textContent = "Importer depuis Google Photos";
        message.textContent =
            "Ouvre Google Photos et sélectionne tes photos.";

    } catch (erreur) {
        console.error("Erreur Google Photos :", erreur);
        message.textContent = "Erreur Google Photos : " + erreur.message;
        bouton.disabled = false;
    }
}


// =====================================
// ATTENTE DE LA FIN DE SÉLECTION
// =====================================

async function attendreSelectionGoogle() {
    const session = sessionGoogle;

    const intervalle = Math.max(
        1000,
        parseFloat(session.pollingConfig?.pollInterval || "5s") * 1000
    );

    const delaiMax = Math.max(
        10000,
        parseFloat(session.pollingConfig?.timeoutIn || "1800s") * 1000
    );

    const debut = Date.now();

    while (Date.now() - debut < delaiMax) {
        await attendre(intervalle);

        const reponse = await fetch(
            `https://photospicker.googleapis.com/v1/sessions/${encodeURIComponent(session.id)}`,
            {
                headers: {
                    "Authorization": `Bearer ${session.jeton}`
                }
            }
        );

        const resultat = await reponse.json();

        if (!reponse.ok) {
            throw new Error(
                resultat.error?.message ||
                "Erreur lors de la vérification de la sélection."
            );
        }

        if (resultat.mediaItemsSet) return;
    }

    throw new Error(
        "Le délai de sélection Google Photos est dépassé."
    );
}


// =====================================
// RÉCUPÉRATION DES PHOTOS SÉLECTIONNÉES
// =====================================

async function recupererPhotosGoogle() {
    const fichiers = [];

    let pageToken = null;
    let numero = 1;

    do {
        const url = new URL(
            "https://photospicker.googleapis.com/v1/mediaItems"
        );

        url.searchParams.set("sessionId", sessionGoogle.id);
        url.searchParams.set("pageSize", "100");

        if (pageToken) {
            url.searchParams.set("pageToken", pageToken);
        }

        const reponse = await fetch(url, {
            headers: {
                "Authorization": `Bearer ${sessionGoogle.jeton}`
            }
        });

        const resultat = await reponse.json();

        if (!reponse.ok) {
            throw new Error(
                resultat.error?.message ||
                "Impossible de récupérer les photos."
            );
        }

        for (const element of resultat.mediaItems || []) {
            const media = element.mediaFile;

            if (!media || !media.mimeType?.startsWith("image/")) {
                continue;
            }

            const reponseImage = await fetch(
                media.baseUrl + "=d",
                {
                    headers: {
                        "Authorization": `Bearer ${sessionGoogle.jeton}`
                    }
                }
            );

            if (!reponseImage.ok) {
                console.error(
                    "Impossible de récupérer :",
                    media.filename
                );
                continue;
            }

            const blob = await reponseImage.blob();

            const nom = media.filename ||
                `photo-google-${Date.now()}-${numero}.jpg`;

            fichiers.push(
                new File([blob], nom, {
                    type: media.mimeType
                })
            );

            numero++;
        }

        pageToken = resultat.nextPageToken || null;

    } while (pageToken);

    return fichiers;
}


// =====================================
// TERMINER LA SÉLECTION GOOGLE PHOTOS
// =====================================

async function terminerSelectionGoogle() {
    const boutonFin = document.getElementById("bouton-fin-google");
    const message = document.getElementById("message-photos");

    boutonFin.disabled = true;
    message.textContent =
        "Récupération de la sélection Google Photos...";

    try {
        await attendreSelectionGoogle();

        message.textContent =
            "Téléchargement des photos sélectionnées...";

        const fichiers = await recupererPhotosGoogle();

        if (!fichiers.length) {
            throw new Error("Aucune photo n'a été récupérée.");
        }

        fichiersGoogleEnAttente.push(...fichiers);

        message.textContent =
            `${fichiersGoogleEnAttente.length} photo(s) Google Photos prêtes à être enregistrées avec le vol.`;

        await fetch(
            `https://photospicker.googleapis.com/v1/sessions/${encodeURIComponent(sessionGoogle.id)}`,
            {
                method: "DELETE",
                headers: {
                    "Authorization": `Bearer ${sessionGoogle.jeton}`
                }
            }
        );

        sessionGoogle = null;

        document.getElementById("zone-google-photos").innerHTML = "";

    } catch (erreur) {
        console.error("Erreur récupération Google Photos :", erreur);
        message.textContent = "Erreur : " + erreur.message;
        boutonFin.disabled = false;
    }
}
async function importerPhotos(volId, fichiers, session) {

    if (!fichiers || fichiers.length === 0) return;

    const { data: dernierePhoto, error: erreurOrdre } = await supabase
        .from("vol_photos")
        .select("ordre")
        .eq("vol_id", volId)
        .order("ordre", { ascending: false })
        .limit(1)
        .maybeSingle();

    if (erreurOrdre) throw erreurOrdre;

    let ordre = (dernierePhoto?.ordre ?? 0) + 1;

    for (const fichier of fichiers) {

        // Envoi vers Cloudflare R2
        const chemin = await envoyerPhotoR2(fichier, volId);

        // Enregistrement de la référence dans Supabase
        const { error: erreurInsertion } = await supabase
            .from("vol_photos")
            .insert({
                vol_id: volId,
                storage_path: chemin,
                ordre,
                owner_id: session.user.id
            });

        if (erreurInsertion) {
            await supprimerPhotoR2(chemin);
            throw erreurInsertion;
        }

        ordre++;
    }
}

async function ajouterGestionSuppressions(volId, session) {

    const { data: photos, error: erreurPhotos } = await supabase
        .from("vol_photos")
        .select("id, storage_path")
        .eq("vol_id", volId)
        .eq("owner_id", session.user.id);

    const { data: traces, error: erreurTraces } = await supabase
        .from("vol_igc_traces")
        .select("id, storage_path, format_fichier")
        .eq("vol_id", volId)
        .eq("owner_id", session.user.id);

    if (erreurPhotos || erreurTraces) {
        console.error(erreurPhotos || erreurTraces);
        return;
    }

const tracesIGC = (traces || []).filter(
    trace => trace.format_fichier !== "gpx"
);

    const tracesGPX = (traces || []).filter(
        trace => trace.format_fichier === "gpx"
    );

    const zoneSuppressions = document.createElement("div");

    zoneSuppressions.className = "fiche-section gestion-medias";
    zoneSuppressions.innerHTML = `
        <h2>Gestion des médias</h2>

        ${photos?.length ? `
            <button type="button" id="effacer-album" class="bouton-suppression-media">
                Effacer l'album photos
            </button>
        ` : ""}

        ${tracesIGC.length ? `
            <button type="button" id="effacer-igc" class="bouton-suppression-media">
                Effacer les traces IGC
            </button>
        ` : ""}

        ${tracesGPX.length ? `
            <button type="button" id="effacer-gpx" class="bouton-suppression-media">
                Effacer les traces GPX
            </button>
        ` : ""}
    `;

    const formulaire = document.getElementById("formulaire-ajout-vol");

if (formulaire) {
    formulaire.appendChild(zoneSuppressions);
}

    async function supprimerTraces(liste, format) {

        const confirmation = window.confirm(
            `Voulez-vous vraiment supprimer toutes les traces ${format} de ce vol ?\n\n` +
            "Les fichiers et les données associées seront supprimés. " +
            "La fiche du vol sera conservée."
        );

        if (!confirmation) return;

        try {

            const chemins = liste
                .map(trace => trace.storage_path)
                .filter(Boolean);

            if (chemins.length > 0) {
                const { error } = await supabase.storage
                    .from("vol-igc")
                    .remove(chemins);

                if (error) throw error;
            }

            let requete = supabase
                .from("vol_igc_traces")
                .delete()
                .eq("vol_id", volId)
                .eq("owner_id", session.user.id);

            if (format === "IGC") {
                requete = requete.in("id", liste.map(trace => trace.id))
            } else {
                requete = requete.eq("format_fichier", "gpx");
            }

            const { error } = await requete;

            if (error) throw error;

            alert(`Les traces ${format} ont été supprimées.`);
            window.location.reload();

        } catch (erreur) {

            console.error(erreur);
            alert(`Erreur lors de la suppression des traces ${format} :\n\n` + erreur.message);
        }
    }

    const boutonAlbum = document.getElementById("effacer-album");

if (boutonAlbum) {
    boutonAlbum.addEventListener("click", async () => {

        if (!window.confirm(
            "Voulez-vous vraiment supprimer toutes les photos de cet album ?"
        )) return;

        try {

            // Séparation des anciennes photos Supabase
            // et des nouvelles photos Cloudflare R2

            const photosR2 = photos.filter(photo =>
                estPhotoR2(photo.storage_path)
            );

            const photosSupabase = photos.filter(photo =>
                !estPhotoR2(photo.storage_path)
            );

            // Suppression des photos R2
            for (const photo of photosR2) {
                await supprimerPhotoR2(photo.storage_path);
            }

            // Suppression des anciennes photos Supabase
            const anciensChemins = photosSupabase
                .map(photo => photo.storage_path)
                .filter(Boolean);

            if (anciensChemins.length > 0) {
                const { error } = await supabase.storage
                    .from("vol-photos")
                    .remove(anciensChemins);

                if (error) throw error;
            }

            // Suppression de la référence à la photo principale
            const { error: erreurPhotoPrincipale } = await supabase
                .from("vols")
                .update({ photo_principale: null })
                .eq("id", volId)
                .eq("owner_id", session.user.id);

            if (erreurPhotoPrincipale) throw erreurPhotoPrincipale;

            // Suppression des références dans la base de données
            const { error } = await supabase
                .from("vol_photos")
                .delete()
                .eq("vol_id", volId)
                .eq("owner_id", session.user.id);

            if (error) throw error;

            alert("L'album photos a été supprimé.");
            window.location.reload();

        } catch (erreur) {

            console.error(erreur);
            alert(
                "Erreur lors de la suppression de l'album :\n\n" +
                erreur.message
            );
        }
    });
}

    const boutonIGC = document.getElementById("effacer-igc");

    if (boutonIGC) {
        boutonIGC.addEventListener("click", () => {
            supprimerTraces(tracesIGC, "IGC");
        });
    }

    const boutonGPX = document.getElementById("effacer-gpx");

    if (boutonGPX) {
        boutonGPX.addEventListener("click", () => {
            supprimerTraces(tracesGPX, "GPX");
        });
    }
}

async function chargerFormulaireModification() {

    if (!volId) {
        zone.textContent = "Aucun vol indiqué.";
        return;
    }

    // Vérification de la connexion

    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
        zone.textContent = "Tu dois être connecté pour modifier ce vol.";
        return;
    }

    // Récupération du vol

    const { data: vol, error: erreurVol } = await supabase
        .from("vols")
        .select("*")
        .eq("id", volId)
        .single();

    if (erreurVol || !vol) {
        console.error("Erreur récupération du vol :", erreurVol);
        zone.textContent = "Impossible de récupérer ce vol.";
        return;
    }

    // Vérification du propriétaire

    if (vol.owner_id !== session.user.id) {
        zone.textContent = "Tu n'es pas autorisé à modifier ce vol.";
        return;
    }

    // Chargement des voiles et des sites

    const { data: voiles, error: erreurVoiles } = await supabase
        .from("voiles")
        .select("*");

    const { data: sites, error: erreurSites } = await supabase
        .from("sites")
        .select("*");

    if (erreurVoiles || erreurSites) {
        console.error("Erreur chargement des listes :", erreurVoiles || erreurSites);
        zone.textContent = "Impossible de charger les voiles ou les sites.";
        return;
    }

    // Génération du formulaire

    // Génération du formulaire

zone.innerHTML = genererFormulaireVol(voiles || [], sites || []);
// Ajouter une nouvelle voile
document.getElementById("ajouter-voile").addEventListener("click", async () => {
    const champNom = document.getElementById("nouvelle-voile");
    const nom = champNom.value.trim();

    if (!nom) {
        alert("Saisis le nom de la voile.");
        return;
    }

    const { data: nouvelleVoile, error } = await supabase
        .from("voiles")
        .insert({ nom })
        .select("id, nom")
        .single();

    if (error) {
        console.error("Erreur lors de l'ajout de la voile :", error);
        alert("Impossible d'ajouter cette voile. Vérifie qu'elle n'existe pas déjà.");
        return;
    }

    const selectVoile = document.getElementById("voile-vol");
    const option = document.createElement("option");

    option.value = nouvelleVoile.id;
    option.textContent = nouvelleVoile.nom;

    selectVoile.appendChild(option);
    selectVoile.value = nouvelleVoile.id;

    champNom.value = "";
});
// Chargement des traces du site et présélection
const selectSite = document.getElementById("site-vol");
const selectTrace = document.getElementById("trace-site-vol");

async function chargerTracesSite(siteId, traceId = null) {

    selectTrace.replaceChildren();

    const optionVide = document.createElement("option");
    optionVide.value = "";
    optionVide.textContent = "Aucune trace sélectionnée";
    selectTrace.appendChild(optionVide);

    if (!siteId) {
        selectTrace.disabled = true;
        return;
    }

    const { data: traces, error } = await supabase
        .from("sites_traces")
        .select("id, nom")
        .eq("site_id", siteId)
        .order("nom");

    if (error) {
        console.error("Erreur de chargement des traces :", error);
        selectTrace.disabled = true;
        return;
    }

    traces.forEach(trace => {
        const option = document.createElement("option");
        option.value = trace.id;
        option.textContent = trace.nom || "Trace sans nom";
        selectTrace.appendChild(option);
    });

    selectTrace.disabled = traces.length === 0;

    if (traceId) {
        selectTrace.value = traceId;
    }
}

// Chargement initial avec la trace déjà enregistrée
await chargerTracesSite(vol.site_id, vol.trace_id);

// Actualisation lorsque le site change
selectSite.addEventListener("change", () => {
    chargerTracesSite(selectSite.value);
});
document.getElementById("importer-google-photos")
    .addEventListener("click", importerDepuisGooglePhotos);
    // Préremplissage des informations principales

    remplirFormulaireVol(vol);
	await ajouterGestionSuppressions(volId, session);

    // Récupération des informations privées

    const { data: informationsPrivees, error: erreurPrivee } = await supabase
        .from("vols_informations_privees")
        .select("*")
        .eq("vol_id", volId)
        .maybeSingle();

    if (erreurPrivee) {
        console.error("Erreur récupération informations privées :", erreurPrivee);
        return;
    }

    // Préremplissage des informations privées

    if (informationsPrivees) {

        document.getElementById("recit-vol").value =
            informationsPrivees.recit || "";

        document.getElementById("lien-visugpx").value =
            informationsPrivees.lien_visugpx || "";

        document.getElementById("lien-xcontest").value =
            informationsPrivees.lien_xcontest || "";

        document.getElementById("lien-sporttrackslive").value =
            informationsPrivees.lien_sporttrackslive || "";
    }
// Bouton Google Photos

// Bouton Google Photos


    // Gestion de l'affichage des champs de randonnée

    document.querySelectorAll('input[name="type-montee"]').forEach(caseMontee => {
        caseMontee.addEventListener("change", () => {

            const typesMontee = Array.from(
                document.querySelectorAll('input[name="type-montee"]:checked')
            ).map(input => input.value);

            const avecRandonnee = typesMontee.some(type =>
                type === "Rando" ||
                type === "Mixte motorisée/rando"
            );

            document.getElementById("champs-randonnee").hidden = !avecRandonnee;
        });
    });

    // Gestion de l'enregistrement des modifications

    const formulaire = document.getElementById("formulaire-ajout-vol");
    const bouton = document.getElementById("enregistrer-vol");

    bouton.textContent = "Enregistrer les modifications";

    formulaire.addEventListener("submit", async evenement => {

        evenement.preventDefault();

        const typesMontee = Array.from(
            document.querySelectorAll('input[name="type-montee"]:checked')
        ).map(input => input.value);

        if (typesMontee.length === 0) {
            alert("Sélectionne au moins un type de montée.");
            return;
        }

        const particularites = Array.from(
            document.querySelectorAll('input[name="particularites"]:checked')
        ).map(input => input.value);

        bouton.disabled = true;
        bouton.textContent = "Enregistrement...";

        try {

            // Mise à jour des informations principales

            const modifications = {
                date: document.getElementById("date-vol").value,
                titre: document.getElementById("titre-vol-formulaire").value,
                voile_id: document.getElementById("voile-vol").value || null,
                site_id: document.getElementById("site-vol").value || null,
				trace_id: document.getElementById("trace-site-vol").value || null,
                type_montee: typesMontee.join(", "),
                type_vol: document.getElementById("type-vol").value,
                type_atterrissage: document.getElementById("type-atterrissage").value,
                particularites: particularites.join(", ") || null,
                compagnons: document.getElementById("compagnons").value,
                d_plus: document.getElementById("d-plus").value
                    ? Number(document.getElementById("d-plus").value)
                    : null,
                distance_marche: document.getElementById("distance-marche").value
                    ? Number(document.getElementById("distance-marche").value)
                    : null,
                temps_marche: document.getElementById("temps-marche").value
            };

            const { error: erreurVol } = await supabase
                .from("vols")
                .update(modifications)
                .eq("id", volId)
                .eq("owner_id", session.user.id);

            if (erreurVol) throw erreurVol;

            // Mise à jour des informations privées

            const informationsPrivees = {
                recit: document.getElementById("recit-vol").value,
                lien_visugpx: document.getElementById("lien-visugpx").value,
                lien_xcontest: document.getElementById("lien-xcontest").value,
                lien_sporttrackslive: document.getElementById("lien-sporttrackslive").value
            };

            const { data: lignePrivee, error: erreurLecture } = await supabase
                .from("vols_informations_privees")
                .select("vol_id")
                .eq("vol_id", volId)
                .maybeSingle();

            if (erreurLecture) throw erreurLecture;

            if (lignePrivee) {

                const { error } = await supabase
                    .from("vols_informations_privees")
                    .update(informationsPrivees)
                    .eq("vol_id", volId);

                if (error) throw error;

            } else {

                const { error } = await supabase
                    .from("vols_informations_privees")
                    .insert({
                        vol_id: volId,
                        ...informationsPrivees
                    });

                if (error) throw error;
            }
            // Importation des nouvelles photos

            const fichiersPhotos = [
    ...document.getElementById("fichiers-photos").files,
    ...fichiersGoogleEnAttente
];

if (fichiersPhotos.length > 0) {
    await importerPhotos(volId, fichiersPhotos, session);
}
  const fichiersIGC = document.getElementById("fichiers-igc").files;

if (fichiersIGC.length > 0) {
    await importerIGC(volId, fichiersIGC, bouton);
}

const fichiersGPX = document.getElementById("fichiers-gpx").files;

if (fichiersGPX.length > 0) {
    await importerGPX(volId, fichiersGPX, bouton);
}          alert("Les modifications ont été enregistrées.");

window.location.href =
    `vol.html?id=${encodeURIComponent(volId)}`;

        } catch (error) {

            console.error("Erreur modification du vol :", error);
            alert("Une erreur est survenue lors de l'enregistrement.");

        } finally {

            bouton.disabled = false;
            bouton.textContent = "Enregistrer les modifications";
        }
    });

}

chargerFormulaireModification();
