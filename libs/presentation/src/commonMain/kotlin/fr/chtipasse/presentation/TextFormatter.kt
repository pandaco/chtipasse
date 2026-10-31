package fr.chtipasse.presentation

import fr.chtipasse.application.BikeStations
import fr.chtipasse.application.Departures
import fr.chtipasse.application.FavoritesListing
import fr.chtipasse.application.Nearby
import fr.chtipasse.application.StopBoard
import fr.chtipasse.application.StopList
import fr.chtipasse.domain.BikeMode
import fr.chtipasse.domain.BikeStationStatus
import fr.chtipasse.domain.HeadsignDepartures
import kotlinx.datetime.TimeZone

/** Sortie terminal, colonnes et emojis (≡ `chti` sans option) */
internal class TextFormatter(private val zone: TimeZone) {
    fun departures(result: Departures): String = buildString {
        for (stop in result.stops) {
            append("\n${result.line.name} — ${stop.name}  (${stop.description})\n")
            directions(stop.directions, result.now)
        }
    }

    fun stopBoard(result: StopBoard): String = buildString {
        append("\n${result.name}  (${result.description})\n")
        result.destination?.let {
            append(if (it.direct) "  Lignes directes vers ${it.name}\n" else "  Aucune ligne directe vers ${it.name} : toutes les lignes de l'arrêt\n")
        }
        if (result.lines.isEmpty()) append("  aucune ligne ne dessert cet arrêt\n")
        for (line in result.lines) {
            append("\n${line.line.label}\n")
            directions(line.directions, result.now)
        }
    }

    private fun StringBuilder.directions(directions: List<HeadsignDepartures>, now: Long) {
        if (directions.isEmpty()) append("  aucun passage prévu\n")
        for (direction in directions) {
            append("  → ${direction.headsign}\n")
            for (departure in direction.departures) {
                val minutes = minutesUntil(departure.time, now)
                val time = when {
                    minutes <= 0 -> "à l'approche"
                    minutes < 60 -> "dans $minutes min"
                    else -> "dans ${minutes / 60} h ${(minutes % 60).toString().padStart(2, '0')}"
                }
                val source = if (departure.realtime) "⏱  temps réel" else "🕒 théorique"
                append("     ${hhmm(departure.time, zone)}  ${time.padEnd(14)} $source\n")
            }
        }
    }

    fun stopList(result: StopList): String = buildString {
        append("Ligne ${result.line.name} — ${result.line.description}\n")
        for (direction in result.directions) {
            append("\n  Direction ${direction.headsign} :\n")
            for (stop in direction.stops) append("    • $stop\n")
        }
    }

    fun bikeStations(result: BikeStations): String = buildString {
        for (station in result.stations) {
            val status = station.status
            val age = "\n  maj il y a ${(result.now - (status?.lastReported ?: 0)).floorDiv(60L)} min"
            append("${station.name}  (${station.capacity} bornes)\n")
            append(
                if (status == null || status.isEmpty()) "  ⚠️  statut indisponible" else when {
                    status.installed != true -> "  ⛔ station hors service"
                    result.mode == BikeMode.TAKE ->
                        if (status.renting == true) "  🚲 ${status.bikes} vélo(s) dispo$age" else "  ⛔ location impossible"
                    result.mode == BikeMode.RETURN ->
                        if (status.returning == true) "  🅿️  ${status.docks} place(s) libre(s)$age" else "  ⛔ dépôt impossible"
                    status.renting != true -> "  ⛔ station hors service"
                    else -> "  🚲 ${status.bikes} vélo(s) dispo   🅿️  ${status.docks} place(s) libre(s)" +
                        (if (status.returning == true) "" else "   ⚠️  dépôt impossible") + age
                },
            )
            append("\n\n")
        }
    }

    fun nearby(result: Nearby): String = buildString {
        if (result.mode.wantsStops) {
            append("Arrêts proches :\n")
            if (result.stops.isEmpty()) append("  aucun arrêt desservi à proximité\n")
        }
        for (near in result.stops) {
            append("  ${near.stop.name}  (${near.stop.description.trim(' ', '-')}) — ${distance(near.distance, voice = false)}\n")
            append("     ${near.lines.joinToString(", ") { it.label }}\n")
        }
        val stations = result.stations.orEmpty()
        if (stations.isNotEmpty()) append(if (result.mode.wantsStops) "\nStations V'Lille proches :\n" else "Stations V'Lille proches :\n")
        for (near in stations) {
            val status = near.station.status
            append("  ${near.station.name}  (${near.station.capacity} bornes) — ${distance(near.distance, voice = false)}\n")
            val state = when {
                status == null || status.isEmpty() -> "statut indisponible"
                status.installed != true || status.renting != true -> "station hors service"
                else -> "🚲 ${status.bikes} vélo(s) dispo   🅿️  ${status.docks} place(s) libre(s)" +
                    if (status.returning == true) "" else "   ⚠️  dépôt impossible"
            }
            append("     $state\n")
        }
    }

    fun favorites(listing: FavoritesListing): String = if (listing.isEmpty) {
        "Aucun favori. Crée le fichier ${listing.location}\n" +
            "au format « nom: commande », ex : travail: tram croise laroche vers roubaix\n"
    } else {
        "Favoris (${listing.location}) :\n" + listing.lines.joinToString("") { "  $it\n" }
    }
}

/** État sans aucun champ connu : rien à en dire */
internal fun BikeStationStatus.isEmpty(): Boolean =
    listOf(installed, renting, returning, bikes, docks, lastReported).all { it == null }
