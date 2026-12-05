
import { supabase } from "./supabase-client.js";

import { solver, scoringRules } from
    "https://esm.sh/igc-xc-score@1.8.0?bundle";

import IGCParser from
    "https://esm.sh/igc-parser@2.0.0?bundle";


// =====================================
// ANALYSE DU FICHIER IGC - MÉTHODE FFVL
// =====================================

export async function analyserIGC(contenu) {

    // Lecture du fichier IGC

    const vol = IGCParser.parse(contenu, {
        lenient: true
    });

    if (!vol.fixes || vol.fixes.length < 5) {
        throw new Error(
            "Le fichier ne contient pas suffisamment de points GPS."
        );
    }

    // Utilisation exclusive de l'altitude GPS.
    // L'altitude barométrique est volontairement ignorée.

    for (const point of vol.fixes) {
        point.pressureAltitude = point.gpsAltitude;
    }

    // Lancement du calcul selon les règles FFVL.

    const calcul = solver(
        vol,
        scoringRules.FFVL,
        {
            trim: true,
            maxcycle: 100
        }
    );

    let resultat;

    while (true) {

        const etape = calcul.next();

        resultat = etape.value;

        if (etape.done) {
            break;
        }

        await new Promise(resolve => setTimeout(resolve, 0));
    }

    if (
        !resultat ||
        !resultat.scoreInfo ||
        !resultat.opt
    ) {
        throw new Error(
            "Impossible de calculer une distance FFVL pour ce vol."
        );
    }

    // Récupération des indices de décollage et d'atterrissage.

    const points = resultat.opt.flight.filtered;

    const debutVol = resultat.opt.launch;
    const finVol = resultat.opt.landing;

    const pointsVol = points.slice(
        debutVol,
        finVol + 1
    );

    if (pointsVol.length < 2) {
        throw new Error(
            "La trace de vol détectée est trop courte."
        );
    }

    // Temps de vol calculé à partir des horodatages IGC.

    const tempsVolSecondes = Math.round(
        (
            pointsVol[pointsVol.length - 1].timestamp -
            pointsVol[0].timestamp
        ) / 1000
    );

    // Altitude maximale GPS uniquement.

    const altitudesGPS = pointsVol
        .map(point => Number(point.gpsAltitude))
        .filter(Number.isFinite);

    if (!altitudesGPS.length) {
        throw new Error(
            "Aucune altitude GPS exploitable dans la trace."
        );
    }

    const altitudeMaxGPS = Math.max(...altitudesGPS);

    // Distance calculée selon les règles FFVL.

    const distanceFFVL = Number(
        resultat.scoreInfo.distance.toFixed(2)
    );

    if (!Number.isFinite(distanceFFVL) || distanceFFVL <= 0) {
        throw new Error(
            "La bibliothèque FFVL n'a pas fourni de distance exploitable."
        );
    }

    // Construction de la trace GPS GeoJSON.

    const traceGeoJSON = {
        type: "Feature",
        properties: {},
        geometry: {
            type: "LineString",
            coordinates: pointsVol.map(point => [
                point.longitude,
                point.latitude,
                point.gpsAltitude
            ])
        }
    };

    return {
        trace_geojson: traceGeoJSON,
        temps_vol_secondes: tempsVolSecondes,
        altitude_max_gps_m: altitudeMaxGPS,
        distance_vol_km: distanceFFVL
    };
}


// =====================================
// IMPORTATION ET ANALYSE DU FICHIER IGC
// =====================================

