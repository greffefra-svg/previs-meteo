
import { supabase } from "./supabase-client.js";

const zone = document.createElement("div");
zone.id = "auth-site";

zone.innerHTML = `
    <button id="auth-bouton" type="button">Connexion</button>

    <div id="auth-fenetre" hidden>
        <h3>Connexion</h3>

        <form id="auth-formulaire">
            <input
                id="auth-email"
                type="email"
                placeholder="Adresse e-mail"
                required
            >

            <input
                id="auth-mot-de-passe"
                type="password"
                placeholder="Mot de passe"
                required
            >

            <p id="auth-message"></p>

            <button type="submit">Se connecter</button>
        </form>
    </div>
`;

document.body.appendChild(zone);

const bouton = document.getElementById("auth-bouton");
const fenetre = document.getElementById("auth-fenetre");
const formulaire = document.getElementById("auth-formulaire");
const message = document.getElementById("auth-message");

// Bouton d'ajout du carnet de vol
const boutonAjouterVol = document.getElementById("ajouter-vol");

function afficherEtat(session) {
    if (session) {
        bouton.textContent = "Déconnexion";
        fenetre.hidden = true;
    } else {
        bouton.textContent = "Connexion";
    }

    // Le bouton d'ajout est visible uniquement si connecté
    if (boutonAjouterVol) {
        boutonAjouterVol.hidden = !session;
    }
}

// Accès à la page d'ajout d'un vol
if (boutonAjouterVol) {
    boutonAjouterVol.addEventListener("click", () => {
        window.location.href = "ajout-vol.html";
    });
}

bouton.addEventListener("click", async () => {
    const { data: { session } } = await supabase.auth.getSession();

    if (session) {
        const { error } = await supabase.auth.signOut();

        if (error) {
            message.textContent = error.message;
            fenetre.hidden = false;
        }
    } else {
        fenetre.hidden = !fenetre.hidden;
        message.textContent = "";
    }
});

formulaire.addEventListener("submit", async (event) => {
    event.preventDefault();

    message.textContent = "Connexion en cours...";

    const email = document.getElementById("auth-email").value;
    const password = document.getElementById("auth-mot-de-passe").value;

    const { error } = await supabase.auth.signInWithPassword({
        email,
        password
    });

    if (error) {
        message.textContent = "Erreur : " + error.message;
    } else {
        formulaire.reset();
        fenetre.hidden = true;
    }
});

supabase.auth.onAuthStateChange((_event, session) => {
    afficherEtat(session);
});

const { data: { session } } = await supabase.auth.getSession();
afficherEtat(session);
