
import { supabase } from "./supabase-client.js";
import {
    envoyerPhotoR2,
    supprimerPhotoR2,
    estPhotoR2
} from "./gestion-medias-photos.js";
// Identification du site à modifier
const parametres = new URLSearchParams(window.location.search);
const siteId = parametres.get("id");

if (!siteId) {
    window.location.href = "sites-vol.html";
}

// Éléments du formulaire
const formulaire = document.getElementById("formulaire-ajout-site");
const champNom = document.getElementById("nom-nouveau-site");
const champPhoto = document.getElementById("photo-nouveau-site");
const champLegendePhoto = document.getElementById("legende-photo-nouveau-site");
const selectMassif = document.getElementById("massif-nouveau-site");
const champLienWeb = document.getElementById("lien-web-site");
const champInfosComplementaires = document.getElementById("infos-complementaires-site");
const champMarcheAcces = document.getElementById("marche-acces-site");
const champInfosDecollage = document.getElementById("infos-decollage-site");
const champInfosAtterrissage = document.getElementById("infos-atterrissage-site");
const champNouveauMassif = document.getElementById("nouveau-massif");
const boutonAjoutMassif = document.getElementById("bouton-ajout-massif");
const message = document.getElementById("message-ajout-site");
const boutonEnregistrer = document.getElementById("bouton-enregistrer-site");
const boutonSupprimerPhoto = document.getElementById("bouton-supprimer-photo-site");
// Éléments de la carte et des points GPS
const selectCategorie = document.getElementById("categorie-nouveau-point");
const conteneurTypeAutre = document.getElementById("type-autre-container");
const selectTypeAutre = document.getElementById("type-nouveau-point");
const champNouveauTypePoint = document.getElementById("nouveau-type-point");
const boutonAjoutTypePoint = document.getElementById("bouton-ajout-type-point");
const champNomPoint = document.getElementById("nom-nouveau-point");
const champAltitude = document.getElementById("altitude-nouveau-point");
const latitudePoint = document.getElementById("latitude-nouveau-point");
const longitudePoint = document.getElementById("longitude-nouveau-point");
const boutonAjouterPoint = document.getElementById("bouton-ajouter-point");
const listePoints = document.getElementById("liste-points-nouveau-site");
// Éléments des randonnées GPX
const champFichiersGPX = document.getElementById("fichiers-gpx-site");
const listeTraces = document.getElementById("liste-traces-nouveau-site");

// Randonnées du site
const tracesAjoutees = [];



// Points du site
const pointsAjoutes = [];

// Identifiants des points déjà présents en base
const idsPointsExistants = new Set();

// Données du site en cours de modification
let siteActuel = null;
let photoActuelle = null;

let carteAjoutSite;
let marqueurSelection = null;
let coordonneesSelection = null;
let indexPointEnModification = null;

// Initialisation de la carte
function initialiserCarte() {

    carteAjoutSite = window.L.map("carte-ajout-site").setView([44.7, 5.2], 8);

    // Fond OpenStreetMap
    const osm = window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; OpenStreetMap'
    });

    // Fond OpenTopoMap
    const topo = window.L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
        maxZoom: 17,
        attribution: '&copy; OpenStreetMap contributors, SRTM | OpenTopoMap'
    });

    // Fond satellite Esri
    const satellite = window.L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
            attribution: 'Sources: Esri, Maxar, Earthstar Geographics, and the GIS User Community'
        }
    );

    // OpenTopoMap affiché par défaut
    topo.addTo(carteAjoutSite);

    // Sélecteur de fonds de carte
    window.L.control.layers({
        "OpenTopoMap (relief)": topo,
        "OpenStreetMap": osm,
        "Satellite": satellite
    }).addTo(carteAjoutSite);

    carteAjoutSite.on("click", async (event) => {

        const latitude = event.latlng.lat;
        const longitude = event.latlng.lng;

        coordonneesSelection = { latitude, longitude };

        latitudePoint.textContent = latitude.toFixed(6);
        longitudePoint.textContent = longitude.toFixed(6);

        if (marqueurSelection) {

            // Déplacement du marqueur existant
            marqueurSelection.setLatLng([latitude, longitude]);

        } else {

            // Création d'un marqueur pour un nouveau point
            marqueurSelection = window.L.marker([latitude, longitude])
                .addTo(carteAjoutSite);
        }

        champAltitude.value = "";
        champAltitude.placeholder = "Récupération de l'altitude…";

        await recupererAltitude(latitude, longitude);
    });
}


