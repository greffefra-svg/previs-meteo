
import { supabase } from "./supabase-client.js";

// Éléments du formulaire
const formulaire = document.getElementById("formulaire-ajout-site");
const champNom = document.getElementById("nom-nouveau-site");
const champPhoto = document.getElementById("photo-nouveau-site");
const champLegendePhoto = document.getElementById("legende-photo-nouveau-site");
const selectMassif = document.getElementById("massif-nouveau-site");
const champNouveauMassif = document.getElementById("nouveau-massif");
const boutonAjoutMassif = document.getElementById("bouton-ajout-massif");
const message = document.getElementById("message-ajout-site");
const boutonEnregistrer = document.getElementById("bouton-enregistrer-site");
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
// Éléments des informations pratiques
const champMarcheAcces = document.getElementById("marche-acces-site");
const champInfosDecollage = document.getElementById("infos-decollage-site");
const champInfosAtterrissage = document.getElementById("infos-atterrissage-site");
const champInfosComplementaires = document.getElementById("infos-complementaires-site");
const champLienWeb = document.getElementById("lien-web-site");
// Randonnées ajoutées au site
const tracesAjoutees = [];

// Points ajoutés au site
const pointsAjoutes = [];

let carteAjoutSite;
let marqueurSelection = null;
let coordonneesSelection = null;


