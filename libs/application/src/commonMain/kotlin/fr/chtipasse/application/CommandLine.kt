package fr.chtipasse.application

import fr.chtipasse.domain.BikeMode
import fr.chtipasse.domain.Position
import fr.chtipasse.domain.fold

/** Commande chti, telle qu'on la tape ou qu'on l'enregistre dans un favori */
sealed interface Command {
    /** [count] null : nombre par défaut, choisi par la présentation (moins de passages à l'oral) */
    data class NextDepartures(val line: String, val stop: String, val direction: String, val count: Int?) : Command

    /** Toutes les lignes à un arrêt ; [destination] vide = pas de destination */
    data class StopBoard(val stop: String, val destination: String, val count: Int) : Command
    data class BikeStations(val station: String, val mode: BikeMode) : Command

    /** [count] null : nombre par défaut, choisi par la présentation */
    data class Nearby(val position: Position, val count: Int?, val mode: NearbyMode = NearbyMode.ALL) : Command
    data object ListFavorites : Command
    data object Update : Command
    data object Help : Command
    data class Utterance(val text: String) : Command

    /** Commande inconnue : peut-être un favori, dont le nom tient en un ou plusieurs mots */
    data class FavoriteOrUnknown(val name: String) : Command
}

/**
 * Grammaire des commandes chti (sans les options globales `--voix` et `--json`, affaire de la
 * présentation) : `bus <ligne> [arrêt] [-d direction] [-n nombre]`, `tram …`, `metro <1|2> …`,
 * `arret <arrêt> [vers destination] [-n nombre]`, `velo <station> [--prendre|--deposer]`, `autour [bus|tram|metro|velo] <latitude> <longitude> [-n nombre]`, `favoris`,
 * `update`, `vocal <phrase>`, `<favori>`.
 */
object CommandLine {
    fun parse(words: List<String>): Command {
        require(words.isNotEmpty()) { "commande vide" }
        val args = words.drop(1)
        return when (words[0]) {
            "bus" -> {
                if (args.isEmpty()) throw ChtiError.MissingLine()
                transit(args[0], args.drop(1))
            }
            "tram" -> transit("TRAM", args)
            "metro", "métro" -> when (args.firstOrNull()) {
                "1", "m1", "M1" -> transit("M1", args.drop(1))
                "2", "m2", "M2" -> transit("M2", args.drop(1))
                else -> throw ChtiError.UnknownMetro()
            }
            "arret", "arrêt" -> board(args)
            "velo", "vélo", "vlille" -> bike(args)
            "autour" -> nearby(args)
            "update" -> Command.Update
            "favoris" -> Command.ListFavorites
            "vocal" -> Command.Utterance(args.joinToString(" "))
            "-h", "--help", "help" -> Command.Help
            else -> Command.FavoriteOrUnknown(words.joinToString(" "))
        }
    }

    /** Mots de l'arrêt et options, dans n'importe quel ordre ; « vers » seul fait passer la suite dans la direction */
    private fun transit(line: String, args: List<String>): Command.NextDepartures {
        val stop = mutableListOf<String>()
        var direction = ""
        var count: String? = null
        var afterVers = false
        var i = 0
        while (i < args.size) {
            val arg = args[i]
            when {
                arg == "vers" -> afterVers = true
                arg == "-d" || arg == "--direction" || arg == "--vers" -> {
                    direction = args.getOrNull(++i)
                        ?: throw ChtiError.MissingOptionValue(arg, ChtiError.MissingOptionValue.Expected.DIRECTION)
                }
                arg.startsWith("--direction=") || arg.startsWith("--vers=") -> direction = arg.substringAfter('=')
                arg == "-n" || arg == "--nombre" -> {
                    count = args.getOrNull(++i)
                        ?: throw ChtiError.MissingOptionValue(arg, ChtiError.MissingOptionValue.Expected.COUNT)
                }
                arg.startsWith("--nombre=") -> count = arg.substringAfter('=')
                afterVers -> direction = if (direction.isEmpty()) arg else "$direction $arg"
                else -> stop += arg
            }
            i++
        }
        return Command.NextDepartures(line, stop.joinToString(" "), direction, count?.let(::parseCount))
    }

