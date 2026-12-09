package fr.chtipasse.adapters.gtfs

/**
 * Lecture CSV (RFC 4180, comme les fichiers GTFS) : guillemets doublés, champs sur plusieurs
 * lignes, BOM et fins de ligne \r\n tolérés. Chaque ligne devient une table colonne → valeur ;
 * une colonne absente de la ligne vaut "".
 *
 * `stop_times.txt` compte plus d'un million de lignes : chaque ligne est une vue sur ses champs
 * (l'en-tête est indexé une seule fois), et une ligne sans guillemets est découpée sans analyse
 * caractère par caractère. Sur Node et dans le navigateur, l'ancienne table par ligne passait près
 * de la moitié du temps d'indexation dans le ramasse-miettes.
 */
internal fun csvRows(lines: Sequence<String>): Sequence<Map<String, String>> = Sequence { CsvIterator(lines.iterator()) }

private class CsvIterator(private val lines: Iterator<String>) : Iterator<Map<String, String>> {
    private var columns: Map<String, Int>? = null
    private var next: Map<String, String>? = null

    override fun hasNext(): Boolean {
        while (next == null && lines.hasNext()) next = parse(lines.next())
        return next != null
    }

    override fun next(): Map<String, String> {
        if (!hasNext()) throw NoSuchElementException()
        return next!!.also { next = null }
    }

    /** Ligne de données, ou null pour l'en-tête et les lignes vides */
    private fun parse(first: String): Map<String, String>? {
        val line = if (columns == null) first.removePrefix("﻿") else first
        val fields = if (line.indexOf('"') < 0) splitPlain(line) else splitQuoted(line)
        if (fields.size == 1 && fields[0].isEmpty()) return null // ligne vide
        val header = columns
        if (header == null) {
            // Comme associate : pour une colonne en double, la dernière l'emporte
            columns = HashMap<String, Int>().also { index -> fields.forEachIndexed { i, name -> index[name] = i } }
            return null
        }
        return CsvRow(header, fields)
    }

    /** Champs d'une ligne sans guillemets : découpage aux virgules, \r final ignoré */
    private fun splitPlain(line: String): List<String> {
        val end = if (line.endsWith('\r')) line.length - 1 else line.length
        val fields = ArrayList<String>()
        var start = 0
        while (true) {
            val comma = line.indexOf(',', start)
            if (comma < 0 || comma >= end) {
                fields += line.substring(start, end)
                return fields
            }
            fields += line.substring(start, comma)
            start = comma + 1
        }
    }

    /** Champs d'une ligne avec guillemets, qui peut se poursuivre sur les lignes suivantes */
    private fun splitQuoted(first: String): List<String> {
        var line = first
        val fields = ArrayList<String>()
        val field = StringBuilder()
        var quoted = false
        var i = 0
        while (true) {
            if (i >= line.length) {
                // Fin de ligne dans un champ entre guillemets : le champ continue sur la ligne suivante
                if (quoted && lines.hasNext()) {
                    field.append('\n')
                    line = lines.next()
                    i = 0
                    continue
                }
                break
            }
            val c = line[i]
            when {
                quoted && c == '"' && line.getOrNull(i + 1) == '"' -> field.append('"').also { i++ }
                c == '"' -> quoted = !quoted
                !quoted && c == ',' -> fields += field.toString().also { field.clear() }
                !quoted && c == '\r' && i == line.length - 1 -> Unit
                else -> field.append(c)
            }
            i++
        }
        fields += field.toString()
        return fields
    }
}

/** Ligne CSV vue comme une table colonne → valeur, sans copie de ses champs */
private class CsvRow(private val columns: Map<String, Int>, private val fields: List<String>) : AbstractMap<String, String>() {
    override val size: Int get() = columns.size

    override fun containsKey(key: String): Boolean = columns.containsKey(key)

    override fun get(key: String): String? = columns[key]?.let { fields.getOrElse(it) { "" } }

    override val entries: Set<Map.Entry<String, String>>
        get() = columns.entries.mapTo(LinkedHashSet()) { (name, i) -> Entry(name, fields.getOrElse(i) { "" }) }

    private class Entry(override val key: String, override val value: String) : Map.Entry<String, String> {
        override fun equals(other: Any?): Boolean = other is Map.Entry<*, *> && other.key == key && other.value == value

        override fun hashCode(): Int = key.hashCode() xor value.hashCode()
    }
}
