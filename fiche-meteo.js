
import { supabase } from "./supabase-client.js";
import { ouvrirFormulaireSiteMeteo } from "./formulaire-site-meteo.js";

const ADMIN_ID = "ecfd6fcd-85f3-4f58-913e-b891c8b14e77";

const parametres = new URLSearchParams(window.location.search);
const siteId = parametres.get("id");

const titre = document.getElementById("titre-site-meteo");
const message = document.getElementById("message-meteo");
const contenu = document.getElementById("contenu-meteo");
const boutonModifier = document.getElementById("bouton-modifier-site-meteo");

let siteActuel = null;

// =====================================
// CHARGEMENT DE LA FICHE
// =====================================

async function chargerFicheMeteo() {

    if (!siteId) {
        titre.textContent = "Aucun site sélectionné";
        message.textContent = "L'identifiant du site est absent de l'adresse.";
        return;
    }

    const { data: site, error } = await supabase
        .from("sites_meteo")
        .select("*")
        .eq("id", siteId)
        .single();

    if (error || !site) {
        titre.textContent = "Site introuvable";
        message.textContent = "Impossible de charger les informations météo de ce site.";
        console.error("Erreur chargement fiche météo :", error);
        return;
    }

    siteActuel = site;

    afficherSite(site);

    // Vérification administrateur
    const { data: { session }, error: erreurSession } =
        await supabase.auth.getSession();

    if (
        !erreurSession &&
        session &&
        session.user.id === ADMIN_ID
    ) {
        boutonModifier.hidden = false;
    }
}

// =====================================
// AFFICHAGE DES DONNÉES
// =====================================

function afficherSite(site) {

    titre.textContent = site.nom;
    document.title = site.nom;

    document.getElementById("meteoblue-widget").src =
        site.meteoblue_widget_url || "";

    document.getElementById("meteociel-widget").src =
        site.meteociel_url || "";

    document.getElementById("balisewatch-widget").src =
        site.balisewatch_url || "";

    document.getElementById("meteoparapente-widget").src =
        site.meteoparapente_url || "";
	
	     // Liens vers les sites complets
    const liens = [
        ["lien-meteoblue", site.meteoblue_widget_url],
        ["lien-meteociel", site.meteociel_url],
        ["lien-balisewatch", site.balisewatch_url],
        ["lien-meteoparapente", site.meteoparapente_url]
    ];

    liens.forEach(([id, url]) => {
        const lien = document.getElementById(id);

        if (!lien) return;

        if (url) {
            lien.href = url;
            lien.hidden = false;
        } else {
            lien.removeAttribute("href");
            lien.hidden = true;
        }
    });
    // Bouton Météoblue AIR
    const boutonAir = document.getElementById("bouton-meteoblue-air");

    boutonAir.onclick = () => {

        if (!site.meteoblue_air_url) {
            message.textContent = "Aucun lien Météoblue AIR enregistré pour ce site.";
            return;
        }

        window.open(
            site.meteoblue_air_url,
            "meteoblue_air",
            "width=1200,height=900,resizable=yes,scrollbars=yes"
        );
    };

    contenu.hidden = false;
}

// =====================================
// MODIFICATION DU SITE
// =====================================

boutonModifier.addEventListener("click", () => {

    if (!siteActuel) return;

    ouvrirFormulaireSiteMeteo({
        site: siteActuel,

        onSuccess: (siteModifie) => {

            siteActuel = siteModifie;

            afficherSite(siteModifie);

            message.textContent =
                "Les modifications de " + siteModifie.nom + " ont été enregistrées.";
        }
    });
});

// =====================================
// DÉMARRAGE
// =====================================

chargerFicheMeteo();
