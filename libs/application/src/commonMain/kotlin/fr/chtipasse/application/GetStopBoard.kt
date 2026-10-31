package fr.chtipasse.application

import fr.chtipasse.domain.HeadsignDepartures
import fr.chtipasse.domain.Line
import fr.chtipasse.domain.LineSchedule
import fr.chtipasse.domain.Stop
import fr.chtipasse.domain.Trip
import fr.chtipasse.domain.closestTo
import fr.chtipasse.domain.fold
import fr.chtipasse.domain.serviceDates
import kotlinx.datetime.LocalDate

/** Passages d'une ligne à l'arrêt, par direction (la plus proche d'abord) ; vide si aucun passage prévu */
data class LineDepartures(val line: Line, val directions: List<HeadsignDepartures>)

/** Destination demandée : [direct] faux si aucune ligne n'y mène directement */
data class BoardDestination(val name: String, val direct: Boolean)

/** Passages de toutes les lignes retenues à un arrêt, la ligne au passage le plus proche d'abord */
data class StopBoard(
    val now: Long,
    val stopId: String,
    val name: String,
    val description: String,
    val destination: BoardDestination?,
    val lines: List<LineDepartures>,
    /** Avertissements dans l'ordre où ils sont survenus */
    val warnings: List<Notice>,
)

/**
 * Prochains passages de toutes les lignes à un arrêt. Avec une destination : seulement les courses
 * qui la desservent après l'arrêt ; s'il n'y en a aucune, toutes les lignes de l'arrêt. Jamais de correspondance.
 */
class GetStopBoard(
    private val timetable: TimetableRepository,
    private val updater: TimetableUpdater,
    private val realtime: RealtimeFeed,
    private val clock: Clock,
    private val profile: NetworkProfile,
) {
    private class FoundStop(val area: String, val name: String, val quays: Set<String>)

    fun execute(stop: String, destination: String, count: Int, notices: Notices = Notices.NONE): StopBoard {
        val warnings = mutableListOf<Notice>()
        val collect = Notices { notice ->
            if (notice != Notice.TIMETABLE_DOWNLOAD) warnings += notice
            notices.notice(notice)
        }
        updater.refresh(force = false, notices = collect)
        val stops = timetable.stops()
        val here = findStop(stops, stop)
        val target = destination.takeIf { it.isNotEmpty() }?.let { findStop(stops, it) }

        val serving = timetable.linesServing(here.quays).values.flatten().toSet()
        return board(here, timetable.lines().filter { it.id in serving }, target, count, collect, warnings)
    }

    /**
     * Passages des [lines] déjà connues à la zone d'arrêt [stopId], sans recherche de nom : pour les
     * arrêts à proximité, dont on sait déjà quelles lignes les desservent
     */
    fun nearbyStop(stopId: String, lines: List<Line>, count: Int): StopBoard {
        val stops = timetable.stops()
        val quays = stops.filter { (id, stop) -> id == stopId || stop.parentStation == stopId }.keys
        val here = FoundStop(stopId, stops[stopId]?.name ?: stopId, quays)
        return board(here, lines, target = null, count, Notices.NONE, mutableListOf())
    }

    private fun board(
        here: FoundStop,
        linesHere: List<Line>,
        target: FoundStop?,
        count: Int,
        collect: Notices,
        warnings: List<Notice>,
    ): StopBoard {
        val stops = timetable.stops()
        val schedules = linesHere.map { line ->
            val schedule = LineSchedule(line, timetable.trips(line.id), stops, timetable.stopTimes(line.id))
            schedule to schedule.trips
        }
        val through = target?.let { goal ->
            schedules.map { (schedule, _) -> schedule to schedule.tripsBetween(here.quays, goal.quays) }.filter { it.second.isNotEmpty() }
        }.orEmpty()
        val board = through.ifEmpty { schedules }

        // Le métro n'a pas de temps réel : le flux ne sert, et ne manque, que pour les autres lignes
        val snapshot = if (board.all { it.first.line.name in profile.linesWithoutRealtime }) {
            null
        } else {
            realtime.fetch() ?: null.also { collect.notice(Notice.REALTIME_UNAVAILABLE) }
        }
        val now = clock.now()
        val activeDates = timetable.activeDates(serviceDates(now, profile.timeZone))
        val lines = board.map { (schedule, trips) ->
            schedule.line to departures(schedule, trips, here, now, activeDates, snapshot)
        }.sortedBy { (_, directions) -> directions.minOfOrNull { it.departures.first().time } ?: Long.MAX_VALUE }
            .map { (line, directions) ->
                LineDepartures(line, directions.map { HeadsignDepartures(it.headsign, it.departures.take(count)) })
            }
        return StopBoard(
            now = now,
            stopId = here.area,
            name = here.name,
            description = stops[here.area]?.description.orEmpty().trim(' ', '-'),
            destination = target?.let { BoardDestination(it.name, through.isNotEmpty()) },
            lines = lines,
            warnings = warnings,
        )
    }

    private fun departures(
        schedule: LineSchedule,
        trips: List<Trip>,
        here: FoundStop,
        now: Long,
        activeDates: Map<String, Set<LocalDate>>,
        snapshot: RealtimeSnapshot?,
    ): List<HeadsignDepartures> {
        val updates = if (schedule.line.name in profile.linesWithoutRealtime) {
            emptyMap()
        } else {
            snapshot?.tripUpdates(trips.map { it.id }.toSet()).orEmpty()
        }
        return schedule.departures(trips, mapOf(here.area to here.quays), now, profile.timeZone, activeDates, updates)
            .single().directions
            // Une course peut desservir deux quais de l'arrêt à la même heure : un seul passage
            .map { HeadsignDepartures(it.headsign, it.departures.distinct()) }
    }

    /** Nom exact, sinon nom qui contient la demande, sinon le plus proche ; deux zones de même nom font un seul arrêt */
    private fun findStop(stops: Map<String, Stop>, query: String): FoundStop {
        val names = LinkedHashMap<String, LinkedHashSet<String>>()
        val quays = LinkedHashMap<String, LinkedHashSet<String>>()
        for ((id, stop) in stops) {
            val area = stop.parentStation?.takeIf { it.isNotEmpty() } ?: id
            names.getOrPut(area) { LinkedHashSet() }.addAll(listOf(stops[area]?.name ?: stop.name, stop.name))
            quays.getOrPut(area) { LinkedHashSet() }.add(id)
        }
        fun zoneName(area: String) = stops[area]?.name ?: area

        val needle = fold(query)
        var found = names.keys.filter { needle.isNotEmpty() && fold(zoneName(it)) == needle }
        if (found.isEmpty()) found = names.keys.filter { area -> needle.isNotEmpty() && names.getValue(area).any { needle in fold(it) } }
        if (found.isEmpty()) found = names.keys.closestTo(query) { names.getValue(it) }
        val labels = found.map(::zoneName).distinct().sorted()
        if (labels.isEmpty()) throw ChtiError.UnknownNetworkStop(query)
        if (labels.size > 1) throw ChtiError.AmbiguousNetworkStop(query, labels)
        return FoundStop(found.min(), labels.single(), found.flatMap { quays.getValue(it) }.toSet())
    }
}
