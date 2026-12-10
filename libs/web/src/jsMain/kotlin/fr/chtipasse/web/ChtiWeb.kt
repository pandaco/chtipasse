@file:OptIn(ExperimentalJsExport::class)

package fr.chtipasse.web

import fr.chtipasse.adapters.bikeshare.GbfsFeed
import fr.chtipasse.adapters.favorites.FileFavoritesStore
import fr.chtipasse.adapters.fetchWithin
import fr.chtipasse.adapters.gtfs.GtfsCache
import fr.chtipasse.adapters.realtime.GtfsRealtimeFeed
import fr.chtipasse.application.ChtiError
import fr.chtipasse.application.Clock
import fr.chtipasse.application.CommandLine
import fr.chtipasse.application.FavoritesFile
import fr.chtipasse.application.FindFavorite
import fr.chtipasse.application.FindNearby
import fr.chtipasse.application.GetBikeStations
import fr.chtipasse.application.GetDepartures
import fr.chtipasse.application.GetStopBoard
import fr.chtipasse.application.InterpretUtterance
import fr.chtipasse.application.ListFavorites
import fr.chtipasse.application.NearbyMode
import fr.chtipasse.application.NearbyStop
import fr.chtipasse.application.NetworkProfile
import fr.chtipasse.application.Notices
import fr.chtipasse.application.SuggestQuery
import fr.chtipasse.application.UpdateTimetable
import fr.chtipasse.domain.Position
import fr.chtipasse.domain.TransportMode
import fr.chtipasse.presentation.Chti
import fr.chtipasse.presentation.ChtiServices
import fr.chtipasse.presentation.Console
import kotlin.js.Date

// In the browser, files live in memory (see the adapters' Platform.js.kt): these paths only name them
private const val CACHE_DIRECTORY = "/cache/chtipasse"
private const val FAVORITES_FILE = "/config/chtipasse/favoris"

private val profile = NetworkProfile.ILEVIA

/**
 * How long the feeds an answer can do without are waited for: without real time, the scheduled
 * departures; without V'Lille, a warning. The real-time server sometimes takes tens of seconds.
 */
private const val OPTIONAL_FEED_TIMEOUT_MS = 8_000

/** Timetable kept in memory between commands, for as long as the page lives */
private val gtfs by lazy { GtfsCache(CACHE_DIRECTORY, profile.gtfsUrl) }

/** Result of a command: exit code, standard output and standard error */
@JsExport
class ChtiRun(val exit: Int, val out: String, val err: String)

/**
 * Runs the core's chti command, like `apps/shell/chti` [args]. [nowSeconds] freezes the clock
 * (epoch seconds) when given, like CHTI_NOW.
 */
@JsExport
fun runChti(args: Array<String>, nowSeconds: Double? = null): ChtiRun {
    val clock = Clock { nowSeconds?.toLong() ?: (Date.now() / 1000).toLong() }
    val favorites = FileFavoritesStore(FAVORITES_FILE)
    val bikeShare = GbfsFeed { fetchWithin("${profile.bikeShareUrl}/$it", OPTIONAL_FEED_TIMEOUT_MS) }
    val realtime = GtfsRealtimeFeed { fetchWithin(profile.realtimeUrl, OPTIONAL_FEED_TIMEOUT_MS) }
    val services = ChtiServices(
        departures = GetDepartures(gtfs.timetable, gtfs, realtime, clock, profile),
        stopBoard = GetStopBoard(gtfs.timetable, gtfs, realtime, clock, profile),
        bikeStations = GetBikeStations(bikeShare, clock),
        nearby = FindNearby(gtfs.timetable, gtfs, bikeShare, clock),
        listFavorites = ListFavorites(favorites),
        findFavorite = FindFavorite(favorites),
        interpretUtterance = InterpretUtterance(favorites),
        updateTimetable = UpdateTimetable(gtfs),
    )
    val out = StringBuilder()
    val err = StringBuilder()
    val console = object : Console {
        override fun out(text: String) {
            out.append(text)
        }

        override fun err(text: String) {
            err.append(text)
        }
    }
    val exit = Chti(services, profile.timeZone).run(args.toList(), console)
    return ChtiRun(exit, out.toString(), err.toString())
}

/** Downloads and indexes the timetable if it is missing or older than 24 h, without running a command */
@JsExport
fun prepareTimetable() {
    gtfs.refresh(force = false, notices = Notices.NONE)
}

/** One proposal while typing a favorite's question: what to show, and the whole question if chosen */
@JsExport
class WebSuggestion(val label: String, val text: String)

/** The step the question is at (« Quel arrêt ? »…) and the proposals to complete it */
@JsExport
class WebSuggestions(val step: String, val items: Array<WebSuggestion>)

private val systemClock = Clock { (Date.now() / 1000).toLong() }

