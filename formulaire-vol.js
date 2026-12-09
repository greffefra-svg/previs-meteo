export const optionsMontee = [
    "Motorisée",
    "Rando",
    "Mixte motorisée/rando",
    "Petite marche d'approche",
    "Alpi"
];

export const optionsParticularites = [
    "Bivouac",
    "Combo",
    "Essai matos",
    "Fête de club",
    "Flying Light",
    "Monosurface",
    "Nuit en refuge",
    "Paralpinisme",
    "Retour en stop",
    "Transport en commun",
    "Vol en école",
    "Vol encadré"
];
export function genererFormulaireVol(voiles = [], sites = []) {
    return `
        <form id="formulaire-ajout-vol">

            <label for="date-vol">Date</label>
            <input type="date" id="date-vol" required>

            <label for="titre-vol-formulaire">Titre du vol</label>
            <input type="text" id="titre-vol-formulaire" required>
<label for="voile-vol">Voile</label>
<select id="voile-vol" required>
    <option value="">Choisir une voile...</option>
    ${voiles.map(voile => `
        <option value="${voile.id}">${voile.nom}</option>
    `).join("")}
</select>

<div id="ajout-nouvelle-voile">
    <input
        type="text"
        id="nouvelle-voile"
        placeholder="Nom d'une nouvelle voile"
    >
    <button type="button" id="ajouter-voile">
        Ajouter cette voile
    </button>
</div>
<label for="site-vol">Site de vol</label>
<select id="site-vol">
    <option value="">Choisir un site...</option>
    ${[...sites]
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
    .map(site => `
        <option value="${site.id}">${site.nom}</option>
    `).join("")}
</select>
<label for="trace-site-vol">Trace utilisée (facultatif)</label>
<select id="trace-site-vol" disabled>
    <option value="">Aucune trace sélectionnée</option>
</select>
            <fieldset>
                <legend>Type de montée</legend>

                ${optionsMontee.map(option => `
                    <label class="choix-formulaire">
                        <input type="checkbox" name="type-montee" value="${option}">
                        ${option}
                    </label>
                `).join("")}
            </fieldset>

            <div id="champs-randonnee" hidden>
                <h3>Informations de randonnée</h3>

                <label for="d-plus">D+ (m)</label>
                <input type="number" id="d-plus" min="0">

                <label for="distance-marche">Distance de marche (km)</label>
                <input type="number" id="distance-marche" min="0" step="0.1">

                <label for="temps-marche">Temps de marche</label>
                <input type="text" id="temps-marche" placeholder="Ex. 2h30">
            </div>

            <label for="type-vol">Type de vol</label>
            <select id="type-vol" required>
                <option value="">Choisir...</option>
                <option value="Plouf">Plouf</option>
                <option value="Grand plouf">Grand plouf</option>
                <option value="Vol en local">Vol en local</option>
                <option value="Cross">Cross</option>
            </select>

            <label for="type-atterrissage">Type d'atterrissage</label>
            <select id="type-atterrissage" required>
                <option value="">Choisir...</option>
                <option value="Atterrissage officiel">Atterrissage officiel</option>
                <option value="Atterrissage alternatif">Atterrissage alternatif</option>
                <option value="Vache">Vache</option>
                <option value="Repose au déco">Repose au déco</option>
            </select>

            <fieldset>
                <legend>Particularités</legend>

                ${optionsParticularites.map(option => `
                    <label class="choix-formulaire">
                        <input type="checkbox" name="particularites" value="${option}">
                        ${option}
                    </label>
                `).join("")}
            </fieldset>

            <label for="compagnons">Compagnons</label>
            <input type="text" id="compagnons" placeholder="Noms des compagnons">
<label for="recit-vol">Récit</label>
<textarea id="recit-vol" rows="5"></textarea>

<label for="lien-visugpx">Lien GPX / VisuGPX</label>
<input type="url" id="lien-visugpx" placeholder="https://">

<label for="lien-xcontest">Lien XContest</label>
<input type="url" id="lien-xcontest" placeholder="https://">

<label for="lien-sporttrackslive">Lien SportTrackLive</label>
<input type="url" id="lien-sporttrackslive" placeholder="https://">
<label for="fichiers-igc">Importer une ou plusieurs traces IGC</label>
<input type="file" id="fichiers-igc" class="champ-fichier-photos" accept=".igc" multiple>
<label for="fichiers-gpx">Importer une ou plusieurs traces GPX</label>
<input type="file" id="fichiers-gpx" class="champ-fichier-photos" accept=".gpx" multiple>
<label for="fichiers-photos">Importer des photos depuis l'ordinateur</label>
<input
    type="file"
    id="fichiers-photos"
    class="champ-fichier-photos"
    accept="image/*"
    multiple
>

<button
    type="button"
    id="importer-google-photos"
    class="bouton-import-photos">
    Importer depuis Google Photos
</button>
<div id="zone-google-photos"></div>
<p id="message-photos"></p>
            <button type="submit" id="enregistrer-vol">
                Enregistrer le vol
            </button>
        </form>
    `;
}
export function remplirFormulaireVol(vol) {
    document.getElementById("site-vol").value = vol.site_id || "";
	document.getElementById("date-vol").value = vol.date;
    document.getElementById("titre-vol-formulaire").value = vol.titre;
	document.getElementById("voile-vol").value = vol.voile_id || "";
    document.getElementById("type-vol").value = vol.type_vol;
    document.getElementById("type-atterrissage").value =
        vol.type_atterrissage;

    document.getElementById("compagnons").value =
        vol.compagnons || "";

    document.getElementById("d-plus").value =
        vol.d_plus ?? "";

    document.getElementById("distance-marche").value =
        vol.distance_marche || "";

    document.getElementById("temps-marche").value =
        vol.temps_marche || "";

    const typesMontee = (vol.type_montee || "").split(", ");

    document.querySelectorAll('input[name="type-montee"]').forEach(caseMontee => {
        caseMontee.checked = typesMontee.includes(caseMontee.value);
    });

    const particularites = (vol.particularites || "").split(", ");

    document.querySelectorAll('input[name="particularites"]').forEach(caseParticularite => {
        caseParticularite.checked =
            particularites.includes(caseParticularite.value);
    });

    const avecRandonnee = typesMontee.some(type =>
        type === "Rando" ||
        type === "Mixte motorisée/rando"
    );

    document.getElementById("champs-randonnee").hidden = !avecRandonnee;
}