    /** Mots de l'arrêt et options, dans n'importe quel ordre ; « vers » seul fait passer la suite dans la destination */
    private fun board(args: List<String>): Command.StopBoard {
        val stop = mutableListOf<String>()
        var destination = ""
        var count = "2"
        var afterVers = false
        var i = 0
        while (i < args.size) {
            val arg = args[i]
            when {
                arg == "vers" -> afterVers = true
                arg == "--vers" -> {
                    destination = args.getOrNull(++i) ?: throw ChtiError.MissingOptionValue(arg, ChtiError.MissingOptionValue.Expected.STOP)
                }
                arg.startsWith("--vers=") -> destination = arg.substringAfter('=')
                arg == "-n" || arg == "--nombre" -> {
                    count = args.getOrNull(++i) ?: throw ChtiError.MissingOptionValue(arg, ChtiError.MissingOptionValue.Expected.COUNT)
                }
                arg.startsWith("--nombre=") -> count = arg.substringAfter('=')
                afterVers -> destination = if (destination.isEmpty()) arg else "$destination $arg"
                else -> stop += arg
            }
            i++
        }
        val parsedCount = parseCount(count)
        if (stop.isEmpty()) throw ChtiError.MissingBoardStop()
        return Command.StopBoard(stop.joinToString(" "), destination, parsedCount)
    }

    /** Entier ≥ 1 ; comme le shell, « 00 » passe et vaut 0 */
    private fun parseCount(value: String): Int {
        if (value.isEmpty() || value.any { it !in '0'..'9' } || value == "0") throw ChtiError.InvalidCount(value)
        return value.trimStart('0').ifEmpty { "0" }.let { if (it.length > 9) Int.MAX_VALUE else it.toInt() }
    }

    /**
     * Mode, position et option -n, dans n'importe quel ordre. Position : « 50.6366,3.0630 » (un mot),
     * « 50.6366, 3.0630 » ou « 50,6366 3,0630 » (deux mots)
     */
    private fun nearby(args: List<String>): Command.Nearby {
        val words = mutableListOf<String>()
        var count: String? = null
        var mode = NearbyMode.ALL
        var i = 0
        while (i < args.size) {
            val arg = args[i]
            when {
                arg == "-n" || arg == "--nombre" -> {
                    count = args.getOrNull(++i)
                        ?: throw ChtiError.MissingOptionValue(arg, ChtiError.MissingOptionValue.Expected.COUNT)
                }
                arg.startsWith("--nombre=") -> count = arg.substringAfter('=')
                fold(arg) in NEARBY_MODES -> mode = NEARBY_MODES.getValue(fold(arg))
                else -> words += arg
            }
            i++
        }
        val parsedCount = count?.let(::parseCount)
        if (words.isEmpty()) throw ChtiError.MissingPosition()
        val parts = when (words.size) {
            1 -> words[0].split(',')
            2 -> words.map { it.trimEnd(',').replace(',', '.') }
            else -> emptyList()
        }
        val invalid = ChtiError.InvalidPosition(words.joinToString(" "))
        if (parts.size != 2 || parts.any { !DECIMAL.matches(it) }) throw invalid
        val position = Position(parts[0].toDouble(), parts[1].toDouble())
        if (position.latitude !in -90.0..90.0 || position.longitude !in -180.0..180.0) throw invalid
        return Command.Nearby(position, parsedCount, mode)
    }

    private val NEARBY_MODES = mapOf(
        "bus" to NearbyMode.BUS, "tram" to NearbyMode.TRAM, "tramway" to NearbyMode.TRAM, "metro" to NearbyMode.METRO,
        "velo" to NearbyMode.BIKE, "velos" to NearbyMode.BIKE, "vlille" to NearbyMode.BIKE,
    )

    private val DECIMAL = Regex("-?[0-9]+(\\.[0-9]+)?")

    private fun bike(args: List<String>): Command.BikeStations {
        var mode = BikeMode.ALL
        val station = mutableListOf<String>()
        for (arg in args) {
            when (arg) {
                "--prendre" -> mode = BikeMode.TAKE
                "--deposer", "--déposer" -> mode = BikeMode.RETURN
                else -> station += arg
            }
        }
        return Command.BikeStations(station.joinToString(" "), mode)
    }
}
