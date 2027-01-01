import { supabase } from "./supabase-client.js";
import {
    obtenirUrlPhotoR2,
    estPhotoR2,
    supprimerPhotoR2
} from "./gestion-medias-photos.js";

const fiche = document.getElementById("fiche-vol");
const titre = document.getElementById("titre-vol");

const parametres = new URLSearchParams(window.location.search);
const volId = parametres.get("id");


// =====================================
// NAVIGATION ENTRE LES VOLS
// =====================================

async function preparerNavigationVol() {

    const boutonPrecedent = document.getElementById("vol-precedent");
    const boutonSuivant = document.getElementById("vol-suivant");

    if (!boutonPrecedent || !boutonSuivant) return;

    const { data: vols, error } = await supabase
        .from("vols")
        .select("id, date, numero_vol")
        .order("date", { ascending: true })
        .order("numero_vol", { ascending: true });

    if (error) {
        console.error("Erreur de chargement de la navigation :", error);
        boutonPrecedent.disabled = true;
        boutonSuivant.disabled = true;
        return;
    }

    const indexActuel = (vols || []).findIndex(vol => vol.id === volId);

    if (indexActuel === -1) {
        boutonPrecedent.disabled = true;
        boutonSuivant.disabled = true;
        return;
    }

    const precedent = vols[indexActuel - 1];
    const suivant = vols[indexActuel + 1];

    boutonPrecedent.disabled = !precedent;
    boutonSuivant.disabled = !suivant;

    boutonPrecedent.addEventListener("click", () => {
        if (precedent) {
            window.location.href =
                `vol.html?id=${encodeURIComponent(precedent.id)}`;
        }
    });

    boutonSuivant.addEventListener("click", () => {
        if (suivant) {
            window.location.href =
                `vol.html?id=${encodeURIComponent(suivant.id)}`;
        }
    });
}


// =====================================
// OUTILS D'AFFICHAGE
// =====================================

function echapper(texte) {
    return String(texte ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caractere]);
}

function formaterDate(date) {
    if (!date) return "Date non renseignée";

    const [annee, mois, jour] = date.split("-");
    return `${jour}/${mois}/${annee}`;
}