// Récupération automatique de l'altitude
async function recupererAltitude(latitude, longitude) {

    try {

        const url = `https://api.open-meteo.com/v1/elevation?latitude=${latitude}&longitude=${longitude}`;

        const reponse = await fetch(url);

        if (!reponse.ok) {
            throw new Error("Erreur de récupération de l'altitude");
        }

        const resultat = await reponse.json();

        if (resultat.elevation && resultat.elevation[0] !== null) {
            champAltitude.value = Math.round(resultat.elevation[0]);
            champAltitude.placeholder = "";
        } else {
            champAltitude.placeholder = "Altitude à saisir manuellement";
        }

    } catch (error) {

        console.error("Erreur d'altitude :", error);
        champAltitude.placeholder = "Altitude à saisir manuellement";
    }
}


// Chargement des types de points
async function chargerTypesPoints() {

    const { data, error } = await supabase
        .from("sites_types_points")
        .select("id, nom")
        .order("ordre", { ascending: true });

    if (error) {
        console.error("Erreur de chargement des types :", error);
        return;
    }

    selectTypeAutre.replaceChildren();

    const optionVide = document.createElement("option");
    optionVide.value = "";
    optionVide.textContent = "Choisir un type";
    selectTypeAutre.appendChild(optionVide);

    data.forEach(type => {

        const option = document.createElement("option");
        option.value = type.id;
        option.textContent = type.nom;

        selectTypeAutre.appendChild(option);
    });
}
// Ajouter un nouveau type de point
boutonAjoutTypePoint.addEventListener("click", async () => {

    const session = await verifierConnexion();

    if (!session) {
        return;
    }

    const nom = champNouveauTypePoint.value.trim();

    if (!nom) {
        message.textContent = "Saisis le nom du nouveau type.";
        return;
    }

    const { data, error } = await supabase
        .from("sites_types_points")
        .insert({ nom })
        .select("id, nom")
        .single();

    if (error) {
        console.error("Erreur d'ajout du type :", error);
        message.textContent = "Impossible d'ajouter ce type. Il existe peut-être déjà.";
        return;
    }

    await chargerTypesPoints();

    selectTypeAutre.value = data.id;
    champNouveauTypePoint.value = "";

    message.textContent = "Nouveau type ajouté.";
});

// Affichage ou masquage du choix du type
selectCategorie.addEventListener("change", () => {

    conteneurTypeAutre.hidden = selectCategorie.value !== "autre";
});


// Ajouter ou modifier un point dans la liste
boutonAjouterPoint.addEventListener("click", () => {

    if (!coordonneesSelection) {
        message.textContent = "Clique sur la carte pour positionner le point.";
        return;
    }

    const nom = champNomPoint.value.trim();

    if (!nom) {
        message.textContent = "Saisis un nom pour ce point.";
        return;
    }

    if (selectCategorie.value === "autre" && !selectTypeAutre.value) {
        message.textContent = "Choisis le type de ce point.";
        return;
    }

    const point = {
        nom,
        categorie: selectCategorie.value,
        type_id: selectCategorie.value === "autre"
            ? selectTypeAutre.value
            : null,
        latitude: coordonneesSelection.latitude,
        longitude: coordonneesSelection.longitude,
        altitude_m: champAltitude.value === ""
            ? null
            : Number(champAltitude.value),
        marqueur: marqueurSelection
    };

    if (indexPointEnModification !== null) {

    // Mise à jour du point existant
    const ancienPoint = pointsAjoutes[indexPointEnModification];

    point.id = ancienPoint.id;
point.marqueur = ancienPoint.marqueur;

pointsAjoutes[indexPointEnModification] = point;

    message.textContent = "Point modifié.";

    } else {

        // Ajout d'un nouveau point
        pointsAjoutes.push(point);

        message.textContent = "Point ajouté à la liste.";
    }

    afficherListePoints();

    indexPointEnModification = null;
    marqueurSelection = null;
    coordonneesSelection = null;

    latitudePoint.textContent = "—";
    longitudePoint.textContent = "—";
    champNomPoint.value = "";
    champAltitude.value = "";
    champAltitude.placeholder = "";

    boutonAjouterPoint.textContent = "Ajouter le point";
});

