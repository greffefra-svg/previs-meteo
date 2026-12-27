
import { supabase } from "./supabase-client.js";
import {
    obtenirUrlPhotoR2,
    estPhotoR2,
    supprimerPhotoR2
} from "./gestion-medias-photos.js";

// Éléments de la page
const nomSite = document.getElementById("nom-site");
const photoSite = document.getElementById("photo-site");
const legendePhotoSite = document.getElementById("legende-photo-site");
const massifSite = document.getElementById("massif-site");
const orientationsSite = document.getElementById("orientations-site");
const typesVolSite = document.getElementById("types-vol-site");
const marcheAcces = document.getElementById("marche-acces-site");
const infosDecollage = document.getElementById("infos-decollage-site");
const infosAtterrissage = document.getElementById("infos-atterrissage-site");
const infosComplementaires = document.getElementById("infos-complementaires-site");
const lienWeb = document.getElementById("lien-web-site");
const lienMeteo = document.getElementById("lien-meteo-site");
const tracesSite = document.getElementById("traces-site");
const message = document.getElementById("message-fiche-site");
// Boutons de gestion du site
const actionsSite = document.getElementById("actions-site");
const boutonModifierSite = document.getElementById("bouton-modifier-site");
const boutonSupprimerSite = document.getElementById("bouton-supprimer-site");
// Carte des points GPS
const messageCarte = document.getElementById("message-carte-fiche-site");



function afficherCarte(siteId) {

    const carte = window.L.map("carte-fiche-site").setView([44.7, 5.2], 10);

    // Fond OpenStreetMap
    const osm = window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; OpenStreetMap'
    });

    // Fond OpenTopoMap
    const topo = window.L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; OpenTopoMap'
    });

    // Fond satellite Esri
    const satellite = window.L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
            attribution: 'Sources: Esri, Maxar, Earthstar Geographics, and the GIS User Community'
        }
    );

    // OpenTopoMap affiché par défaut
    topo.addTo(carte);

    // Sélecteur de fonds
    window.L.control.layers({
        "OpenTopoMap (relief)": topo,
        "OpenStreetMap": osm,
        "Satellite": satellite
    }).addTo(carte);

    chargerElementsCarte(siteId, carte);
}


