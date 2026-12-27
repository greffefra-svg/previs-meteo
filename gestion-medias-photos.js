
import { supabase } from "./supabase-client.js";

// =====================================
// CONFIGURATION CLOUDFLARE R2
// =====================================

const URL_WORKER =
    "https://carnet-vol-medias.greffe-fra.workers.dev";

const PREFIXE_R2 = "r2:";

const QUALITE_WEBP = 0.88;
const DIMENSION_MAX = 2400;


// =====================================
// RECONNAÎTRE UNE PHOTO R2
// =====================================

export function estPhotoR2(chemin) {
    return typeof chemin === "string" &&
        chemin.startsWith(PREFIXE_R2);
}


// =====================================
// RÉCUPÉRER LE CHEMIN R2
// =====================================

function obtenirCheminR2(chemin) {
    if (!estPhotoR2(chemin)) return null;

    return chemin.slice(PREFIXE_R2.length);
}


// =====================================
// CONSTRUIRE L'URL PUBLIQUE
// =====================================

export function obtenirUrlPhotoR2(chemin) {
    const cheminR2 = obtenirCheminR2(chemin);

    if (!cheminR2) return null;

    const cheminEncode = cheminR2
        .split("/")
        .map(partie => encodeURIComponent(partie))
        .join("/");

    return `${URL_WORKER}/photo/${cheminEncode}`;
}


// =====================================
// COMPRESSER UNE PHOTO EN WEBP
// =====================================

async function compresserPhoto(fichier) {

    if (!fichier || !fichier.type.startsWith("image/")) {
        throw new Error("Le fichier sélectionné n'est pas une image.");
    }

    const image = await createImageBitmap(fichier);

    try {
        let largeur = image.width;
        let hauteur = image.height;

        const facteur = Math.min(
            1,
            DIMENSION_MAX / Math.max(largeur, hauteur)
        );

        largeur = Math.round(largeur * facteur);
        hauteur = Math.round(hauteur * facteur);

        const canvas = document.createElement("canvas");

        canvas.width = largeur;
        canvas.height = hauteur;

        const contexte = canvas.getContext("2d");

        if (!contexte) {
            throw new Error("Impossible de préparer la compression.");
        }

        contexte.drawImage(image, 0, 0, largeur, hauteur);

        const blob = await new Promise((resolve, reject) => {
            canvas.toBlob(
                resultat => {
                    if (resultat) {
                        resolve(resultat);
                    } else {
                        reject(
                            new Error("La conversion WebP a échoué.")
                        );
                    }
                },
                "image/webp",
                QUALITE_WEBP
            );
        });

        if (blob.size === 0) {
            throw new Error("La photo compressée est vide.");
        }

        return blob;

    } finally {
        image.close();
    }
}


// =====================================
// RÉCUPÉRER LA SESSION SUPABASE
// =====================================

async function recupererSession() {

    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    if (!data.session) {
        throw new Error(
            "Tu dois être connecté pour gérer les photos."
        );
    }

    return data.session;
}


// =====================================
// ENVOYER UNE PHOTO VERS R2
// =====================================

export async function envoyerPhotoR2(fichier, dossier) {

    const session = await recupererSession();

    if (!dossier || dossier.includes("/") || dossier.includes("\\")) {
        throw new Error("Dossier de destination invalide.");
    }

    const photoWebP = await compresserPhoto(fichier);

    const chemin =
        `${session.user.id}/${dossier}/${crypto.randomUUID()}.webp`;

    const url = obtenirUrlPhotoR2(PREFIXE_R2 + chemin);

    const reponse = await fetch(url, {
        method: "PUT",
        headers: {
            "Authorization": `Bearer ${session.access_token}`,
            "Content-Type": "image/webp"
        },
        body: photoWebP
    });

    const texte = await reponse.text();

    if (!reponse.ok) {
        throw new Error(
            `Erreur d'envoi R2 (${reponse.status}) : ${texte}`
        );
    }

    // Le préfixe permet de distinguer R2 de Supabase.
    return PREFIXE_R2 + chemin;
}


// =====================================
// SUPPRIMER UNE PHOTO R2
// =====================================

export async function supprimerPhotoR2(chemin) {

    const cheminR2 = obtenirCheminR2(chemin);

    if (!cheminR2) return;

    const session = await recupererSession();

    const reponse = await fetch(
        obtenirUrlPhotoR2(chemin),
        {
            method: "DELETE",
            headers: {
                "Authorization": `Bearer ${session.access_token}`
            }
        }
    );

    const texte = await reponse.text();

    if (!reponse.ok) {
        throw new Error(
            `Erreur de suppression R2 (${reponse.status}) : ${texte}`
        );
    }
}