// Affichage de la liste des points ajoutés
function afficherListePoints() {

    listePoints.replaceChildren();

    pointsAjoutes.forEach((point, index) => {

        const bloc = document.createElement("div");

        const categorie = point.categorie === "decollage"
            ? "Décollage"
            : point.categorie === "atterrissage"
                ? "Atterrissage"
                : "Autre";

        const altitude = point.altitude_m !== null
            ? `${point.altitude_m} m`
            : "Non renseignée";

        const texte = document.createElement("p");

        texte.textContent =
            `${point.nom} — ${categorie} — ${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)} — ${altitude}`;
const boutonModifier = document.createElement("button");

boutonModifier.type = "button";
boutonModifier.textContent = "Modifier";

boutonModifier.addEventListener("click", () => {

    indexPointEnModification = index;

    champNomPoint.value = point.nom;
    selectCategorie.value = point.categorie;
    selectTypeAutre.value = point.type_id || "";
    conteneurTypeAutre.hidden = point.categorie !== "autre";
    champAltitude.value = point.altitude_m ?? "";

    coordonneesSelection = {
        latitude: point.latitude,
        longitude: point.longitude
    };

    latitudePoint.textContent = point.latitude.toFixed(6);
    longitudePoint.textContent = point.longitude.toFixed(6);

   if (marqueurSelection && marqueurSelection !== point.marqueur) {
    carteAjoutSite.removeLayer(marqueurSelection);
}

marqueurSelection = point.marqueur;

    carteAjoutSite.setView([
        point.latitude,
        point.longitude
    ], 13);

    boutonAjouterPoint.textContent = "Enregistrer les modifications";

    message.textContent = "Modification du point : " + point.nom;
});
        const boutonSupprimer = document.createElement("button");

        boutonSupprimer.type = "button";
        boutonSupprimer.textContent = "Supprimer";

        boutonSupprimer.addEventListener("click", () => {

    if (point.marqueur) {
        carteAjoutSite.removeLayer(point.marqueur);
    }

    pointsAjoutes.splice(index, 1);

    if (indexPointEnModification === index) {

    if (marqueurSelection) {
        carteAjoutSite.removeLayer(marqueurSelection);
    }

    indexPointEnModification = null;
    marqueurSelection = null;
        coordonneesSelection = null;

        champNomPoint.value = "";
        champAltitude.value = "";
        latitudePoint.textContent = "—";
        longitudePoint.textContent = "—";

        boutonAjouterPoint.textContent = "Ajouter le point";
    } else if (
        indexPointEnModification !== null &&
        indexPointEnModification > index
    ) {
        indexPointEnModification--;
    }

    afficherListePoints();
});

        bloc.appendChild(texte);
bloc.appendChild(boutonModifier);
bloc.appendChild(boutonSupprimer);

        listePoints.appendChild(bloc);
    });
}

// Analyse d'un fichier GPX
async function analyserFichierGPX(fichier) {

    const contenu = await fichier.text();
    const documentGPX = new DOMParser().parseFromString(
        contenu,
        "application/xml"
    );

    if (documentGPX.querySelector("parsererror")) {
        throw new Error("Fichier GPX invalide.");
    }

    const segments = [];

    // Récupération des segments de randonnée
    const segmentsGPX = documentGPX.getElementsByTagNameNS("*", "trkseg");

    for (const segment of segmentsGPX) {

        const points = Array.from(
            segment.getElementsByTagNameNS("*", "trkpt")
        );

        if (points.length > 0) {
            segments.push(points);
        }
    }

    // Si le fichier contient une route GPX plutôt qu'une trace
    if (segments.length === 0) {

        const pointsRoute = Array.from(
            documentGPX.getElementsByTagNameNS("*", "rtept")
        );

        if (pointsRoute.length > 0) {
            segments.push(pointsRoute);
        }
    }

    if (segments.length === 0) {
        throw new Error("Aucun point GPS trouvé dans ce fichier.");
    }

    let distanceTotale = 0;
    let denivelePositif = 0;

    const coordonnees = [];

    // Calcul des distances et du dénivelé
    segments.forEach(segment => {

        const ligne = [];
        let altitudePrecedente = null;

        const points = segment.map(point => {

            const latitude = Number(point.getAttribute("lat"));
            const longitude = Number(point.getAttribute("lon"));

            const elementAltitude = point.getElementsByTagNameNS("*", "ele")[0];

            const altitude = elementAltitude
                ? Number(elementAltitude.textContent)
                : null;

            if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
                return null;
            }

            return {
                latitude,
                longitude,
                altitude: Number.isFinite(altitude) ? altitude : null
            };
        }).filter(Boolean);

        points.forEach((point, index) => {

            ligne.push([point.longitude, point.latitude]);

            if (index > 0) {

                const precedent = points[index - 1];

                distanceTotale += calculerDistance(
                    precedent.latitude,
                    precedent.longitude,
                    point.latitude,
                    point.longitude
                );
            }

            if (point.altitude !== null) {

                if (altitudePrecedente !== null) {

                    const difference = point.altitude - altitudePrecedente;

                    if (difference > 0) {
                        denivelePositif += difference;
                    }
                }

                altitudePrecedente = point.altitude;
            }
        });

        if (ligne.length > 0) {
            coordonnees.push(ligne);
        }
    });

    if (coordonnees.length === 0) {
        throw new Error("Aucune coordonnée GPS exploitable.");
    }

    return {
        nom: fichier.name.replace(/\.gpx$/i, ""),
        fichier,
        distance_km: Math.round(distanceTotale * 100) / 100,
        denivele_positif_m: Math.round(denivelePositif),
        trace_geojson: {
            type: "MultiLineString",
            coordinates: coordonnees
        }
    };
}


