package fr.chtipasse.presentation

import fr.chtipasse.application.BikeStations
import fr.chtipasse.application.Departures
import fr.chtipasse.application.Nearby
import fr.chtipasse.application.StopBoard
import fr.chtipasse.domain.BikeMode
import fr.chtipasse.domain.BikeStation
import fr.chtipasse.domain.HeadsignDepartures
import fr.chtipasse.domain.Line
import fr.chtipasse.domain.TransportMode
import kotlinx.datetime.TimeZone

/**
 * Réponse écrite compacte, une ligne par information, avec des pictos (≡ `chti --court`, propre au
 * cœur Kotlin) : pensée pour une notification ou un widget, là où les phrases de la voix sont trop
 * longues. Ex. « Gare Lille Europe : 🚲 14 · 🅿️ 18 ».
 */
internal class BriefFormatter(private val zone: TimeZone) {
    fun departures(result: Departures): String = buildString {
        val head = "${result.line.icon} ${result.line.label}"
        for (stop in result.stops) directions("$head · ${stop.name}", stop.directions, result.now)
    }

    fun stopBoard(result: StopBoard): String = buildString {
        result.destination?.takeIf { !it.direct }?.let { append("Aucune ligne directe vers ${it.name}\n") }
        if (result.lines.isEmpty()) append("📍 ${result.name} : aucune ligne ne le dessert\n")
        for (line in result.lines) directions("${line.line.icon} ${line.line.label} · ${result.name}", line.directions, result.now)
    }

    private fun StringBuilder.directions(head: String, directions: List<HeadsignDepartures>, now: Long) {
        if (directions.isEmpty()) append("$head : aucun passage prévu\n")
        for (direction in directions) {
            val times = direction.departures.joinToString(", ") { departure ->
                val minutes = minutesUntil(departure.time, now)
                when {
                    minutes <= 0 -> "à l'approche"
                    minutes < 60 -> "$minutes min"
                    else -> hhmm(departure.time, zone)
                }
            }
            val planned = if (direction.departures.none { it.realtime }) " (théorique)" else ""
            append("$head → ${direction.headsign} : $times$planned\n")
        }
    }

    fun bikeStations(result: BikeStations): String =
        result.stations.joinToString("") { "${it.name} : ${it.briefState(result.mode)}\n" }

    fun nearby(result: Nearby): String = buildString {
        if (result.mode.wantsStops && result.stops.isEmpty()) append("📍 Aucun arrêt desservi à proximité\n")
        for (near in result.stops) {
            append("📍 ${near.stop.name} (${distance(near.distance, voice = false)}) : ${near.lines.joinToString(", ") { it.label }}\n")
        }
        val stations = result.stations
        if (stations == null && result.mode.wantsBikes) append("V'Lille injoignable\n")
        for (near in stations.orEmpty()) {
            append("${near.station.name} (${distance(near.distance, voice = false)}) : ${near.station.briefState()}\n")
        }
    }

    private val Line.icon: String
        get() = when (mode) {
            TransportMode.BUS -> "🚌"
            TransportMode.TRAM -> "🚊"
            TransportMode.METRO -> "🚇"
        }
}

/**
 * Prochain passage de chaque direction de chaque ligne, le plus proche d'abord :
 * « ⏱ Bus 10 → Lomme Hegel : 4 min » (⏱ temps réel, 🕒 théorique) ; pour la liste de la carte de l'appli
 */
fun StopBoard.nextDepartures(zone: TimeZone): List<String> =
    lines.flatMap { line -> line.directions.map { line.line to it } }
        .filter { (_, direction) -> direction.departures.isNotEmpty() }
        .sortedBy { (_, direction) -> direction.departures.first().time }
        .map { (line, direction) ->
            val next = direction.departures.first()
            val minutes = minutesUntil(next.time, now)
            val time = when {
                minutes <= 0 -> "à l'approche"
                minutes < 60 -> "$minutes min"
                else -> hhmm(next.time, zone)
            }
            "${if (next.realtime) "⏱" else "🕒"} ${line.label} → ${direction.headsign} : $time"
        }

/**
 * État compact d'une station, comme dans `chti --court` : « 🚲 14 · 🅿️ 18 » (vélos disponibles,
 * places libres), seulement ce qui compte pour [mode] ; aussi utilisé par l'appli (liste de la carte)
 */
fun BikeStation.briefState(mode: BikeMode = BikeMode.ALL): String {
    val status = status
    return when {
        status == null || status.isEmpty() -> "statut indisponible"
        status.installed != true -> "⛔ hors service"
        mode == BikeMode.TAKE -> if (status.renting == true) "🚲 ${status.bikes}" else "⛔ location impossible"
        mode == BikeMode.RETURN -> if (status.returning == true) "🅿️ ${status.docks}" else "⛔ dépôt impossible"
        status.renting != true -> "⛔ hors service"
        else -> "🚲 ${status.bikes} · 🅿️ ${status.docks}" + if (status.returning == true) "" else " (dépôt impossible)"
    }
}