function afficherValeur(valeur) {
    return valeur !== null && valeur !== undefined && valeur !== ""
        ? echapper(valeur)
        : "Non renseigné";
}
function afficherVoile(nomVoile) {

    if (!nomVoile) return "Non renseigné";

    const nom = String(nomVoile).trim();
    const nomMinuscule = nom.toLowerCase();

    const marques = [
        { nom: "supair", fichier: "supair-bleu-gris.png" },
        { nom: "ozone", fichier: "ozone-bleu-gris.png" },
        { nom: "advance", fichier: "advance-bleu-gris.png" },
        { nom: "airdesign", fichier: "airdesign-bleu-gris.png" },
        { nom: "skywalk", fichier: "skywalk-bleu-gris.png" }
    ];

    const marque = marques.find(m =>
        nomMinuscule.startsWith(m.nom)
    );

    if (!marque) return echapper(nom);

    return `
        <span class="voile-avec-logo">
            <img
                class="logo-marque-voile"
                src="images/logos-voiles/${marque.fichier}"
                alt=""
                aria-hidden="true"
            >
            <span>${echapper(nom)}</span>
        </span>
    `;
}
function afficherTypeMontee(typeMontee) {

    if (!typeMontee) return "Non renseigné";

    const types = String(typeMontee)
        .split(",")
        .map(type => type.trim().toLowerCase());

    let icones = "";

    // Montée motorisée : 4x4
    if (types.some(type =>
        type.includes("motoris")
    )) {
        icones += `
            <svg viewBox="0 0 32 24" aria-hidden="true">
                <path d="M3 15 L5 9 H22 L28 14 V19 H3 Z"
                    fill="none" stroke="currentColor"
                    stroke-width="1.8" stroke-linejoin="round"/>
                <path d="M7 9 L10 4 H20 L24 9"
                    fill="none" stroke="currentColor"
                    stroke-width="1.8" stroke-linejoin="round"/>
                <path d="M11 5 L9 9 M19 5 L21 9"
                    fill="none" stroke="currentColor"
                    stroke-width="1.5"/>
                <circle cx="9" cy="19" r="2.5"
                    fill="white" stroke="currentColor" stroke-width="1.8"/>
                <circle cx="23" cy="19" r="2.5"
                    fill="white" stroke="currentColor" stroke-width="1.8"/>
            </svg>
        `;
    }

    // Randonnée ou marche d'approche
    if (types.some(type =>
        type === "rando" ||
        type.includes("marche d'approche") ||
        (type.startsWith("mixte ") && type.endsWith("/rando"))
    )) {
        icones += `
            <svg viewBox="0 0 32 24" aria-hidden="true">
                <path d="M5 17 C8 16 10 12 11 8
                    L15 9 C16 13 19 15 24 16
                    L27 19 C27 21 24 22 20 21
                    L10 20 C6 20 4 19 5 17 Z"
                    fill="none" stroke="currentColor"
                    stroke-width="1.8" stroke-linejoin="round"/>
                <path d="M11 8 L14 5 M15 10 L19 12"
                    fill="none" stroke="currentColor"
                    stroke-width="1.5" stroke-linecap="round"/>
            </svg>
        `;
    }

    // Alpinisme
    if (types.some(type =>
        type === "alpi" || type.includes("alpinisme")
    )) {
        icones += `
            <svg viewBox="0 0 32 24" aria-hidden="true">
                <path d="M2 21 L12 5 L17 13 L21 8 L30 21 Z"
                    fill="none" stroke="currentColor"
                    stroke-width="1.8" stroke-linejoin="round"/>
                <path d="M9 10 L12 5 L15 10 M19 11 L21 8 L24 13"
                    fill="none" stroke="currentColor"
                    stroke-width="1.5" stroke-linejoin="round"/>
            </svg>
        `;
    }

    return `
        <span class="type-montee-avec-icones">
            ${icones}
            <span>${echapper(typeMontee)}</span>
        </span>
    `;
}
// =====================================
// AFFICHAGE DES PHOTOS (CONSULTATION)
// =====================================