export async function importerIGC(volId, fichiers, bouton, apresImportation) {

    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
        alert("Tu dois être connecté pour importer un fichier IGC.");
        return;
    }

    if (!bouton) return;

    bouton.disabled = true;

    let nombreImporte = 0;
    const erreurs = [];

    try {

        // Récupération de l'ordre des traces déjà enregistrées

        const { data: tracesExistantes, error: erreurTraces } = await supabase
            .from("vol_igc_traces")
            .select("ordre")
            .eq("vol_id", volId);

        if (erreurTraces) {
            throw erreurTraces;
        }

        let prochainOrdre = Math.max(
            0,
            ...(tracesExistantes || []).map(trace => trace.ordre ?? 0)
        ) + 1;

        // Traitement successif de chaque fichier

        for (let i = 0; i < fichiers.length; i++) {

            const fichier = fichiers[i];

            bouton.textContent =
                `Analyse du fichier ${i + 1}/${fichiers.length}...`;

            if (!fichier.name.toLowerCase().endsWith(".igc")) {
                erreurs.push(`${fichier.name} : format incorrect`);
                continue;
            }

            let analyse;

            try {

                const contenu = await fichier.text();

                analyse = await analyserIGC(contenu);

            } catch (error) {

                console.error("Erreur analyse IGC :", error);
                erreurs.push(`${fichier.name} : ${error.message}`);
                continue;
            }

            bouton.textContent =
                `Enregistrement du fichier ${i + 1}/${fichiers.length}...`;

            const nom = fichier.name
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/[^a-zA-Z0-9._-]/g, "-");

            const chemin =
                `${session.user.id}/${volId}/${Date.now()}-${i}-${nom}`;

            // Envoi du fichier original dans le bucket privé

            const { error: erreurUpload } = await supabase.storage
                .from("vol-igc")
                .upload(chemin, fichier, {
                    cacheControl: "3600",
                    upsert: false,
                    contentType: "text/plain"
                });

            if (erreurUpload) {

                console.error("Erreur import IGC :", erreurUpload);
                erreurs.push(`${fichier.name} : ${erreurUpload.message}`);
                continue;
            }

            // Enregistrement de la trace et de son analyse

            const { error: erreurInsertion } = await supabase
                .from("vol_igc_traces")
                .insert({
                    vol_id: volId,
                    storage_path: chemin,
                    trace_geojson: analyse.trace_geojson,
                    temps_vol_secondes: analyse.temps_vol_secondes,
                    altitude_max_gps_m: analyse.altitude_max_gps_m,
                    distance_vol_km: analyse.distance_vol_km,
                    ordre: prochainOrdre,
                    owner_id: session.user.id
                });

            if (erreurInsertion) {

                console.error("Erreur enregistrement trace IGC :", erreurInsertion);

                // Suppression du fichier si son enregistrement échoue

                await supabase.storage
                    .from("vol-igc")
                    .remove([chemin]);

                erreurs.push(`${fichier.name} : ${erreurInsertion.message}`);
                continue;
            }

            prochainOrdre++;
            nombreImporte++;
        }

    } catch (error) {

        console.error("Erreur générale import IGC :", error);
        erreurs.push(error.message);
    }

    bouton.textContent = "Importer des fichiers IGC";
    bouton.disabled = false;

    if (nombreImporte > 0 && apresImportation) {
        await apresImportation();
    }

    if (erreurs.length) {

        alert(
            `${nombreImporte} fichier(s) importé(s).\n\n` +
            `Échecs :\n${erreurs.join("\n")}`
        );

    } else if (nombreImporte > 0) {

        alert(
            `${nombreImporte} fichier(s) IGC importé(s) et analysé(s) avec succès.`
        );
    }
}

// =====================================
// ANALYSE DU FICHIER GPX
// =====================================

export async function analyserGPX(contenu) {

    const documentGPX = new DOMParser().parseFromString(
        contenu,
        "application/xml"
    );

    if (documentGPX.querySelector("parsererror")) {
        throw new Error("Le fichier GPX est invalide.");
    }

    // Récupération des points de trace.
    // Les points de route sont utilisés en alternative.

    let elements = Array.from(
        documentGPX.getElementsByTagNameNS("*", "trkpt")
    );

    if (elements.length === 0) {
        elements = Array.from(
            documentGPX.getElementsByTagNameNS("*", "rtept")
        );
    }

    if (elements.length < 2) {
        throw new Error("La trace GPX ne contient pas suffisamment de points.");
    }

    const points = elements.map(element => {

        const latitude = Number(element.getAttribute("lat"));
        const longitude = Number(element.getAttribute("lon"));

        const elementAltitude = element.getElementsByTagNameNS("*", "ele")[0];
        const elementTemps = element.getElementsByTagNameNS("*", "time")[0];

        const altitude = elementAltitude
            ? Number(elementAltitude.textContent)
            : null;

        const temps = elementTemps
            ? Date.parse(elementTemps.textContent)
            : null;

        if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            Math.abs(latitude) > 90 ||
            Math.abs(longitude) > 180
        ) {
            throw new Error("Un point GPS contient des coordonnées invalides.");
        }

        return {
            latitude,
            longitude,
            altitude: Number.isFinite(altitude) ? altitude : null,
            temps: Number.isFinite(temps) ? temps : null
        };
    });

    // Calcul de la distance GPS en kilomètres.

    function distanceEntrePoints(a, b) {

        const rayonTerre = 6371;
        const rad = valeur => valeur * Math.PI / 180;

        const deltaLatitude = rad(b.latitude - a.latitude);
        const deltaLongitude = rad(b.longitude - a.longitude);

        const calcul =
            Math.sin(deltaLatitude / 2) ** 2 +
            Math.cos(rad(a.latitude)) *
            Math.cos(rad(b.latitude)) *
            Math.sin(deltaLongitude / 2) ** 2;

        return 2 * rayonTerre * Math.asin(Math.sqrt(calcul));
    }

    let distance = 0;

    for (let i = 1; i < points.length; i++) {
        distance += distanceEntrePoints(points[i - 1], points[i]);
    }

    // Calcul des altitudes GPS disponibles.

    const altitudes = points
        .map(point => point.altitude)
        .filter(Number.isFinite);

    const altitudeMinGPS = altitudes.length
        ? Math.min(...altitudes)
        : null;

    const altitudeMaxGPS = altitudes.length
        ? Math.max(...altitudes)
        : null;

    // Calcul du dénivelé positif cumulé.

    let denivelePositif = null;

    if (altitudes.length === points.length) {

        denivelePositif = 0;

        for (let i = 1; i < altitudes.length; i++) {

            const difference = altitudes[i] - altitudes[i - 1];

            if (difference > 0) {
                denivelePositif += difference;
            }
        }

        denivelePositif = Math.round(denivelePositif);
    }

    // Calcul de la durée à partir des horodatages disponibles.

    const temps = points
        .map(point => point.temps)
        .filter(Number.isFinite);

    const tempsVolSecondes = temps.length >= 2
        ? Math.round((Math.max(...temps) - Math.min(...temps)) / 1000)
        : null;

    // Construction de la trace GeoJSON.

    const traceGeoJSON = {
        type: "Feature",
        properties: {},
        geometry: {
            type: "LineString",
            coordinates: points.map(point => {
                const coordonnees = [
                    point.longitude,
                    point.latitude
                ];

                if (point.altitude !== null) {
                    coordonnees.push(point.altitude);
                }

                return coordonnees;
            })
        }
    };

    return {
        trace_geojson: traceGeoJSON,
        temps_vol_secondes: tempsVolSecondes,
        altitude_min_gps_m: altitudeMinGPS,
        altitude_max_gps_m: altitudeMaxGPS,
        denivele_positif_m: denivelePositif,
        distance_vol_km: Number(distance.toFixed(2))
    };
}

