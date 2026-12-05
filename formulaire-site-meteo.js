
import { supabase } from "./supabase-client.js";

// =====================================
// FORMULAIRE COMMUN AJOUT / MODIFICATION
// =====================================

const ADMIN_ID = "ecfd6fcd-85f3-4f58-913e-b891c8b14e77";

export function ouvrirFormulaireSiteMeteo({
    site = null,
    latlng = null,
    carte = null,
    onSuccess = null,
    onClose = null
}) {

    const modification = Boolean(site);

    const conteneur = document.createElement("div");
    conteneur.className = "formulaire-popup-meteo";

    conteneur.innerHTML = `
        <h3>${modification ? "Modifier le site météo" : "Ajouter un site météo"}</h3>

        <form id="form-popup-site-meteo">

            <label for="popup-nom">Nom du site</label>
            <input type="text" id="popup-nom" required>

            <div class="coordonnees-popup">
                <div>
                    <label for="popup-latitude">Latitude</label>
                    <input type="number" id="popup-latitude" step="any" required>
                </div>

                <div>
                    <label for="popup-longitude">Longitude</label>
                    <input type="number" id="popup-longitude" step="any" required>
                </div>
            </div>

            <label for="popup-meteoblue-widget">
                Météoblue – Météogramme (coller le code complet)
            </label>
            <textarea
                id="popup-meteoblue-widget"
                rows="5"
                placeholder="Colle ici le code iframe fourni par Météoblue..."
            ></textarea>

            <label for="popup-meteoblue-air">Météoblue – AIR</label>
            <input type="url" id="popup-meteoblue-air">

            <label for="popup-meteociel">Météociel – AROME</label>
            <input type="url" id="popup-meteociel">

            <label for="popup-balisewatch">BaliseWatch</label>
            <input type="url" id="popup-balisewatch">

            <label for="popup-meteoparapente">Météo-Parapente</label>
            <input type="url" id="popup-meteoparapente">

            <p class="message-popup-meteo"></p>

            <div class="actions-popup-meteo">
                <button type="submit" class="element-navigation">
                    ${modification ? "Enregistrer les modifications" : "Enregistrer"}
                </button>

                <button type="button" id="annuler-popup-meteo"
                    class="element-navigation">
                    Annuler
                </button>
            </div>

        </form>
    `;

    // =====================================
    // PRÉREMPLISSAGE
    // =====================================

    const valeur = (champ) => site ? (site[champ] ?? "") : "";

    conteneur.querySelector("#popup-nom").value =
        valeur("nom");

    conteneur.querySelector("#popup-latitude").value =
        site ? site.latitude : latlng.lat.toFixed(6);

    conteneur.querySelector("#popup-longitude").value =
        site ? site.longitude : latlng.lng.toFixed(6);

    conteneur.querySelector("#popup-meteoblue-widget").value =
        valeur("meteoblue_widget_url");

    conteneur.querySelector("#popup-meteoblue-air").value =
        valeur("meteoblue_air_url");

    conteneur.querySelector("#popup-meteociel").value =
        valeur("meteociel_url");

    conteneur.querySelector("#popup-balisewatch").value =
        valeur("balisewatch_url");

    conteneur.querySelector("#popup-meteoparapente").value =
        valeur("meteoparapente_url");

    // =====================================
    // AFFICHAGE DE LA POPUP
    // =====================================

    let popup = null;
    let overlay = null;

    if (carte) {

        popup = L.popup({
            maxWidth: 420,
            minWidth: 320,
            maxHeight: 520,
            autoPan: true
        })
            .setLatLng(latlng)
            .setContent(conteneur)
            .openOn(carte);

    } else {

        overlay = document.createElement("div");
        overlay.className = "popup-site-meteo-overlay";
        overlay.appendChild(conteneur);
        document.body.appendChild(overlay);

    }

    function fermerPopup() {

        if (carte && popup) {
            carte.closePopup(popup);
        }

        if (overlay) {
            overlay.remove();
        }

        if (onClose) onClose();
    }

    conteneur.querySelector("#annuler-popup-meteo")
        .addEventListener("click", fermerPopup);

    // =====================================
    // EXTRACTION DE L'URL METEOBLUE
    // =====================================

    function extraireUrlMeteoblue(contenu) {

        const texte = contenu.trim();

        if (!texte) return "";

        // Recherche de l'attribut src dans le code iframe
        const correspondance = texte.match(
            /\bsrc\s*=\s*["']([^"']+)["']/i
        );

        const url = correspondance
            ? correspondance[1].trim()
            : texte;

        // Vérification de l'adresse
        try {
            const adresse = new URL(url);

            if (
                adresse.protocol !== "https:" &&
                adresse.protocol !== "http:"
            ) {
                return null;
            }

            return adresse.href;

        } catch {
            return null;
        }
    }

    // =====================================
    // ENREGISTREMENT
    // =====================================

    const formulaire = conteneur.querySelector(
        "#form-popup-site-meteo"
    );

    const messagePopup = conteneur.querySelector(
        ".message-popup-meteo"
    );

    formulaire.addEventListener("submit", async (event) => {

        event.preventDefault();

        const boutonValidation = formulaire.querySelector(
            'button[type="submit"]'
        );

        boutonValidation.disabled = true;
        messagePopup.textContent = "Enregistrement en cours...";

        const { data: { session }, error: erreurSession } =
            await supabase.auth.getSession();

        if (
            erreurSession ||
            !session ||
            session.user.id !== ADMIN_ID
        ) {
            messagePopup.textContent =
                "Accès refusé : connexion administrateur nécessaire.";

            boutonValidation.disabled = false;
            return;
        }

        const latitude = Number(
            conteneur.querySelector("#popup-latitude").value
        );

        const longitude = Number(
            conteneur.querySelector("#popup-longitude").value
        );

        if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            latitude < -90 || latitude > 90 ||
            longitude < -180 || longitude > 180
        ) {
            messagePopup.textContent =
                "Les coordonnées sont invalides.";

            boutonValidation.disabled = false;
            return;
        }

        const contenuMeteoblue = conteneur.querySelector(
            "#popup-meteoblue-widget"
        ).value;

        const urlMeteoblue = extraireUrlMeteoblue(
            contenuMeteoblue
        );

        if (urlMeteoblue === null) {
            messagePopup.textContent =
                "Le code Météoblue est invalide. Vérifie le code iframe ou l'adresse collée.";

            boutonValidation.disabled = false;
            return;
        }

        const donneesSite = {
            nom: conteneur.querySelector("#popup-nom").value.trim(),
            latitude,
            longitude,

            meteoblue_widget_url: urlMeteoblue,

            meteoblue_air_url:
                conteneur.querySelector("#popup-meteoblue-air").value.trim(),

            meteociel_url:
                conteneur.querySelector("#popup-meteociel").value.trim(),

            balisewatch_url:
                conteneur.querySelector("#popup-balisewatch").value.trim(),

            meteoparapente_url:
                conteneur.querySelector("#popup-meteoparapente").value.trim()
        };

        if (!donneesSite.nom) {
            messagePopup.textContent = "Le nom du site est obligatoire.";
            boutonValidation.disabled = false;
            return;
        }

        let resultat;

        if (modification) {

            resultat = await supabase
                .from("sites_meteo")
                .update(donneesSite)
                .eq("id", site.id)
                .select("*")
                .single();

        } else {

            resultat = await supabase
                .from("sites_meteo")
                .insert({
                    ...donneesSite,
                    owner_id: session.user.id
                })
                .select("*")
                .single();

        }

        if (resultat.error) {

            console.error("Erreur enregistrement site météo :", resultat.error);

            messagePopup.textContent =
                "Erreur lors de l'enregistrement : " + resultat.error.message;

            boutonValidation.disabled = false;
            return;
        }

        fermerPopup();

        if (onSuccess) {
            onSuccess(resultat.data);
        }
    });
}