// Calcul de la distance entre deux coordonnées GPS (Haversine)
function calculerDistance(lat1, lon1, lat2, lon2) {

    const rayonTerre = 6371;
    const radians = Math.PI / 180;

    const differenceLat = (lat2 - lat1) * radians;
    const differenceLon = (lon2 - lon1) * radians;

    const a =
        Math.sin(differenceLat / 2) ** 2 +
        Math.cos(lat1 * radians) *
        Math.cos(lat2 * radians) *
        Math.sin(differenceLon / 2) ** 2;

    return 2 * rayonTerre * Math.atan2(
        Math.sqrt(a),
        Math.sqrt(1 - a)
    );
}

// Sélection et analyse des fichiers GPX
champFichiersGPX.addEventListener("change", async () => {

    const fichiers = Array.from(champFichiersGPX.files);
    let nombreAjoute = 0;
    let nombreIgnore = 0;

    for (const fichier of fichiers) {

        if (tracesAjoutees.length >= 5) {
            nombreIgnore++;
            continue;
        }

        try {
            const trace = await analyserFichierGPX(fichier);
            tracesAjoutees.push(trace);
            nombreAjoute++;

        } catch (erreur) {
            console.error("Erreur d'analyse GPX :", fichier.name, erreur);
            message.textContent = `${fichier.name} : ${erreur.message}`;
        }
    }

    champFichiersGPX.value = "";
    afficherListeTraces();

    if (nombreIgnore > 0) {
        message.textContent =
            `Limite de 5 randonnées atteinte. ${nombreIgnore} fichier(s) ignoré(s).`;
    } else if (nombreAjoute > 0) {
        message.textContent =
            `${nombreAjoute} randonnée(s) ajoutée(s). ${tracesAjoutees.length}/5 au total.`;
    }
});


// Affichage des randonnées sélectionnées
function afficherListeTraces() {

    listeTraces.replaceChildren();

    tracesAjoutees.forEach((trace, index) => {

        const bloc = document.createElement("div");

        const nom = document.createElement("strong");
        nom.textContent = trace.nom;

        // Lien VisuGPX propre à cette randonnée
        const labelVisuGPX = document.createElement("label");
        labelVisuGPX.textContent = "Lien VisuGPX";

        const lienVisuGPX = document.createElement("input");
        lienVisuGPX.type = "url";
        lienVisuGPX.placeholder = "https://www.visugpx.com/...";
        lienVisuGPX.value = trace.lien_visugpx || "";

        lienVisuGPX.addEventListener("change", () => {
            trace.lien_visugpx = lienVisuGPX.value.trim() || null;
        });

        const labelDistance = document.createElement("label");
        labelDistance.textContent = "Distance (km)";

        const distance = document.createElement("input");
        distance.type = "number";
        distance.step = "0.01";
        distance.min = "0";
        distance.value = trace.distance_km;

        distance.addEventListener("change", () => {
            trace.distance_km = Number(distance.value);
        });

        const labelDenivele = document.createElement("label");
        labelDenivele.textContent = "Dénivelé positif (m)";

        const denivele = document.createElement("input");
        denivele.type = "number";
        denivele.step = "1";
        denivele.min = "0";
        denivele.value = trace.denivele_positif_m;

        denivele.addEventListener("change", () => {
            trace.denivele_positif_m = Number(denivele.value);
        });

        const boutonSupprimer = document.createElement("button");
        boutonSupprimer.type = "button";
        boutonSupprimer.textContent = "Supprimer";

        boutonSupprimer.addEventListener("click", () => {
            tracesAjoutees.splice(index, 1);
            afficherListeTraces();
        });

        bloc.append(
            nom,
            labelVisuGPX,
            lienVisuGPX,
            labelDistance,
            distance,
            labelDenivele,
            denivele,
            boutonSupprimer
        );

        listeTraces.appendChild(bloc);
    });
}