// =====================================
// IMPORTATION ET ANALYSE DU FICHIER GPX
// =====================================

export async function importerGPX(volId, fichiers, bouton, apresImportation) {

    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
        alert("Tu dois être connecté pour importer un fichier GPX.");
        return;
    }

    if (!bouton) return;

    bouton.disabled = true;

    let nombreImporte = 0;
    const erreurs = [];

    try {

        const { data: tracesExistantes, error: erreurTraces } = await supabase
            .from("vol_igc_traces")
            .select("ordre")
            .eq("vol_id", volId);

        if (erreurTraces) throw erreurTraces;

        let prochainOrdre = Math.max(
            0,
            ...(tracesExistantes || []).map(trace => trace.ordre ?? 0)
        ) + 1;

        for (let i = 0; i < fichiers.length; i++) {

            const fichier = fichiers[i];

            bouton.textContent =
                `Analyse du fichier GPX ${i + 1}/${fichiers.length}...`;

            if (!fichier.name.toLowerCase().endsWith(".gpx")) {
                erreurs.push(`${fichier.name} : format incorrect`);
                continue;
            }

            let analyse;

            try {
                const contenu = await fichier.text();
                analyse = await analyserGPX(contenu);

            } catch (error) {
                console.error("Erreur analyse GPX :", error);
                erreurs.push(`${fichier.name} : ${error.message}`);
                continue;
            }

            bouton.textContent =
                `Enregistrement du fichier GPX ${i + 1}/${fichiers.length}...`;

            const nom = fichier.name
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/[^a-zA-Z0-9._-]/g, "-");

            const chemin =
                `${session.user.id}/${volId}/${Date.now()}-${i}-${nom}`;

            const { error: erreurUpload } = await supabase.storage
                .from("vol-igc")
                .upload(chemin, fichier, {
                    cacheControl: "3600",
                    upsert: false,
                    contentType: "application/gpx+xml"
                });

            if (erreurUpload) {
                erreurs.push(`${fichier.name} : ${erreurUpload.message}`);
                continue;
            }

            const { error: erreurInsertion } = await supabase
                .from("vol_igc_traces")
                .insert({
                    vol_id: volId,
                    storage_path: chemin,
                    trace_geojson: analyse.trace_geojson,
                    temps_vol_secondes: analyse.temps_vol_secondes,
                    altitude_min_gps_m: analyse.altitude_min_gps_m,
                    altitude_max_gps_m: analyse.altitude_max_gps_m,
                    denivele_positif_m: analyse.denivele_positif_m,
                    distance_vol_km: analyse.distance_vol_km,
                    format_fichier: "gpx",
                    ordre: prochainOrdre,
                    owner_id: session.user.id
                });

            if (erreurInsertion) {

                console.error("Erreur enregistrement trace GPX :", erreurInsertion);

                await supabase.storage
                    .from("vol-igc")
                    .remove([chemin]);

                erreurs.push(`${fichier.name} : ${erreurInsertion.message}`);
                continue;
            }

            prochainOrdre++;
            nombreImporte++;
        }

    } catch (error) {

        console.error("Erreur générale import GPX :", error);
        erreurs.push(error.message);
    }

    bouton.textContent = "Importer des fichiers GPX";
    bouton.disabled = false;

    if (nombreImporte > 0 && apresImportation) {
        await apresImportation();
    }

    if (erreurs.length) {

        alert(
            `${nombreImporte} fichier(s) GPX importé(s).\n\n` +
            `Échecs :\n${erreurs.join("\n")}`
        );

    } else if (nombreImporte > 0) {

        alert(
            `${nombreImporte} fichier(s) GPX importé(s) et analysé(s) avec succès.`
        );
    }
}

