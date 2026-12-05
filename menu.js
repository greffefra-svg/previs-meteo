
const ADMIN_ID = "ecfd6fcd-85f3-4f58-913e-b891c8b14e77";

const menu = document.getElementById("menu-principal");

menu.innerHTML = `
    <nav>
        <a class="element-navigation" href="index.html">Accueil</a>

        <div class="menu-deroulant">
            <a class="element-navigation" href="#">Météo▾</a>
            <div class="sous-menu">
                <a href="situation-generale.html">Vision globale</a>
                <a href="vision-locale.html">Vision locale</a>
            </div>
        </div>

        <div class="menu-deroulant">
            <a class="element-navigation" href="#">En direct▾</a>
            <div class="sous-menu">
                <a href="balises.html">Carte des balises</a>
                <a href="spotair.html">Carte des webcams</a>
                <a href="radars.html">Radars de pluie</a>
            </div>
        </div>
    </nav>
`;

// =====================================
// AFFICHAGE DES RUBRIQUES PRIVÉES
// =====================================

function afficherRubriquesPrivees(estAdministrateur) {

    const navigation = menu.querySelector("nav");

    // Supprime les éventuels liens déjà présents
    navigation.querySelectorAll(".lien-prive").forEach(lien => {
        lien.remove();
    });

    if (!estAdministrateur) return;

    navigation.insertAdjacentHTML("beforeend", `
        <a class="element-navigation lien-prive" href="sites-vol.html">
            Sites de vol
        </a>

        <a class="element-navigation lien-prive" href="carnet-vol.html">
            Carnet de vol
        </a>
    `);
}

// =====================================
// VÉRIFICATION DE LA SESSION
// =====================================

async function initialiserMenuPrive() {

    const { supabase } = await import("./supabase-client.js");

    const { data: { session }, error } =
        await supabase.auth.getSession();

    if (error) {
        console.error("Erreur de vérification du menu :", error);
        return;
    }

    afficherRubriquesPrivees(
        session?.user?.id === ADMIN_ID
    );

    // Actualise le menu en cas de connexion ou déconnexion
    supabase.auth.onAuthStateChange((event, session) => {

        afficherRubriquesPrivees(
            session?.user?.id === ADMIN_ID
        );

    });
}

initialiserMenuPrive();
