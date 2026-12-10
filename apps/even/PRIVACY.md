# Privacy policy — Chtipasse for Even Hub

*Last updated: December 10, 2026. It applies to the Chtipasse app for Even Realities glasses
(`net.pandaco.chtipasse`), published on Even Hub. [Version française](CONFIDENTIALITE.md).*

**In short: Chtipasse collects nothing.** There is no account, no ads, no analytics, no crash
reporting and no Chtipasse server. Everything is computed on your phone.

## What stays on your phone

| Data | Where | Why |
|---|---|---|
| Your favorites (names and questions) | The app's storage inside the Even app | Showing them on your glasses |
| Your settings (language, theme) | The app's storage inside the Even app | Keeping them for next time |
| Network timetables | The phone's memory, while the app runs | Answering quickly |

Chtipasse sends them nowhere. Uninstalling the app from the Even app removes them.

## What the app downloads

Chtipasse only **downloads** public open data. It never sends your questions, your favorites or
your position. These are the only domains it may contact, as declared in its network permission:

| Service | What is downloaded |
|---|---|
| `media.ilevia.fr` (Ilévia open data) | Timetables (GTFS) and V'Lille station status (GBFS) |
| `proxy.transport.data.gouv.fr` (French national access point for transport data) | Live bus and tram departures (GTFS-RT) |

Like any internet connection, these services see your phone's IP address. The transport data is
the same for everyone: downloading it says nothing about your trip.

## Your position (location permission)

- It is only used for **Nearby**, at the moment you open it, to find the stops and V'Lille stations
  around you.
- The search runs **on your phone**. Your position is not stored, not sent to any server and not
  tracked in the background.
- You can refuse it: everything else in the app works normally.

## Children

Chtipasse collects no data, including children's data.

## Open source

Everything written here can be checked: Chtipasse's code is published under the
[GPL-3.0](../../LICENSE) license.

## Contact and changes

For any question, open an issue on the [project's repository](https://github.com/pandaco/chtipasse/issues).
If this policy changes, the date at the top changes too, and the change is visible in the
repository's history.