// Vérification de la connexion et du propriétaire
async function verifierConnexion() {
    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
        message.textContent = "Connecte-toi pour pouvoir modifier ce site.";
        boutonEnregistrer.disabled = true;
        return null;
    }

    if (siteActuel && session.user.id !== siteActuel.owner_id) {
        message.textContent = "Tu n'es pas autorisé à modifier ce site.";
        boutonEnregistrer.disabled = true;
        return null;
    }

    return session;
}

// Chargement des massifs
async function chargerMassifs() {

    const { data, error } = await supabase
        .from("massifs")
        .select("id, nom")
        .order("nom");

    if (error) {
        console.error("Erreur de chargement des massifs :", error);
        message.textContent = "Impossible de charger les massifs.";
        return;
    }

    selectMassif.replaceChildren();

    const optionVide = document.createElement("option");
    optionVide.value = "";
    optionVide.textContent = "Choisir un massif";
    selectMassif.appendChild(optionVide);

    data.forEach(massif => {
        const option = document.createElement("option");
        option.value = massif.id;
        option.textContent = massif.nom;
        selectMassif.appendChild(option);
    });
}
// Chargement du site à modifier
async function chargerSite() {

    const { data, error } = await supabase
        .from("sites")
        .select("*")
        .eq("id", siteId)
        .single();

    if (error || !data) {
        message.textContent = "Impossible de charger ce site.";
        boutonEnregistrer.disabled = true;
        return;
    }

    const { data: { session } } = await supabase.auth.getSession();

    if (!session || session.user.id !== data.owner_id) {
        message.textContent = "Tu n'es pas autorisé à modifier ce site.";
        boutonEnregistrer.disabled = true;
        return;
    }

    siteActuel = data;
photoActuelle = data.photo_principale;

boutonSupprimerPhoto.hidden = !photoActuelle;
boutonEnregistrer.disabled = false;
    champNom.value = data.nom || "";
	champLegendePhoto.value = data.legende_photo || "";
selectMassif.value = data.massif_id || "";
champMarcheAcces.value = data.marche_acces || "";
champInfosDecollage.value = data.infos_decollage || "";
champInfosAtterrissage.value = data.infos_atterrissage || "";
champInfosComplementaires.value = data.infos_complementaires || "";
champLienWeb.value = data.lien_web || "";

    document.querySelectorAll(
        "#orientations-nouveau-site input"
    ).forEach(input => {
        input.checked = (data.orientations || []).includes(input.value);
    });
	document.querySelectorAll(
    "#types-vol-nouveau-site input"
).forEach(input => {
    input.checked = (data.types_vol || []).includes(input.value);
});
}
// Chargement des points GPS existants
async function chargerPoints() {

    const { data, error } = await supabase
        .from("sites_points")
        .select("id, nom, categorie, type_id, latitude, longitude, altitude_m")
        .eq("site_id", siteId)
        .order("ordre", { ascending: true });

    if (error) {
        console.error("Erreur de chargement des points :", error);
        message.textContent = "Impossible de charger les points GPS.";
        return;
    }

    pointsAjoutes.length = 0;

    data.forEach(point => {
        idsPointsExistants.add(point.id);
    

        const marqueur = window.L.marker(
            [point.latitude, point.longitude]
        ).addTo(carteAjoutSite);

        pointsAjoutes.push({
            ...point,
            marqueur
        });
    });

    afficherListePoints();

    if (pointsAjoutes.length > 0) {
        const limites = window.L.featureGroup(
            pointsAjoutes.map(point => point.marqueur)
        ).getBounds();

        carteAjoutSite.fitBounds(limites, { padding: [30, 30] });
    }
}
// Chargement des randonnées existantes
async function chargerTraces() {

    const { data, error } = await supabase
        .from("sites_traces")
        .select("id, nom, storage_path, distance_km, denivele_positif_m, trace_geojson, ordre, lien_visugpx")
        .eq("site_id", siteId)
        .order("ordre", { ascending: true });

    if (error) {
        console.error("Erreur de chargement des randonnées :", error);
        message.textContent = "Impossible de charger les randonnées.";
        return;
    }

    tracesAjoutees.length = 0;

    data.forEach(trace => {
		
        tracesAjoutees.push({
            ...trace,
            fichier: null
        });
    });

    afficherListeTraces();
}
// Ajouter un massif
boutonAjoutMassif.addEventListener("click", async () => {

    const session = await verifierConnexion();

    if (!session) {
        return;
    }

    const nom = champNouveauMassif.value.trim();

    if (!nom) {
        message.textContent = "Saisis le nom du nouveau massif.";
        return;
    }

    const { data, error } = await supabase
        .from("massifs")
        .insert({ nom })
        .select("id, nom")
        .single();

    if (error) {
        console.error("Erreur d'ajout du massif :", error);
        message.textContent = "Impossible d'ajouter ce massif. Il existe peut-être déjà.";
        return;
    }

    await chargerMassifs();

    selectMassif.value = data.id;
    champNouveauMassif.value = "";
    message.textContent = "Massif ajouté.";
});