// Initialisation de la carte
function initialiserCarte() {

    carteAjoutSite = window.L.map("carte-ajout-site").setView([44.7, 5.2], 8);

    // Fond OpenStreetMap
    const osm = window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; OpenStreetMap contributors'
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

    // Sélection d'un point sur la carte
    carteAjoutSite.on("click", async (event) => {

        const latitude = event.latlng.lat;
        const longitude = event.latlng.lng;

        coordonneesSelection = { latitude, longitude };

        latitudePoint.textContent = latitude.toFixed(6);
        longitudePoint.textContent = longitude.toFixed(6);

        if (marqueurSelection) {
            marqueurSelection.setLatLng([latitude, longitude]);
        } else {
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


// Ajouter un point à la liste
boutonAjouterPoint.addEventListener("click", () => {

    if (!coordonneesSelection) {
        message.textContent = "Clique d'abord sur la carte pour positionner le point.";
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

    pointsAjoutes.push(point);

    afficherListePoints();

    marqueurSelection = null;
    coordonneesSelection = null;

    latitudePoint.textContent = "—";
    longitudePoint.textContent = "—";
    champNomPoint.value = "";
    champAltitude.value = "";
    champAltitude.placeholder = "";

    message.textContent = "Point ajouté à la liste.";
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

        const boutonSupprimer = document.createElement("button");

        boutonSupprimer.type = "button";
        boutonSupprimer.textContent = "Supprimer";

        boutonSupprimer.addEventListener("click", () => {

            if (point.marqueur) {
                carteAjoutSite.removeLayer(point.marqueur);
            }

            pointsAjoutes.splice(index, 1);

            afficherListePoints();
        });

        bloc.appendChild(texte);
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

// Vérification de la connexion
async function verifierConnexion() {
    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
        message.textContent = "Connecte-toi pour pouvoir créer un site.";
        boutonEnregistrer.disabled = true;
        return null;
    }

    boutonEnregistrer.disabled = false;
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

    let cheminPhoto = null;

    // Envoi de la photo si elle existe
    const fichier = champPhoto.files[0];

    if (fichier) {

        const extension = fichier.name.includes(".")
            ? fichier.name.split(".").pop().toLowerCase()
            : "jpg";

        cheminPhoto = `${session.user.id}/${crypto.randomUUID()}.${extension}`;

        const { error: erreurPhoto } = await supabase.storage
            .from("sites-photos")
            .upload(cheminPhoto, fichier, {
                contentType: fichier.type,
                upsert: false
            });

        if (erreurPhoto) {
            console.error("Erreur d'envoi de la photo :", erreurPhoto);
            message.textContent = "Impossible d'envoyer la photo.";
            boutonEnregistrer.disabled = false;
            return;
        }
    }

    // Enregistrement des informations du site
    const { data, error } = await supabase
    .from("sites")
    .insert({
    id: crypto.randomUUID(),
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
    .select("id")
    .single();

    if (error) {

        console.error("Erreur d'enregistrement du site :", error);

        // Suppression de la photo si le site n'a pas pu être créé
        if (cheminPhoto) {
            await supabase.storage
                .from("sites-photos")
                .remove([cheminPhoto]);
        }

        message.textContent = "Impossible d'enregistrer le site.";
        boutonEnregistrer.disabled = false;
        return;
    }

        // Enregistrement des points GPS
    if (pointsAjoutes.length > 0) {

        const lignesPoints = pointsAjoutes.map((point, index) => ({
            site_id: data.id,
            nom: point.nom,
            categorie: point.categorie,
            type_id: point.type_id,
            latitude: point.latitude,
            longitude: point.longitude,
            altitude_m: point.altitude_m,
            ordre: index
        }));

        const { error: erreurPoints } = await supabase
            .from("sites_points")
            .insert(lignesPoints);

        if (erreurPoints) {

            console.error("Erreur d'enregistrement des points :", erreurPoints);
			message.textContent = erreurPoints.message;
            // Annulation de la création du site
            await supabase
                .from("sites")
                .delete()
                .eq("id", data.id);

            // Suppression de la photo éventuelle
            if (cheminPhoto) {
                await supabase.storage
                    .from("sites-photos")
                    .remove([cheminPhoto]);
            }

            message.textContent = "Impossible d'enregistrer les points GPS. Le site n'a pas été conservé.";
            boutonEnregistrer.disabled = false;
            return;
        }
    }

        // Enregistrement des randonnées GPX
   message.textContent = "Nombre de randonnées à enregistrer : " + tracesAjoutees.length;

if (tracesAjoutees.length > 0) {

    const cheminsGPX = [];
        const lignesTraces = [];

        for (let index = 0; index < tracesAjoutees.length; index++) {

            const trace = tracesAjoutees[index];

            const cheminGPX = `${session.user.id}/${crypto.randomUUID()}.gpx`;

            const { error: erreurGPX } = await supabase.storage
                .from("sites-gpx")
                .upload(cheminGPX, trace.fichier, {
                    contentType: "application/gpx+xml",
                    upsert: false
                });

            if (erreurGPX) {

                console.error("Erreur d'envoi du GPX :", erreurGPX);

                if (cheminsGPX.length > 0) {
                    await supabase.storage
                        .from("sites-gpx")
                        .remove(cheminsGPX);
                }

                await supabase
                    .from("sites")
                    .delete()
                    .eq("id", data.id);

                if (cheminPhoto) {
                    await supabase.storage
                        .from("sites-photos")
                        .remove([cheminPhoto]);
                }

                message.textContent = "Impossible d'envoyer les fichiers GPX. Le site n'a pas été conservé.";
                boutonEnregistrer.disabled = false;
                return;
            }

            cheminsGPX.push(cheminGPX);

            lignesTraces.push({
                site_id: data.id,
                nom: trace.nom,
                storage_path: cheminGPX,
                distance_km: trace.distance_km,
                denivele_positif_m: trace.denivele_positif_m,
				lien_visugpx: trace.lien_visugpx || null,
                trace_geojson: trace.trace_geojson,
                ordre: index
            });
        }

        const { error: erreurTraces } = await supabase
            .from("sites_traces")
            .insert(lignesTraces);

        if (erreurTraces) {

            console.error("Erreur d'enregistrement des randonnées :", erreurTraces);

            await supabase.storage
                .from("sites-gpx")
                .remove(cheminsGPX);

            await supabase
                .from("sites")
                .delete()
                .eq("id", data.id);

            if (cheminPhoto) {
                await supabase.storage
                    .from("sites-photos")
                    .remove([cheminPhoto]);
            }

            message.textContent = "Impossible d'enregistrer les randonnées. Le site n'a pas été conservé.";
            boutonEnregistrer.disabled = false;
            return;
        }
    }

    message.textContent = "Site, points GPS et randonnées enregistrés. Ouverture de sa fiche…";

    window.location.href = `fiche-site.html?id=${encodeURIComponent(data.id)}`;
});

// Actualisation du formulaire lors des changements de connexion
supabase.auth.onAuthStateChange((_event, session) => {
    boutonEnregistrer.disabled = !session;

    if (session) {
        message.textContent = "";
    } else {
        message.textContent = "Connecte-toi pour pouvoir créer un site.";
    }
});
// Initialisation
initialiserCarte();
await verifierConnexion();
await chargerMassifs();
await chargerTypesPoints();