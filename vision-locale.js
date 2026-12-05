
import { supabase } from "./supabase-client.js";
import { ouvrirFormulaireSiteMeteo } from "./formulaire-site-meteo.js";

// =====================================
// CONFIGURATION
// =====================================

const ADMIN_ID = "ecfd6fcd-85f3-4f58-913e-b891c8b14e77";

const message = document.getElementById("message-carte-meteo");
const boutonAjouter = document.getElementById("bouton-ajouter-site-meteo");

let modeAjout = false;

// =====================================
// INITIALISATION DE LA CARTE
// =====================================

const carte = L.map("carte-vision-locale");

// Fonds cartographiques

const osm = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        attribution: '&copy; OpenStreetMap'
    }
);

const topo = L.tileLayer(
    "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    {
        maxZoom: 17,
        attribution: '&copy; OpenStreetMap contributors, SRTM | OpenTopoMap'
    }
);

const satellite = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
        attribution: 'Sources: Esri, Maxar, Earthstar Geographics, and the GIS User Community'
    }
);

// Fond affiché par défaut
topo.addTo(carte);

// Sélecteur de fonds
L.control.layers({
    "OpenTopoMap (relief)": topo,
    "OpenStreetMap": osm,
    "Satellite": satellite
}).addTo(carte);

const iconeSite = L.divIcon({
    className: "marqueur-meteo-conteneur",
    html: '<div class="marqueur-meteo"><span></span></div>',
    iconSize: [24, 24],
    iconAnchor: [12, 22]
});

// =====================================
// GESTION DES MARQUEURS
// =====================================

function ajouterMarqueur(site) {

    const latitude = Number(site.latitude);
    const longitude = Number(site.longitude);

    const marqueur = L.marker(
        [latitude, longitude],
        { icon: iconeSite }
    ).addTo(carte);

    marqueur.bindTooltip(site.nom);

    marqueur.on("click", () => {

        if (modeAjout) return;

        window.location.href =
            "fiche-meteo.html?id=" + encodeURIComponent(site.id);
    });

    return marqueur;
}

// =====================================
// VÉRIFICATION ADMINISTRATEUR
// =====================================

async function verifierAdministrateur() {

    const { data: { session }, error } =
        await supabase.auth.getSession();

    if (error) {
        console.error("Erreur de vérification :", error);
        return;
    }

    if (session && session.user.id === ADMIN_ID) {
        boutonAjouter.hidden = false;
    }
}

// =====================================
// MODE AJOUT
// =====================================

function activerModeAjout() {

    modeAjout = true;

    boutonAjouter.textContent = "Annuler l'ajout";

    message.textContent =
        "Clique sur la carte à l'emplacement du nouveau site.";

    carte.getContainer().style.cursor = "crosshair";
}

function desactiverModeAjout() {

    modeAjout = false;

    boutonAjouter.textContent = "+ Ajouter un site";

    message.textContent = "";

    carte.getContainer().style.cursor = "";
}

boutonAjouter.addEventListener("click", () => {

    if (modeAjout) {
        desactiverModeAjout();
    } else {
        activerModeAjout();
    }

});

// =====================================
// CLIC SUR LA CARTE
// =====================================

carte.on("click", (event) => {

    if (!modeAjout) return;

    ouvrirFormulaireSiteMeteo({
        latlng: event.latlng,
        carte: carte,

        onClose: () => {
            desactiverModeAjout();
        },

        onSuccess: (site) => {

            ajouterMarqueur(site);

            carte.setView(
                [site.latitude, site.longitude],
                Math.max(carte.getZoom(), 11)
            );

            message.textContent =
                site.nom + " a été ajouté avec succès.";
        }
    });
});

// =====================================
// CHARGEMENT DES SITES MÉTÉO
// =====================================

async function chargerSitesMeteo() {

    const { data: sites, error } = await supabase
        .from("sites_meteo")
        .select("id, nom, latitude, longitude");

    if (error) {
        console.error("Erreur chargement des sites météo :", error);
        message.textContent = "Impossible de charger les sites météo.";
        return;
    }

    if (!sites || sites.length === 0) {
        message.textContent = "Aucun site météo enregistré.";
        carte.setView([44.8, 5.08], 9);
        return;
    }

    const coordonnees = [];

    sites.forEach(site => {

        const latitude = Number(site.latitude);
        const longitude = Number(site.longitude);

        if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude)
        ) {
            console.warn("Coordonnées invalides pour :", site.nom);
            return;
        }

        ajouterMarqueur(site);
        coordonnees.push([latitude, longitude]);
    });

    if (coordonnees.length > 0) {
        carte.fitBounds(coordonnees, {
            padding: [40, 40],
            maxZoom: 11
        });
    }
}

// =====================================
// DÉMARRAGE
// =====================================

verifierAdministrateur();
chargerSitesMeteo();