async function afficherPhotos(estProprietaire, session) {

    const zone = document.getElementById("photos-vol");
    if (!zone) return;

    const { data: photos, error } = await supabase
        .from("vol_photos")
        .select("id, storage_path, ordre")
        .eq("vol_id", volId)
        .order("ordre", { ascending: true });

    if (error) {
        console.error("Erreur de chargement des photos :", error);
        zone.textContent = "Impossible de charger les photos.";
        return;
    }

    const { data: vol, error: erreurVol } = await supabase
        .from("vols")
        .select("photo_principale")
        .eq("id", volId)
        .maybeSingle();

    if (erreurVol) {
        console.error(
            "Erreur de récupération de la photo principale :",
            erreurVol
        );
    }

        const photosAffichees = (photos || []).map(photo => {

        let url;

        if (estPhotoR2(photo.storage_path)) {
            url = obtenirUrlPhotoR2(photo.storage_path);
        } else {
            const { data } = supabase.storage
                .from("vol-photos")
                .getPublicUrl(photo.storage_path);

            url = data.publicUrl;
        }

        return {
            id: photo.id,
            url
        };
    });

    const photoEnVedette =
        photosAffichees.find(photo =>
            photo.id === vol?.photo_principale
        ) || photosAffichees[0];

    if (!photoEnVedette) {
    zone.closest(".bloc-photos")?.remove();
    return;
}

    zone.innerHTML = `

        <div class="visionneuse-photos">

            <a id="photo-principale-lien"
               href="${echapper(photoEnVedette.url)}"
               target="_blank"
               rel="noopener">

                <img
                    id="photo-principale"
                    src="${echapper(photoEnVedette.url)}"
                    alt="Photo du vol"
                >

            </a>

            <div class="miniatures-photos">

                ${photosAffichees.map((photo, index) => `

                    <div class="miniature-photo-container">

                        <button
                            type="button"
                            class="miniature-photo ${photo.id === photoEnVedette.id ? "active" : ""}"
                            data-index="${index}"
                            aria-label="Afficher la photo ${index + 1}">

                            <img
                                src="${echapper(photo.url)}"
                                alt="Miniature ${index + 1}"
                            >

                        </button>

                        ${estProprietaire ? `

                            <button
                                type="button"
                                class="definir-photo-principale ${photo.id === vol?.photo_principale ? "selectionnee" : ""}"
                                data-photo-id="${echapper(photo.id)}"
                                title="Définir comme photo principale"
                                aria-label="Définir cette photo comme photo principale">

                                

                            </button>

                        ` : ""}

                    </div>

                `).join("")}

            </div>

        </div>

    `;

    const imagePrincipale = document.getElementById("photo-principale");
    const lienPrincipal = document.getElementById("photo-principale-lien");

    // Changement temporaire de la photo affichée

    document.querySelectorAll(".miniature-photo").forEach(miniature => {

        miniature.addEventListener("click", () => {

            const photo = photosAffichees[Number(miniature.dataset.index)];

            if (!photo) return;

            imagePrincipale.src = photo.url;
            lienPrincipal.href = photo.url;

            document.querySelectorAll(".miniature-photo").forEach(bouton => {
                bouton.classList.remove("active");
            });

            miniature.classList.add("active");

        });

    });

    // Sélection permanente de la photo principale
    // Réservée au propriétaire connecté

    if (estProprietaire && session) {

        document.querySelectorAll(".definir-photo-principale").forEach(bouton => {

            bouton.addEventListener("click", async () => {

                const photoId = bouton.dataset.photoId;

                bouton.disabled = true;

                try {

                    const { data, error } = await supabase
                        .from("vols")
                        .update({
                            photo_principale: photoId
                        })
                        .eq("id", volId)
                        .eq("owner_id", session.user.id)
                        .select("id")
                        .maybeSingle();

                    if (error) throw error;

                    if (!data) {
                        throw new Error(
                            "Modification impossible : vérifie tes droits d'accès."
                        );
                    }

                    // Mise à jour visuelle de la sélection

                    document.querySelectorAll(".definir-photo-principale").forEach(b => {
                        b.classList.remove("selectionnee");
                    });

                    bouton.classList.add("selectionnee");

                    // Afficher immédiatement la photo choisie

                    const photo = photosAffichees.find(p => p.id === photoId);

                    if (photo) {
                        imagePrincipale.src = photo.url;
                        lienPrincipal.href = photo.url;

                        document.querySelectorAll(".miniature-photo").forEach(miniature => {
                            miniature.classList.remove("active");
                        });

                        const index = photosAffichees.findIndex(p => p.id === photoId);
                        const miniatureActive = document.querySelector(
                            `.miniature-photo[data-index="${index}"]`
                        );

                        miniatureActive?.classList.add("active");
                    }

                } catch (erreur) {

                    console.error(
                        "Erreur lors du choix de la photo principale :",
                        erreur
                    );

                    alert("Impossible d'enregistrer la photo principale.");

                } finally {

                    bouton.disabled = false;

                }

            });

        });

    }

}


// =====================================
// FORMATAGE DE LA DURÉE DU VOL
// =====================================

function formaterDuree(secondes) {

    if (secondes === null || secondes === undefined) {
        return "—";
    }

    const total = Math.round(Number(secondes));

    if (!Number.isFinite(total) || total < 0) {
        return "—";
    }

    const heures = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const resteSecondes = total % 60;

    if (heures > 0) {
        return `${heures} h ${minutes} min ${resteSecondes} s`;
    }

    return `${minutes} min ${resteSecondes} s`;
}


// =====================================
// AFFICHAGE DE LA CARTE GPS
// =====================================