// Récupération des orientations sélectionnées
function recupererOrientations() {

    return Array.from(
        document.querySelectorAll(
            "#orientations-nouveau-site input:checked"
        )
    ).map(input => input.value);
}

// Récupération des types de vol sélectionnés
function recupererTypesVol() {

    return Array.from(
        document.querySelectorAll(
            "#types-vol-nouveau-site input:checked"
        )
    ).map(input => input.value);
}
// Suppression de la photo principale
boutonSupprimerPhoto.addEventListener("click", async () => {

    const session = await verifierConnexion();

    if (!session || !photoActuelle) {
        return;
    }

    if (!confirm("Veux-tu vraiment supprimer la photo principale de ce site ?")) {
        return;
    }

    boutonSupprimerPhoto.disabled = true;
    boutonEnregistrer.disabled = true;
    message.textContent = "Suppression de la photo…";

    try {

        // Suppression du fichier sur R2 ou Supabase
        if (estPhotoR2(photoActuelle)) {

            await supprimerPhotoR2(photoActuelle);

        } else {

            const { error } = await supabase.storage
                .from("sites-photos")
                .remove([photoActuelle]);

            if (error) throw error;
        }

        // Mise à jour de la fiche du site
        const { error } = await supabase
            .from("sites")
            .update({
                photo_principale: null,
                legende_photo: null
            })
            .eq("id", siteId)
            .eq("owner_id", session.user.id);

        if (error) throw error;

        photoActuelle = null;
        champLegendePhoto.value = "";
        champPhoto.value = "";
        boutonSupprimerPhoto.hidden = true;

        message.textContent = "Photo supprimée.";

    } catch (erreur) {

        console.error("Erreur de suppression de la photo :", erreur);
        message.textContent = "Impossible de supprimer la photo : " + erreur.message;

    } finally {

        boutonSupprimerPhoto.disabled = false;
        boutonEnregistrer.disabled = false;
    }
});
// Enregistrement du site
formulaire.addEventListener("submit", async (event) => {

    event.preventDefault();

    const session = await verifierConnexion();

    if (!session) {
        return;
    }

    const nom = champNom.value.trim();

    if (!nom) {
        message.textContent = "Le nom du site est obligatoire.";
        return;
    }

    boutonEnregistrer.disabled = true;
    message.textContent = "Enregistrement du site…";

    let cheminPhoto = photoActuelle;
	let nouvellePhoto = null;

        // Envoi de la nouvelle photo sur Cloudflare R2
    const fichier = champPhoto.files[0];

    if (fichier) {
        try {
            cheminPhoto = await envoyerPhotoR2(fichier, "sites");
            nouvellePhoto = cheminPhoto;
        } catch (erreur) {
            console.error("Erreur d'envoi de la photo :", erreur);
            message.textContent = `Impossible d'envoyer la photo : ${erreur.message}`;
            boutonEnregistrer.disabled = false;
            return;
        }
    }

    // Mise à jour des informations du site
const { data, error } = await supabase
    .from("sites")
    .update({
    nom,
    photo_principale: cheminPhoto,
	legende_photo: champLegendePhoto.value.trim() || null,
    massif_id: selectMassif.value || null,
    orientations: recupererOrientations(),
    types_vol: recupererTypesVol(),
        marche_acces: champMarcheAcces.value.trim() || null,
    infos_decollage: champInfosDecollage.value.trim() || null,
    infos_atterrissage: champInfosAtterrissage.value.trim() || null,
    infos_complementaires: champInfosComplementaires.value.trim() || null,
    lien_web: champLienWeb.value.trim() || null
})
    .eq("id", siteId)
    .select("id")
    .single();

if (error) {

    console.error("Erreur de mise à jour du site :", error);

     // Suppression de la nouvelle photo R2 si la mise à jour a échoué
    if (nouvellePhoto) {
        try {
            await supprimerPhotoR2(nouvellePhoto);
        } catch (erreur) {
            console.error("Erreur de suppression de la nouvelle photo R2 :", erreur);
        }
    }

    message.textContent = "Impossible de mettre à jour le site.";
    boutonEnregistrer.disabled = false;
    return;
}



       // Mise à jour des points GPS

const idsPointsConserves = [];

for (const point of pointsAjoutes) {

    const lignePoint = {
        nom: point.nom,
        categorie: point.categorie,
        type_id: point.type_id,
        latitude: point.latitude,
        longitude: point.longitude,
        altitude_m: point.altitude_m
    };

    if (point.id) {

        // Mise à jour d'un point existant
        const { error } = await supabase
            .from("sites_points")
            .update(lignePoint)
            .eq("id", point.id)
            .eq("site_id", siteId);

        if (error) {
            console.error("Erreur de mise à jour d'un point :", error);
            message.textContent = "Impossible de mettre à jour les points GPS.";
            boutonEnregistrer.disabled = false;
            return;
        }

        idsPointsConserves.push(point.id);

    } else {

        // Ajout d'un nouveau point
        const { data: nouveauPoint, error } = await supabase
            .from("sites_points")
            .insert({
                ...lignePoint,
                site_id: siteId,
                ordre: pointsAjoutes.indexOf(point)
            })
            .select("id")
            .single();

        if (error) {
            console.error("Erreur d'ajout d'un point :", error);
            message.textContent = "Impossible d'ajouter un point GPS.";
            boutonEnregistrer.disabled = false;
            return;
        }

        point.id = nouveauPoint.id;
        idsPointsConserves.push(nouveauPoint.id);
    }
}

// Suppression des anciens points retirés de la liste
const idsPointsASupprimer = [...idsPointsExistants]
    .filter(id => !idsPointsConserves.includes(id));

if (idsPointsASupprimer.length > 0) {

    const { error } = await supabase
        .from("sites_points")
        .delete()
        .in("id", idsPointsASupprimer)
        .eq("site_id", siteId);

    if (error) {
        console.error("Erreur de suppression des points :", error);
        message.textContent = "Impossible de supprimer les points retirés.";
        boutonEnregistrer.disabled = false;
        return;
    }
}

// Mise à jour des randonnées GPX

// Récupération des traces actuellement enregistrées
const { data: tracesExistantesEnBase, error: erreurChargementTraces } = await supabase
    .from("sites_traces")
    .select("id, storage_path")
    .eq("site_id", siteId);

if (erreurChargementTraces) {
    console.error("Erreur de récupération des randonnées :", erreurChargementTraces);
    message.textContent = "Impossible de récupérer les randonnées existantes.";
    boutonEnregistrer.disabled = false;
    return;
}

const idsTracesConservees = [];

for (let index = 0; index < tracesAjoutees.length; index++) {

    const trace = tracesAjoutees[index];

    // Mise à jour d'une randonnée existante
    if (trace.id) {

        const { error } = await supabase
            .from("sites_traces")
            .update({
                distance_km: trace.distance_km,
                denivele_positif_m: trace.denivele_positif_m,
                ordre: index,				
				lien_visugpx: trace.lien_visugpx || null
            })
            .eq("id", trace.id)
            .eq("site_id", siteId);

        if (error) {
            console.error("Erreur de mise à jour d'une randonnée :", error);
            message.textContent = "Impossible de mettre à jour une randonnée.";
            boutonEnregistrer.disabled = false;
            return;
        }

        idsTracesConservees.push(trace.id);

    } else {

        // Envoi d'un nouveau fichier GPX
        const cheminGPX = `${session.user.id}/${crypto.randomUUID()}.gpx`;

        const { error: erreurGPX } = await supabase.storage
            .from("sites-gpx")
            .upload(cheminGPX, trace.fichier, {
                contentType: "application/gpx+xml",
                upsert: false
            });

        if (erreurGPX) {
            console.error("Erreur d'envoi du GPX :", erreurGPX);
            message.textContent = "Impossible d'envoyer un nouveau fichier GPX.";
            boutonEnregistrer.disabled = false;
            return;
        }

        // Enregistrement de la nouvelle randonnée
        const { data: nouvelleTrace, error } = await supabase
            .from("sites_traces")
            .insert({
                site_id: siteId,
                nom: trace.nom,
                storage_path: cheminGPX,
                distance_km: trace.distance_km,
                denivele_positif_m: trace.denivele_positif_m,
                trace_geojson: trace.trace_geojson,
                ordre: index,
				lien_visugpx: trace.lien_visugpx || null
            })
            .select("id")
            .single();

        if (error) {
            console.error("Erreur d'enregistrement du GPX :", error);

            await supabase.storage
                .from("sites-gpx")
                .remove([cheminGPX]);

            message.textContent = "Impossible d'enregistrer une nouvelle randonnée.";
            boutonEnregistrer.disabled = false;
            return;
        }

        trace.id = nouvelleTrace.id;
        trace.storage_path = cheminGPX;

        idsTracesConservees.push(nouvelleTrace.id);
    }
}

// Repérage des randonnées supprimées de la liste
const tracesASupprimer = tracesExistantesEnBase.filter(
    trace => !idsTracesConservees.includes(trace.id)
);

if (tracesASupprimer.length > 0) {

    const idsASupprimer = tracesASupprimer.map(trace => trace.id);

    const { error } = await supabase
        .from("sites_traces")
        .delete()
        .in("id", idsASupprimer)
        .eq("site_id", siteId);

    if (error) {
        console.error("Erreur de suppression des randonnées :", error);
        message.textContent = "Impossible de supprimer les randonnées retirées.";
        boutonEnregistrer.disabled = false;
        return;
    }

    // Suppression des fichiers GPX correspondants
    const cheminsASupprimer = tracesASupprimer
        .map(trace => trace.storage_path)
        .filter(Boolean);

    if (cheminsASupprimer.length > 0) {

        const { error: erreurSuppressionFichiers } = await supabase.storage
            .from("sites-gpx")
            .remove(cheminsASupprimer);

        if (erreurSuppressionFichiers) {
            console.error("Erreur de suppression des fichiers GPX :", erreurSuppressionFichiers);
        }
    }
}
// Suppression de l'ancienne photo si une nouvelle a été envoyée
if (nouvellePhoto && photoActuelle && photoActuelle !== nouvellePhoto) {

    if (estPhotoR2(photoActuelle)) {

        try {
            await supprimerPhotoR2(photoActuelle);
        } catch (erreur) {
            console.error("Erreur de suppression de l'ancienne photo R2 :", erreur);
        }

    } else {

        // Ancienne photo encore stockée dans Supabase
        const { error } = await supabase.storage
            .from("sites-photos")
            .remove([photoActuelle]);

        if (error) {
            console.error("Erreur de suppression de l'ancienne photo Supabase :", error);
        }
    }
}
    message.textContent = "Site, points GPS et randonnées enregistrés. Ouverture de sa fiche…";

    window.location.href = `fiche-site.html?id=${encodeURIComponent(data.id)}`;
});

// Actualisation du formulaire lors des changements de connexion
supabase.auth.onAuthStateChange((_event, session) => {

    if (!session) {
        boutonEnregistrer.disabled = true;
        message.textContent = "Connecte-toi pour pouvoir modifier ce site.";
        return;
    }

    if (siteActuel && session.user.id === siteActuel.owner_id) {
        boutonEnregistrer.disabled = false;
        message.textContent = "";
    } else {
        boutonEnregistrer.disabled = true;
    }
});
// Initialisation
initialiserCarte();

await verifierConnexion();
await chargerMassifs();
await chargerTypesPoints();
await chargerSite();

if (siteActuel) {
    await chargerPoints();
    await chargerTraces();
}