async function chargerElementsCarte(siteId, carte) {

    messageCarte.textContent = "Chargement des points et des traces…";
    tracesSite.replaceChildren();

    // Chargement simultané des points GPS et des traces GPX
    const [resultatPoints, resultatTraces] = await Promise.all([

        supabase
            .from("sites_points")
            .select("nom, categorie, latitude, longitude, altitude_m")
            .eq("site_id", siteId),

        supabase
            .from("sites_traces")
            .select("nom, distance_km, denivele_positif_m, trace_geojson, lien_visugpx")
            .eq("site_id", siteId)
            .order("ordre", { ascending: true })

    ]);

    if (resultatPoints.error) {
        console.error("Erreur de chargement des points :", resultatPoints.error);
    }

    if (resultatTraces.error) {
        console.error("Erreur de chargement des traces :", resultatTraces.error);
    }

    const points = resultatPoints.data || [];
    const traces = resultatTraces.data || [];

    const limites = [];
    let nombrePoints = 0;
    let nombreTraces = 0;

    // Affichage des points GPS
    const categories = {
        decollage: "Décollage",
        atterrissage: "Atterrissage",
        autre: "Autre point"
    };

    points.forEach(point => {

        if (point.latitude === null || point.longitude === null) {
            return;
        }

                const classes = {
    decollage: "marqueur-decollage",
    atterrissage: "marqueur-atterrissage",
    autre: "marqueur-autre"
};



const marqueur = window.L.marker([
    point.latitude,
    point.longitude
], {
    icon: window.L.divIcon({
        className: "",
        html: `<div class="marqueur-site ${classes[point.categorie] || "marqueur-autre"}"><span></span></div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 30],
        popupAnchor: [0, -28]
    })
}).addTo(carte);

        const altitude = point.altitude_m !== null
            ? `${point.altitude_m} m`
            : "Altitude inconnue";

        const contenu = document.createElement("div");
contenu.className = "popup-site-contenu";
        const titre = document.createElement("strong");
        titre.textContent = point.nom || categories[point.categorie] || "Point GPS";

        const detail = document.createElement("div");
        detail.textContent = `${categories[point.categorie] || "Point GPS"} – ${altitude}`;

        contenu.append(titre, detail);
        marqueur.bindPopup(contenu, {
    className: "popup-site"
});

        limites.push([point.latitude, point.longitude]);
        nombrePoints++;
    });

    
    // Couleurs des randonnées, dans l'ordre d'enregistrement
    const couleursTraces = [
        "#d35400",
        "#2878a0",
        "#2e8b57",
        "#8e44ad",
        "#c0392b"
    ];

    // Affichage des traces GPX sur la carte
    traces.forEach((trace, index) => {

        const couleur = couleursTraces[index % couleursTraces.length];

        if (trace.trace_geojson) {

            try {
                let geojson = trace.trace_geojson;

                if (typeof geojson === "string") {
                    geojson = JSON.parse(geojson);
                }

                const couche = window.L.geoJSON(geojson, {
                    style: {
                        color: couleur,
                        weight: 4,
                        opacity: 0.85
                    }
                }).addTo(carte);

                const bornes = couche.getBounds();

                if (bornes.isValid()) {
                    limites.push(bornes.getSouthWest());
                    limites.push(bornes.getNorthEast());
                    nombreTraces++;
                }

            } catch (erreur) {
                console.error("Erreur d'affichage de la trace :", trace.nom, erreur);
            }
        }
    });

  
    // Liste des randonnées
    if (traces.length === 0) {

        tracesSite.textContent = "Aucune trace de randonnée enregistrée pour ce site.";

    } else {

        const liste = document.createElement("ul");

        traces.forEach((trace, index) => {

            const couleur = couleursTraces[index % couleursTraces.length];

            const element = document.createElement("li");

            const ligne = document.createElement("span");
            ligne.style.display = "inline-block";
            ligne.style.width = "24px";
            ligne.style.borderTop = `4px solid ${couleur}`;
            ligne.style.marginRight = "10px";
            ligne.style.verticalAlign = "middle";

            const nom = document.createElement("strong");
            nom.textContent = trace.nom || "Trace sans nom";

            const details = document.createElement("p");

            const distance = trace.distance_km !== null
                ? `${Number(trace.distance_km).toLocaleString("fr-FR")} km`
                : "Distance non renseignée";

            const denivele = trace.denivele_positif_m !== null
                ? `${trace.denivele_positif_m} m de dénivelé positif`
                : "Dénivelé non renseigné";

            details.appendChild(
                document.createTextNode(`${distance} – ${denivele}`)
            );

            // Lien VisuGPX sur la même ligne
            if (trace.lien_visugpx) {

                const lien = document.createElement("a");
                lien.href = trace.lien_visugpx;
                lien.textContent = "Voir sur VisuGPX";
                lien.target = "_blank";
                lien.rel = "noopener noreferrer";

                details.append(
                    document.createTextNode(" – "),
                    lien
                );
            }

            const entete = document.createElement("div");
            entete.append(ligne, nom);

            element.append(entete, details);
            liste.appendChild(element);

        });

        tracesSite.appendChild(liste);
    }

    // Cadrage de la carte sur tous les éléments
    if (limites.length > 0) {

        carte.fitBounds(limites, {
            padding: [30, 30],
            maxZoom: 14
        });

    }

    if (resultatPoints.error || resultatTraces.error) {
        messageCarte.textContent = "Une partie des éléments n'a pas pu être chargée.";
    } else if (nombrePoints === 0 && nombreTraces === 0) {
        messageCarte.textContent = "Aucun point GPS ni tracé GPX enregistré pour ce site.";
    } else {
        messageCarte.textContent =
            `${nombrePoints} point(s) GPS et ${nombreTraces} trace(s) GPX affichés.`;
    }
}

// Identifiant du site dans l'adresse URL
const parametres = new URLSearchParams(window.location.search);
const siteId = parametres.get("id");

// Affichage des liens
function afficherLien(element, url, texte, nouvelOnglet = true) {
    element.replaceChildren();

    if (!url) {
        return;
    }

    const lien = document.createElement("a");
    lien.href = url;
    lien.textContent = texte;

    if (nouvelOnglet) {
        lien.target = "_blank";
        lien.rel = "noopener noreferrer";
    }

    element.appendChild(lien);
}



// Chargement de la fiche
async function chargerFicheSite() {

    if (!siteId) {
        nomSite.textContent = "Aucun site sélectionné";
        message.textContent = "Identifiant du site absent de l'adresse.";
        return;
    }

    const { data, error } = await supabase
        .from("sites")
        .select(`
            id,
			owner_id,
            nom,
            photo_principale,
			legende_photo,
            orientations,			
			types_vol,
            marche_acces,
            infos_decollage,
            infos_atterrissage,
infos_complementaires,
lien_visugpx,
            lien_web,
            lien_meteo,
            massifs (
                nom
            )
        `)
        .eq("id", siteId)
        .maybeSingle();

    if (error) {
        console.error("Erreur Supabase :", error);
        nomSite.textContent = "Erreur de chargement";
        message.textContent = "Impossible de charger les informations du site.";
        return;
    }

    if (!data) {
        nomSite.textContent = "Site introuvable";
        message.textContent = "Ce site n'existe pas ou n'est plus disponible.";
        return;
    }
// Vérification du propriétaire du site
const { data: { session } } = await supabase.auth.getSession();

if (session && session.user.id === data.owner_id) {
    actionsSite.hidden = false;

    // Ouverture du formulaire de modification
    boutonModifierSite.addEventListener("click", () => {
        window.location.href = `modifier-site.html?id=${encodeURIComponent(siteId)}`;
    });
}
// Suppression du site
boutonSupprimerSite.addEventListener("click", async () => {

    if (!confirm("Veux-tu vraiment supprimer ce site et toutes ses données ?")) {
        return;
    }

    boutonSupprimerSite.disabled = true;
    message.textContent = "Suppression du site…";
// Vérifier si des vols sont associés à ce site
const { count, error: erreurVols } = await supabase
    .from("vols")
    .select("id", { count: "exact", head: true })
    .eq("site_id", siteId);

if (erreurVols) {
    message.textContent = "Impossible de vérifier les vols associés.";
    boutonSupprimerSite.disabled = false;
    return;
}

if (count > 0) {
    message.textContent =
        `Impossible de supprimer ce site : ${count} vol(s) lui sont associés.`;
    boutonSupprimerSite.disabled = false;
    return;
}
    // Récupération des fichiers GPX
    const { data: traces, error: erreurTraces } = await supabase
        .from("sites_traces")
        .select("storage_path")
        .eq("site_id", siteId);

    if (erreurTraces) {
        message.textContent = "Impossible de récupérer les fichiers GPX.";
        boutonSupprimerSite.disabled = false;
        return;
    }

    // Suppression des fichiers GPX
    const cheminsGPX = traces
        .map(trace => trace.storage_path)
        .filter(Boolean);

    if (cheminsGPX.length > 0) {
        const { error } = await supabase.storage
            .from("sites-gpx")
            .remove(cheminsGPX);

        if (error) {
            message.textContent = "Impossible de supprimer les fichiers GPX.";
            boutonSupprimerSite.disabled = false;
            return;
        }
    }

        // Suppression de la photo

    if (data.photo_principale) {

        try {

            if (estPhotoR2(data.photo_principale)) {

                await supprimerPhotoR2(data.photo_principale);

            } else {

                const { error } = await supabase.storage
                    .from("sites-photos")
                    .remove([data.photo_principale]);

                if (error) throw error;
            }

        } catch (erreur) {

            console.error("Erreur de suppression de la photo :", erreur);
            message.textContent = "Impossible de supprimer la photo.";
            boutonSupprimerSite.disabled = false;
            return;
        }
    }
    // Suppression de la fiche (les points et traces associés sont supprimés en cascade)
    const { error } = await supabase
        .from("sites")
        .delete()
        .eq("id", siteId);

    if (error) {
        console.error("Erreur de suppression :", error);
        message.textContent = "Impossible de supprimer le site.";
        boutonSupprimerSite.disabled = false;
        return;
    }

    window.location.href = "sites-vol.html";
});
	// Carte et points GPS du site
	afficherCarte(siteId);
	

	
    // Nom
    nomSite.textContent = data.nom || "Site sans nom";
    document.title = data.nom || "Fiche site de vol";

    // Massif
    massifSite.textContent = data.massifs?.nom || "Non renseigné";

    // Orientations
    orientationsSite.textContent =
        data.orientations?.length
            ? data.orientations.join(", ")
            : "Non renseignées";

// Types de vol
typesVolSite.textContent =
    data.types_vol?.length
        ? data.types_vol.join(", ")
        : "Non renseignés";
		
    // Photo principale
    // Photo principale

    if (data.photo_principale) {

        let urlPhoto = data.photo_principale;

        if (estPhotoR2(urlPhoto)) {

            urlPhoto = obtenirUrlPhotoR2(urlPhoto);

        } else if (!urlPhoto.startsWith("http")) {

            const { data: photo } = supabase.storage
                .from("sites-photos")
                .getPublicUrl(urlPhoto);

            urlPhoto = photo.publicUrl;
        }

        photoSite.src = urlPhoto;
        photoSite.alt = data.nom || "Photo du site";
        photoSite.hidden = false;
    }
// Légende de la photo
legendePhotoSite.textContent = data.legende_photo || "";
legendePhotoSite.hidden = !data.legende_photo;
    // Informations pratiques
marcheAcces.textContent = data.marche_acces || "";
infosDecollage.textContent = data.infos_decollage || "";
infosAtterrissage.textContent = data.infos_atterrissage || "";
infosComplementaires.textContent = data.infos_complementaires || "";

document.getElementById("bloc-marche-acces").hidden = !data.marche_acces;
document.getElementById("bloc-infos-decollage").hidden = !data.infos_decollage;
document.getElementById("bloc-infos-atterrissage").hidden = !data.infos_atterrissage;
document.getElementById("bloc-infos-complementaires").hidden = !data.infos_complementaires;

    // Liens
        afficherLien(lienWeb, data.lien_web, "En savoir plus sur le web");
    afficherLien(lienMeteo, data.lien_meteo, "Prévisions météo", false);
// Message si aucune information pratique n'est disponible
const aucuneInfoPratique =
    !data.marche_acces &&
    !data.infos_decollage &&
    !data.infos_atterrissage &&
	!data.infos_complementaires &&
    !data.lien_web &&
    !data.lien_meteo;

document.getElementById("message-infos-pratiques").hidden = !aucuneInfoPratique;
    message.textContent = "";
}

chargerFicheSite();