function afficherCarteTrace(tracesIGC) {

    const conteneur = document.getElementById("carte-trace");

    if (!conteneur || !tracesIGC || tracesIGC.length === 0) return;

    // Préparation des coordonnées de toutes les traces

    const tracesPreparees = [];
    const toutesCoordonnees = [];

    tracesIGC.forEach((traceIGC, index) => {

        const geoJSON = traceIGC.trace_geojson;

        const geometrie = geoJSON?.type === "Feature"
            ? geoJSON.geometry
            : geoJSON;

        if (
            !geometrie ||
            geometrie.type !== "LineString" ||
            !Array.isArray(geometrie.coordinates)
        ) return;

        const coordonnees = geometrie.coordinates
            .filter(c =>
                Array.isArray(c) &&
                Number.isFinite(c[0]) &&
                Number.isFinite(c[1])
            )
            .map(c => [c[1], c[0]]);

        if (coordonnees.length < 2) return;

        tracesPreparees.push({
            numero: index + 1,
            coordonnees: coordonnees
        });

        toutesCoordonnees.push(...coordonnees);
    });

    if (toutesCoordonnees.length === 0) return;

    // Création de la carte

    const carte = L.map("carte-trace");

    // Fond OpenStreetMap

    const osm = L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            attribution: '&copy; OpenStreetMap'
        }
    );

    // Fond OpenTopoMap

    const topo = L.tileLayer(
        "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
        {
            maxZoom: 17,
            attribution: '&copy; OpenStreetMap contributors, SRTM | OpenTopoMap'
        }
    );

    // Fond satellite Esri

    const satellite = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
            attribution: 'Sources: Esri, Maxar, Earthstar Geographics, and the GIS User Community'
        }
    );

    // OpenTopoMap affiché par défaut

    topo.addTo(carte);

    // Sélecteur de fonds de carte

    L.control.layers({
        "OpenTopoMap (relief)": topo,
        "OpenStreetMap": osm,
        "Satellite": satellite
    }).addTo(carte);

    // Calcul et cadrage avant le dessin des traces

    const limites = L.latLngBounds(toutesCoordonnees);

    carte.fitBounds(limites, {
        padding: [25, 25]
    });

    // Dessin des traces

    tracesPreparees.forEach(trace => {

        // Contour blanc

        L.polyline(trace.coordonnees, {
            color: "#ffffff",
            weight: 6,
            opacity: 1
        }).addTo(carte);

        // Trace orange

        L.polyline(trace.coordonnees, {
            color: "#e58a24",
            weight: 4,
            opacity: 0.8
        }).addTo(carte);

        // Départ : vert

        const debut = trace.coordonnees[0];

        L.circleMarker(debut, {
            radius: 7,
            color: "#ffffff",
            weight: 2,
            fillColor: "#279b55",
            fillOpacity: 1
        }).addTo(carte)
          .bindPopup("Départ – trace " + trace.numero);

        // Arrivée : rouge

        const fin = trace.coordonnees[trace.coordonnees.length - 1];

        L.circleMarker(fin, {
            radius: 7,
            color: "#ffffff",
            weight: 2,
            fillColor: "#d94343",
            fillOpacity: 1
        }).addTo(carte)
          .bindPopup("Arrivée – trace " + trace.numero);

    });
}


// =====================================
// MODIFICATION DU VOL
// =====================================

function preparerModificationVol(vol, session) {

    const boutonModifier = document.getElementById("modifier-vol");

    if (!boutonModifier || !session) return;

    boutonModifier.addEventListener("click", () => {

        window.location.href =
            `modifier-vol.html?id=${encodeURIComponent(vol.id)}`;

    });
}


// =====================================
// SUPPRESSION DU VOL
// =====================================