/** Kept between calls: it holds the V'Lille stations for a few minutes, not one download per letter */
private val suggestQuery by lazy {
    val bikeShare = GbfsFeed { fetchWithin("${profile.bikeShareUrl}/$it", OPTIONAL_FEED_TIMEOUT_MS) }
    SuggestQuery(gtfs.timetable, bikeShare, FileFavoritesStore(FAVORITES_FILE), systemClock)
}

/** Proposals for a favorite's question being typed, without « à proximité » (as on Android) */
@JsExport
fun suggestFavorite(input: String): WebSuggestions {
    val suggestions = suggestQuery.execute(input, nearby = false)
    return WebSuggestions(suggestions.step, suggestions.items.map { WebSuggestion(it.label, it.text) }.toTypedArray())
}

/**
 * Proposals for a search made without a keyboard, on the glasses: every line, stop and station is
 * listed, and « à proximité » is left out (it has its own entry there)
 */
@JsExport
fun browseQuery(input: String): WebSuggestions {
    val suggestions = suggestQuery.execute(input, nearby = false, limit = Int.MAX_VALUE)
    return WebSuggestions(suggestions.step, suggestions.items.map { WebSuggestion(it.label, it.text) }.toTypedArray())
}

/** The command to keep for a favorite's question, or why it cannot be kept */
@JsExport
class FavoriteCommand(val command: String?, val error: String?)

/**
 * Command to keep in a favorite for [text]: an understood sentence (those of the proposals) or a
 * chti command with its options. Errors are codes, the page words them: empty, not_understood,
 * nearby (depends on where one is), incomplete.
 */
@JsExport
fun favoriteCommand(text: String): FavoriteCommand {
    val typed = FavoritesFile.words(text)
    val words = when {
        typed.isEmpty() -> return FavoriteCommand(null, "empty")
        typed.any { it.startsWith("-") } -> typed
        else -> try {
            InterpretUtterance(FileFavoritesStore(FAVORITES_FILE)).execute(text)
        } catch (_: ChtiError) {
            return FavoriteCommand(null, "not_understood")
        }
    }
    if (words.first() == "autour") return FavoriteCommand(null, "nearby")
    val command = FavoritesFile.command(words)
    return try {
        CommandLine.parse(FavoritesFile.words(command))
        FavoriteCommand(command, null)
    } catch (_: ChtiError) {
        FavoriteCommand(null, "incomplete")
    }
}

/**
 * A stop or V'Lille station placed on the glasses' Radar: [kind] is bus, tram, metro (the heaviest
 * mode serving the stop) or velo, [modes] every one of them; [bikes] and [docks] only for a
 * station, null when unknown
 */
@JsExport
class WebPlace(
    val id: String,
    val name: String,
    val kind: String,
    val latitude: Double,
    val longitude: Double,
    val distance: Int,
    val bikes: Int?,
    val docks: Int?,
    val modes: Array<String>,
)

/**
 * The [count] nearest stops of each mode and V'Lille stations around a position, with their
 * coordinates, which `chti autour` does not give: the Radar draws them where they are. Kept out
 * of the command's JSON so the behaviour contract stays as it is.
 */
@JsExport
fun radarPlaces(latitude: Double, longitude: Double, count: Int): Array<WebPlace> {
    val bikeShare = GbfsFeed { fetchWithin("${profile.bikeShareUrl}/$it", OPTIONAL_FEED_TIMEOUT_MS) }
    val nearby = FindNearby(gtfs.timetable, gtfs, bikeShare, systemClock)
    val position = Position(latitude, longitude)
    // A stop served by the metro and the tram comes once, with both
    val stops = LinkedHashMap<String, Pair<NearbyStop, MutableSet<TransportMode>>>()
    for (mode in listOf(NearbyMode.METRO, NearbyMode.TRAM, NearbyMode.BUS)) {
        for (near in nearby.execute(position, count, mode).stops) {
            if (near.stop.position == null) continue
            stops.getOrPut(near.stop.id) { near to mutableSetOf() }.second += near.lines.map { it.mode }
        }
    }
    val places = mutableListOf<WebPlace>()
    for ((near, modes) in stops.values) {
        val at = near.stop.position!!
        val kind = when {
            TransportMode.METRO in modes -> "metro"
            TransportMode.TRAM in modes -> "tram"
            else -> "bus"
        }
        val names = modes.map { it.name.lowercase() }.filter { it in setOf("metro", "tram", "bus") }.toTypedArray()
        places += WebPlace(near.stop.id, near.stop.name, kind, at.latitude, at.longitude, near.distance, null, null, names)
    }
    for (near in nearby.execute(position, count, NearbyMode.BIKE).stations.orEmpty()) {
        val at = near.station.position ?: continue
        val status = near.station.status
        places += WebPlace(
            near.station.id, near.station.name, "velo", at.latitude, at.longitude, near.distance,
            status?.bikes, status?.docks, arrayOf("velo"),
        )
    }
    return places.toTypedArray()
}
