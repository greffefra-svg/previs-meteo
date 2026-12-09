
import { supabase } from "./supabase-client.js";
import {
    importerIGC,
    importerGPX
} from "./gestion-medias-vol.js";
import {
    genererFormulaireVol
} from "./formulaire-vol.js";

const zone = document.getElementById("formulaire-vol");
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
        const nom = fichier.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const chemin = `${session.user.id}/${volId}/${Date.now()}-${ordre}-${nom}`;

        const { error: erreurUpload } = await supabase.storage
            .from("vol-photos")
            .upload(chemin, fichier);

        if (erreurUpload) throw erreurUpload;

        const { error: erreurInsertion } = await supabase
            .from("vol_photos")
            .insert({
                vol_id: volId,
                storage_path: chemin,
                ordre,
                owner_id: session.user.id
            });

        if (erreurInsertion) {
            await supabase.storage
                .from("vol-photos")
                .remove([chemin]);

            throw erreurInsertion;
        }

        ordre++;
    }
}
async function afficherFormulaire(session) {
    if (!session) {
        zone.innerHTML = "";
        return;
    }

    // Ne pas reconstruire le formulaire s'il existe déjà
    if (document.getElementById("formulaire-ajout-vol")) return;

    const { data: voiles, error: erreurVoiles } = await supabase
        .from("voiles")
        .select("id, nom")
        .order("nom");

    if (erreurVoiles) {
        console.error("Erreur lors du chargement des voiles :", erreurVoiles);
        alert("Impossible de charger la liste des voiles.");
        return;
    }
const { data: sites, error: erreurSites } = await supabase
    .from("sites")
    .select("id, nom")
    .order("nom");

if (erreurSites) {
    console.error("Erreur lors du chargement des sites :", erreurSites);
    alert("Impossible de charger la liste des sites.");
    return;
}
    // Affichage direct du formulaire dans la page
    zone.innerHTML = genererFormulaireVol(voiles || [], sites || []);
	// Sélection des traces associées au site
const selectSite = document.getElementById("site-vol");
const selectTrace = document.getElementById("trace-site-vol");

async function chargerTracesSite(siteId) {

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
}

selectSite.addEventListener("change", () => {
    chargerTracesSite(selectSite.value);
});
// Préparation du bouton Google Photos
const boutonGoogle = document.getElementById("importer-google-photos");

boutonGoogle.disabled = true;

boutonGoogle.addEventListener("click", importerDepuisGooglePhotos);

googleIdentityReady
    .then(() => {
        boutonGoogle.disabled = false;
    })
    .catch(erreur => {
        console.error(erreur);
        boutonGoogle.textContent = "Google Photos indisponible";
    });
    // Date du jour par défaut
    const aujourdHui = new Date();
    aujourdHui.setMinutes(
        aujourdHui.getMinutes() - aujourdHui.getTimezoneOffset()
    );

    document.getElementById("date-vol").value =
        aujourdHui.toISOString().slice(0, 10);

    // Gestion des champs de randonnée
    const casesMontee = document.querySelectorAll(
        'input[name="type-montee"]'
    );

    const champsRandonnee = document.getElementById("champs-randonnee");

    function actualiserChampsRandonnee() {
        const selections = [...casesMontee]
            .filter(caseMontee => caseMontee.checked)
            .map(caseMontee => caseMontee.value);

        const afficher = selections.some(type =>
            type === "Rando" ||
            type === "Mixte motorisée/rando"
        );

        champsRandonnee.hidden = !afficher;
    }

    casesMontee.forEach(caseMontee => {
        caseMontee.addEventListener("change", actualiserChampsRandonnee);
    });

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

    // Enregistrement du vol
    const formulaire = document.getElementById("formulaire-ajout-vol");
    const bouton = document.getElementById("enregistrer-vol");

    formulaire.addEventListener("submit", async event => {
        event.preventDefault();

        bouton.disabled = true;
        bouton.textContent = "Enregistrement...";

        try {
            const date = document.getElementById("date-vol").value;
            const titre = document.getElementById("titre-vol-formulaire").value;

            const selectionsMontee = [...casesMontee]
                .filter(caseMontee => caseMontee.checked)
                .map(caseMontee => caseMontee.value);

            if (selectionsMontee.length === 0) {
                alert("Choisis au moins un type de montée.");
                return;
            }

            const typeMontee = selectionsMontee.join(", ");

            const typeVol = document.getElementById("type-vol").value;
            const typeAtterrissage = document.getElementById("type-atterrissage").value;

            const particularites = [
                ...document.querySelectorAll('input[name="particularites"]:checked')
            ]
                .map(caseParticularite => caseParticularite.value)
                .join(", ");

            const compagnons = document.getElementById("compagnons").value;

            const avecRandonnee = selectionsMontee.some(type =>
                type === "Rando" ||
                type === "Mixte motorisée/rando"
            );

            const dPlus = document.getElementById("d-plus").value;
            const distanceMarche = document.getElementById("distance-marche").value;
            const tempsMarche = document.getElementById("temps-marche").value;

            // Récupération du dernier numéro de vol
            const { data: dernierVol, error: erreurNumero } = await supabase
                .from("vols")
                .select("numero_vol")
                .order("numero_vol", { ascending: false })
                .limit(1)
                .maybeSingle();

            if (erreurNumero) throw erreurNumero;

            const numeroVol = (dernierVol?.numero_vol ?? 0) + 1;

            // Préparation du nouveau vol
            const nouveauVol = {
                id: `vol-${numeroVol}`,
                numero_vol: numeroVol,
                date,
                titre,
                site_id: document.getElementById("site-vol").value || null,
				trace_id: document.getElementById("trace-site-vol").value || null,
                voile_id: document.getElementById("voile-vol").value,
                type_montee: typeMontee,
                type_vol: typeVol,
                type_atterrissage: typeAtterrissage,
                particularites: particularites || null,
                compagnons: compagnons.trim() || null,
                d_plus: avecRandonnee && dPlus !== "" ? Number(dPlus) : null,
                distance_marche: avecRandonnee ? distanceMarche || null : null,
                temps_marche: avecRandonnee ? tempsMarche || null : null
            };

           // Insertion du vol dans Supabase
const { data: volCree, error: erreurInsertion } = await supabase
    .from("vols")
    .insert(nouveauVol)
    .select("id")
    .single();

if (erreurInsertion) throw erreurInsertion;
            // Enregistrement des informations privées
            const informationsPrivees = {
                vol_id: volCree.id,
                recit: document.getElementById("recit-vol").value.trim() || null,
                lien_visugpx: document.getElementById("lien-visugpx").value.trim() || null,
                lien_xcontest: document.getElementById("lien-xcontest").value.trim() || null,
                lien_sporttrackslive: document.getElementById("lien-sporttrackslive").value.trim() || null
            };

            const { error: erreurInfosPrivees } = await supabase
                .from("vols_informations_privees")
                .insert(informationsPrivees);

            if (erreurInfosPrivees) throw erreurInfosPrivees;
			// Import des photos associées au vol
const fichiersPhotos = [
    ...document.getElementById("fichiers-photos").files,
    ...fichiersGoogleEnAttente
];

if (fichiersPhotos.length > 0) {
    await importerPhotos(
        volCree.id,
        fichiersPhotos,
        session
    );
}
// Import des fichiers IGC associés au vol
const fichiersIGC = document.getElementById("fichiers-igc").files;

if (fichiersIGC.length > 0) {
    await importerIGC(
        volCree.id,
        fichiersIGC,
        bouton
    );
}
// Import des fichiers GPX associés au vol
const fichiersGPX = document.getElementById("fichiers-gpx").files;

if (fichiersGPX.length > 0) {
    await importerGPX(
        volCree.id,
        fichiersGPX,
        bouton
    );
}            alert(`Vol n°${numeroVol} enregistré !`);

            window.location.href = "carnet-vol.html";

        } catch (erreur) {
            console.error("Erreur lors de l'enregistrement :", erreur);
            alert("Erreur lors de l'enregistrement du vol : " + erreur.message);
        } finally {
            bouton.disabled = false;
            bouton.textContent = "Enregistrer le vol";
        }
    });
}

// Initialisation
async function initialiser() {
    const { data: { session } } = await supabase.auth.getSession();
    await afficherFormulaire(session);
}

initialiser();

supabase.auth.onAuthStateChange((_event, session) => {
    afficherFormulaire(session);
});