function preparerSuppressionVol(vol, session) {

    const boutonSupprimer = document.getElementById("supprimer-vol");

    if (!boutonSupprimer || !session) return;

    boutonSupprimer.addEventListener("click", async () => {

        const confirmation = window.confirm(
            "Voulez-vous vraiment supprimer ce vol ?\n\n" +
            "Cette opération supprimera également ses photos, " +
            "ses traces IGC et ses informations personnelles.\n\n" +
            "Cette suppression est définitive."
        );

        if (!confirmation) return;

        boutonSupprimer.disabled = true;
        boutonSupprimer.textContent = "Suppression...";

        try {

            // 1. Récupération des chemins des photos

            const { data: photos, error: erreurPhotos } = await supabase
                .from("vol_photos")
                .select("storage_path")
                .eq("vol_id", vol.id);

            if (erreurPhotos) throw erreurPhotos;


            // 2. Récupération des chemins des fichiers de traces

            const { data: traces, error: erreurTraces } = await supabase
                .from("vol_igc_traces")
                .select("storage_path")
                .eq("vol_id", vol.id);

            if (erreurTraces) throw erreurTraces;


                        // 3. Suppression des photos dans R2 et Supabase

            const cheminsPhotos = (photos || [])
                .map(photo => photo.storage_path)
                .filter(Boolean);

            const photosR2 = cheminsPhotos.filter(estPhotoR2);
            const photosSupabase = cheminsPhotos.filter(
                chemin => !estPhotoR2(chemin)
            );

            // Suppression des nouvelles photos dans R2
            for (const chemin of photosR2) {
                await supprimerPhotoR2(chemin);
            }

            // Suppression des anciennes photos dans Supabase
            if (photosSupabase.length > 0) {

                const { error } = await supabase.storage
                    .from("vol-photos")
                    .remove(photosSupabase);

                if (error) throw error;
            }

            // 4. Suppression des fichiers de traces dans Storage

            const cheminsIGC = (traces || [])
                .map(trace => trace.storage_path)
                .filter(Boolean);

            if (cheminsIGC.length > 0) {

                const { error } = await supabase.storage
                    .from("vol-igc")
                    .remove(cheminsIGC);

                if (error) throw error;
            }


            // 5. Suppression du vol dans la table principale

            // Les lignes des tables associées seront supprimées
            // automatiquement grâce aux contraintes ON DELETE CASCADE.

            const { data: volSupprime, error: erreurSuppression } =
                await supabase
                    .from("vols")
                    .delete()
                    .eq("id", vol.id)
                    .eq("owner_id", session.user.id)
                    .select("id")
                    .maybeSingle();

            if (erreurSuppression) throw erreurSuppression;

            if (!volSupprime) {
                throw new Error(
                    "Le vol n'a pas été supprimé. Vérifie tes droits d'accès."
                );
            }


            // 6. Retour au carnet de vol

            alert("Le vol a été supprimé.");

            window.location.href = "carnet-vol.html";


        } catch (erreur) {

            console.error("Erreur lors de la suppression du vol :", erreur);

            alert(
                "La suppression n'a pas pu être terminée :\n\n" +
                erreur.message +
                "\n\nLa fiche du vol est conservée. " +
                "Vérifie les fichiers associés avant de réessayer."
            );

            boutonSupprimer.disabled = false;
            boutonSupprimer.textContent = "Supprimer";

        }

    });
}


// =====================================
// CHARGEMENT DE LA FICHE DE VOL
// =====================================

