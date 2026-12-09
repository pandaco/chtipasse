@file:OptIn(ExperimentalJsExport::class)

package fr.chtipasse.web

import fr.chtipasse.adapters.bikeshare.GbfsFeed
import fr.chtipasse.adapters.favorites.FileFavoritesStore
import fr.chtipasse.adapters.fetch
import fr.chtipasse.adapters.gtfs.GtfsCache
import fr.chtipasse.adapters.realtime.GtfsRealtimeFeed
import fr.chtipasse.application.Clock
import fr.chtipasse.application.FindFavorite
import fr.chtipasse.application.FindNearby
import fr.chtipasse.application.GetBikeStations
import fr.chtipasse.application.GetDepartures
import fr.chtipasse.application.GetStopBoard
import fr.chtipasse.application.InterpretUtterance
import fr.chtipasse.application.ListFavorites
import fr.chtipasse.application.NetworkProfile
import fr.chtipasse.application.Notices
import fr.chtipasse.application.UpdateTimetable
import fr.chtipasse.presentation.Chti
import fr.chtipasse.presentation.ChtiServices
import fr.chtipasse.presentation.Console
import kotlin.js.Date

// In the browser, files live in memory (see the adapters' Platform.js.kt): these paths only name them
private const val CACHE_DIRECTORY = "/cache/chtipasse"
private const val FAVORITES_FILE = "/config/chtipasse/favoris"

private val profile = NetworkProfile.ILEVIA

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
    val bikeShare = GbfsFeed { fetch("${profile.bikeShareUrl}/$it") }
    val realtime = GtfsRealtimeFeed { fetch(profile.realtimeUrl) }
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
