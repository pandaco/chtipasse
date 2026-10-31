package fr.chtipasse.presentation

import fr.chtipasse.application.BikeStations
import fr.chtipasse.application.Departures
import fr.chtipasse.application.LineDepartures
import fr.chtipasse.application.StopBoard
import fr.chtipasse.domain.BikeMode
import fr.chtipasse.domain.BikeStation
import fr.chtipasse.domain.BikeStationStatus
import fr.chtipasse.domain.Departure
import fr.chtipasse.domain.HeadsignDepartures
import fr.chtipasse.domain.Line
import fr.chtipasse.domain.StopDepartures
import fr.chtipasse.domain.TransportMode
import kotlinx.datetime.TimeZone
import kotlin.test.Test
import kotlin.test.assertEquals

class BriefFormatterTest {
    private val brief = BriefFormatter(TimeZone.of("Europe/Paris"))
    private val now = 1791629160L // 2026-10-10 12:46 à Paris

    @Test
    fun departuresOnOneLinePerDirection() {
        val tram = Line("71", "TRAM", TransportMode.TRAM, "")
        val stop = StopDepartures(
            "1137", "Croise Laroche", "",
            listOf(
                HeadsignDepartures("Roubaix Eurotéléport", listOf(Departure(now + 20, "R", true), Departure(now + 780, "R", true))),
                HeadsignDepartures("Lille", listOf(Departure(now + 4200, "L", false))),
            ),
        )
        assertEquals(
            "🚊 Tram · Croise Laroche → Roubaix Eurotéléport : à l'approche, 13 min\n" +
                "🚊 Tram · Croise Laroche → Lille : 13:56 (théorique)\n",
            brief.departures(Departures(tram, now, listOf(stop), emptyList())),
        )
    }

    @Test
    fun nextDepartureOfEachLineAndDirectionSoonestFirst() {
        val bus = Line("10", "10", TransportMode.BUS, "")
        val metro = Line("ME1", "M1", TransportMode.METRO, "")
        val board = StopBoard(
            now, "1", "Gambetta", "", null,
            listOf(
                LineDepartures(metro, listOf(HeadsignDepartures("Chu", listOf(Departure(now + 120, "Chu", false), Departure(now + 300, "Chu", false))))),
                LineDepartures(
                    bus,
                    listOf(
                        HeadsignDepartures("Hegel", listOf(Departure(now + 20, "Hegel", true))),
                        HeadsignDepartures("Flandres", listOf(Departure(now + 4200, "Flandres", false))),
                    ),
                ),
                LineDepartures(Line("11", "11", TransportMode.BUS, ""), emptyList()),
            ),
            emptyList(),
        )
        assertEquals(
            listOf("⏱ Bus 10 → Hegel : à l'approche", "🕒 Métro 1 → Chu : 2 min", "🕒 Bus 10 → Flandres : 13:56"),
            board.nextDepartures(TimeZone.of("Europe/Paris")),
        )
    }

    @Test
    fun bikeStationsWithPictograms() {
        fun station(name: String, renting: Boolean, returning: Boolean) = BikeStation(
            name, name, 32, BikeStationStatus(installed = true, renting = renting, returning = returning, bikes = 14, docks = 18, lastReported = now),
        )
        val stations = listOf(station("Gare Lille Europe", true, true), station("Rihour", true, false), station("Port", false, false))
        assertEquals(
            "Gare Lille Europe : 🚲 14 · 🅿️ 18\nRihour : 🚲 14 · 🅿️ 18 (dépôt impossible)\nPort : ⛔ hors service\n",
            brief.bikeStations(BikeStations("gare", BikeMode.ALL, now, stations)),
        )
        assertEquals("Gare Lille Europe : 🅿️ 18\n", brief.bikeStations(BikeStations("gare", BikeMode.RETURN, now, stations.take(1))))
    }
}