async function chargerVol() {

    if (!volId) {
        fiche.textContent = "Aucun vol sélectionné.";
        return;
    }

    const { data: vol, error } = await supabase
        .from("vols")
        .select(`
    *,
    sites ( nom ),
    voiles ( nom ),
    sites_traces ( id, nom, lien_visugpx )
`)
        .eq("id", volId)
        .single();

    if (error) {
        console.error(error);
        fiche.textContent = "Impossible de charger cette fiche de vol.";
        return;
    }

    const { data: tracesIGC, error: erreurTracesIGC } = await supabase
        .from("vol_igc_traces")
        .select("*")
        .eq("vol_id", volId)
        .order("ordre", { ascending: true });

    if (erreurTracesIGC) {
        console.error("Erreur chargement des traces IGC :", erreurTracesIGC);
    }

    titre.textContent = vol.titre || "Fiche de vol";


   

    // =====================================
    // VÉRIFICATION DE LA CONNEXION UTILISATEUR
    // =====================================

    const { data: { session } } = await supabase.auth.getSession();

    const boutonModifier = document.getElementById("modifier-vol");
    const boutonSupprimer = document.getElementById("supprimer-vol");

    const estProprietaire =
        session && session.user.id === vol.owner_id;

    if (estProprietaire) {

        boutonModifier.hidden = false;
        boutonSupprimer.hidden = false;

        preparerModificationVol(vol, session);

        preparerSuppressionVol(vol, session);
    }


    // =====================================
    // RÉCUPÉRATION DES INFORMATIONS PRIVÉES
    // =====================================

    let infosPrivees = null;

    if (session) {

        const { data, error } = await supabase
            .from("vols_informations_privees")
            .select("*")
            .eq("vol_id", volId)
            .maybeSingle();

        if (error) {
            console.error(
                "Erreur chargement des informations privées :",
                error
            );
        } else {
            infosPrivees = data;
        }
    }


    // =====================================
    // BLOC INFORMATIONS PERSONNELLES
    // =====================================

    function afficherLienPrive(url, nom) {

        if (!url) return "";

        try {

            const adresse = new URL(url);

            if (!["http:", "https:"].includes(adresse.protocol)) {
                return "";
            }

            return `
                <div>
                    <a href="${echapper(adresse.href)}"
                       target="_blank"
                       rel="noopener noreferrer">
                        ${nom}
                    </a>
                </div>
            `;

        } catch {
            return "";
        }
    }

    const blocPrive = session && infosPrivees ? `

        <section class="fiche-section bloc-prive">

            <h2>Informations personnelles</h2>
<div class="fiche-section-interieur">
            ${infosPrivees.recit ? `
                <div class="recit-vol">
                    <h3>Récit</h3>
                    <p>${echapper(infosPrivees.recit)}</p>
                </div>
            ` : ""}

            
</div>
        </section>

    ` : "";
// =====================================
// BLOC INFORMATIONS DU VOL
// =====================================

const blocInfosVol = `

    <section class="fiche-section bloc-infos-vol">

        <h2>Informations du vol</h2>
<div class="fiche-section-interieur">
        <div class="infos-vol">

            <div>
                <strong>Type de montée</strong>
                <span>${afficherTypeMontee(vol.type_montee)}</span>
            </div>

            <div>
                <strong>Voile</strong>
                <span>${afficherVoile(vol.voiles?.nom)}</span>
            </div>

            <div>
                <strong>Type de vol</strong>
                <span>${afficherValeur(vol.type_vol)}</span>
            </div>

            <div>
                <strong>Type d'atterrissage</strong>
                <span>${afficherValeur(vol.type_atterrissage)}</span>
            </div>


        </div>

        ${vol.particularites ? `
            <div class="info-complementaire">
                <strong>Particularités</strong>
                <p>${echapper(vol.particularites)}</p>
            </div>
        ` : ""}

        ${vol.compagnons ? `
            <div class="info-complementaire">
                <strong>Compagnons</strong>
                <span>${echapper(vol.compagnons)}</span>
            </div>
        ` : ""}

        ${session && infosPrivees ? `
            <div class="liens-vol-prives">
                ${afficherLienPrive(infosPrivees.lien_syride, "Syride")}
                ${afficherLienPrive(infosPrivees.lien_xcontest, "XContest")}
                ${afficherLienPrive(infosPrivees.lien_sporttrackslive, "SportTrackLive")}
            </div>
        ` : ""}
</div>
    </section>

`;
 // =====================================
    // AFFICHAGE CONDITIONNEL DU BLOC RANDONNÉE
    // =====================================

    const typesMontee = (vol.type_montee || "")
        .split(",")
        .map(type => type.trim().toLowerCase());

    const afficherRandonnee = typesMontee.some(type =>
        type === "rando" ||
        (type.startsWith("mixte ") && type.endsWith("/rando"))
    );

   const blocRandonnee = afficherRandonnee ? `

    <section class="fiche-section bloc-randonnee">

        <h2>Randonnée</h2>
<div class="fiche-section-interieur">
        <div class="infos-randonnee">

            <div>
                <strong>D+</strong>
                <span>${afficherValeur(vol.d_plus)} m</span>
            </div>

            <div>
                <strong>Temps de marche</strong>
                <span>${afficherValeur(vol.temps_marche)}</span>
            </div>

            <div>
                <strong>Distance de marche</strong>
                <span>${afficherValeur(vol.distance_marche)} km</span>
            </div>

        </div>

        ${session && infosPrivees?.lien_visugpx ? `
            <div class="liens-vol-prives">
                ${afficherLienPrive(infosPrivees.lien_visugpx, "VisuGPX")}
            </div>
        ` : ""}
</div>
    </section>

` : "";

    // =====================================
    // STATISTIQUES DES TRACES
    // =====================================

    const igcAnalyse = tracesIGC && tracesIGC.length > 0;

    const tempsVolTotal = igcAnalyse
        ? tracesIGC.reduce(
            (total, trace) => total + (trace.temps_vol_secondes || 0),
            0
        )
        : 0;

    const altitudeMaxGPS = igcAnalyse
        ? Math.max(...tracesIGC.map(
            trace => trace.altitude_max_gps_m || 0
        ))
        : 0;

    const distanceTotale = igcAnalyse
        ? tracesIGC.reduce(
            (total, trace) => total + (trace.distance_vol_km || 0),
            0
        )
        : 0;


    // =====================================
    // BLOC TRACE GPS
    // =====================================

    const blocTrace = `

        <section class="fiche-section bloc-trace">

            <h2>Trace GPS</h2>

            ${igcAnalyse ? `

                <div id="carte-trace">
                    Carte de la trace à afficher.
                </div>

                <div class="infos-trace">

                    <div>
                        <strong>Temps de vol</strong>
                        <span>${formaterDuree(tempsVolTotal)}</span>
                    </div>

                    <div>
                        <strong>Altitude maximale GPS</strong>
                        <span>${afficherValeur(altitudeMaxGPS)} m</span>
                    </div>

                    <div>
                        <strong>Distance FFVL</strong>
                        <span>${afficherValeur(distanceTotale)} km</span>
                    </div>

                </div>

            ` : `

                <p>Aucune trace GPS enregistrée pour ce vol.</p>

            `}

        </section>

    `;


    // =====================================
    // CONSTRUCTION DE LA FICHE
    // =====================================

    fiche.innerHTML = `

       <div class="fiche-entete">

     <p>
        ${formaterDate(vol.date)}
        · Vol n°${afficherValeur(vol.numero_vol)}
        · ${
            vol.site_id && vol.sites?.nom
                ? `<a href="fiche-site.html?id=${encodeURIComponent(vol.site_id)}">${echapper(vol.sites.nom)}</a>`
                : "Site non renseigné"
        }
    </p>

    ${vol.sites_traces ? `
        <p>
            Randonnée :
            <a href="${echapper(vol.sites_traces.lien_visugpx || "#")}"
               ${vol.sites_traces.lien_visugpx ? 'target="_blank" rel="noopener noreferrer"' : ""}
            >${echapper(vol.sites_traces.nom || "Trace sans nom")}</a>
        </p>
    ` : ""}

</div>

        <section class="fiche-section bloc-photos">

            <div id="photos-vol"></div>

        </section>

        ${blocRandonnee}

        ${blocInfosVol}

        ${blocTrace}

        ${blocPrive}

    `;


    // Afficher la carte si des traces existent

    if (igcAnalyse) {
        afficherCarteTrace(tracesIGC);
    }


    // Afficher la galerie

    await afficherPhotos(estProprietaire, session);

} // FIN DE chargerVol()


// =====================================
// LANCEMENT
// =====================================

chargerVol();
preparerNavigationVol();