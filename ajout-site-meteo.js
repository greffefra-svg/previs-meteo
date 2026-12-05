
import { supabase } from "./supabase-client.js";

const ADMIN_ID = "ecfd6fcd-85f3-4f58-913e-b891c8b14e77";

const formulaire = document.getElementById("formulaire-site-meteo");
const message = document.getElementById("message-formulaire-meteo");

async function verifierAcces() {

    const { data: { session }, error } = await supabase.auth.getSession();

    if (error || !session || session.user.id !== ADMIN_ID) {
        message.textContent = "Accès réservé à l'administrateur.";
        formulaire.hidden = true;
        return false;
    }

    return true;
}

formulaire.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (!await verifierAcces()) {
        return;
    }

    message.textContent = "Enregistrement en cours...";

    const { data: { session } } = await supabase.auth.getSession();

    const nouveauSite = {
        nom: document.getElementById("nom").value.trim(),
        latitude: Number(document.getElementById("latitude").value),
        longitude: Number(document.getElementById("longitude").value),

        meteoblue_widget_url: document.getElementById("meteoblue_widget_url").value.trim(),
        meteoblue_air_url: document.getElementById("meteoblue_air_url").value.trim(),
        meteociel_url: document.getElementById("meteociel_url").value.trim(),
        balisewatch_url: document.getElementById("balisewatch_url").value.trim(),
        meteoparapente_url: document.getElementById("meteoparapente_url").value.trim(),

        owner_id: session.user.id
    };

    const { error } = await supabase
        .from("sites_meteo")
        .insert(nouveauSite);

    if (error) {
        console.error("Erreur ajout site météo :", error);
        message.textContent = "Erreur lors de l'enregistrement : " + error.message;
        return;
    }

    message.textContent = "Site météo ajouté avec succès.";

    formulaire.reset();

    setTimeout(() => {
        window.location.href = "vision-locale.html";
    }, 1200);

});

verifierAcces();
