package fr.chtipasse.adapters

import org.khronos.webgl.ArrayBuffer
import org.khronos.webgl.Int8Array
import org.khronos.webgl.Uint8Array

// Une seule cible JS, deux environnements, détectés à l'exécution (voir ADR 0003) :
//  - Node (serveur MCP) : fichiers par les appels *Sync de node:fs, réseau par un processus node enfant
//    attendu (execFileSync), décompression par node:zlib. Les modules sont obtenus par
//    process.getBuiltinModule plutôt qu'importés, pour que le module reste chargeable par un navigateur.
//  - Navigateur (appli lunettes, dans un Web Worker) : réseau par XMLHttpRequest synchrone (permis dans
//    un worker), fichiers en mémoire (la page est rechargée à chaque passage en arrière-plan),
//    décompression par fflate.
// Les ports restent synchrones partout (ADR 0002).

/** Process Node, ou null hors de Node */
private val nodeProcess: dynamic = js("typeof process !== 'undefined' && process.getBuiltinModule ? process : null")

private val isNode: Boolean = nodeProcess != null

private fun builtin(name: String): dynamic = nodeProcess.getBuiltinModule(name)

private val Fs: dynamic by lazy { builtin("node:fs") }
private val Os: dynamic by lazy { builtin("node:os") }
private val Zlib: dynamic by lazy { builtin("node:zlib") }
private val ChildProcess: dynamic by lazy { builtin("node:child_process") }
private val NodeBuffer: dynamic by lazy { builtin("node:buffer").Buffer }

@JsModule("fflate")
@JsNonModule
private external object Fflate {
    /** Deflate brut, dans le tampon [options].out s'il est fourni */
    fun inflateSync(data: Uint8Array, options: dynamic = definedExternally): Uint8Array
}

/** Octets d'un Buffer Node ou d'un Uint8Array, sans copie */
private fun bytesOf(view: dynamic): ByteArray =
    Int8Array(view.buffer as ArrayBuffer, view.byteOffset as Int, view.length as Int).unsafeCast<ByteArray>()

/** Buffer Node sur des octets Kotlin, sans copie */
private fun bufferOf(bytes: ByteArray): dynamic {
    val array = bytes.unsafeCast<Int8Array>()
    return NodeBuffer.from(array.buffer, array.byteOffset, array.length)
}

/** Uint8Array sur des octets Kotlin, sans copie */
private fun uint8Of(bytes: ByteArray): Uint8Array {
    val array = bytes.unsafeCast<Int8Array>()
    return Uint8Array(array.buffer, array.byteOffset, array.length)
}

/** Téléchargement par un node enfant : sortie standard = contenu, code ≠ 0 = échec */
private const val DOWNLOAD_SCRIPT = """
const response = await fetch(process.argv[1], { signal: AbortSignal.timeout(30000) });
if (!response.ok) process.exit(2);
process.stdout.write(Buffer.from(await response.arrayBuffer()));
"""

actual fun fetch(url: String): ByteArray? = try {
    when {
        url.startsWith("file:") -> {
            val path = decodeURIComponent(url.removePrefix("file://").removePrefix("file:"))
            if (LocalFiles.isFile(path)) readBytes(path) else null
        }
        url.startsWith("http://") || url.startsWith("https://") -> if (isNode) nodeDownload(url) else browserDownload(url)
        else -> null
    }
} catch (_: Throwable) {
    null
}

/**
 * Comme [fetch], mais dans le navigateur la réponse est abandonnée après [timeoutMs] : pour les flux
 * dont on peut se passer (temps réel, V'Lille), mieux vaut répondre sans eux que faire attendre
 */
fun fetchWithin(url: String, timeoutMs: Int): ByteArray? =
    if (isNode || !(url.startsWith("http://") || url.startsWith("https://"))) {
        fetch(url)
    } else {
        try {
            browserDownload(url, timeoutMs)
        } catch (_: Throwable) {
            null
        }
    }

private fun nodeDownload(url: String): ByteArray = bytesOf(
    ChildProcess.execFileSync(
        nodeProcess.execPath as String,
        arrayOf("--input-type=module", "-e", DOWNLOAD_SCRIPT, url),
        js("({ stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1024 * 1024 * 1024 })"),
    ),
)

/** XMLHttpRequest synchrone : seul un Web Worker y accepte une réponse binaire et un délai */
private fun browserDownload(url: String, timeoutMs: Int = 30_000): ByteArray? {
    val request: dynamic = js("new XMLHttpRequest()")
    request.open("GET", url, false)
    request.responseType = "arraybuffer"
    request.timeout = timeoutMs
    request.send()
    val status = request.status as Int
    if (status !in 200..299) return null
    return Int8Array(request.response as ArrayBuffer).unsafeCast<ByteArray>()
}

private external fun decodeURIComponent(text: String): String

internal actual val LocalFiles: LocalFileSystem = if (isNode) NodeFiles else MemoryFiles()

/** Contenu d'un fichier local, en octets (pour fetch("file:…")) */
private fun readBytes(path: String): ByteArray? = when (val files = LocalFiles) {
    is MemoryFiles -> files.bytes(path)
    else -> bytesOf(Fs.readFileSync(path))
}

/**
 * Lignes d'un texte, comme BufferedReader : fins de ligne \n, \r\n ou \r, et pas de ligne vide après
 * le dernier saut de ligne. Découpage par indexOf : lineSequence est très lent sur les 57 Mo des horaires.
 */
private fun linesOf(text: String): Sequence<String> {
    if (text.isEmpty()) return emptySequence()
    val body = when {
        text.endsWith("\r\n") -> text.dropLast(2)
        text.endsWith("\n") || text.endsWith("\r") -> text.dropLast(1)
        else -> text
    }
    return Sequence {
        object : Iterator<String> {
            private var position = 0
            private var done = false
            private val pending = ArrayDeque<String>()

            override fun hasNext(): Boolean = pending.isNotEmpty() || !done

            override fun next(): String {
                if (pending.isNotEmpty()) return pending.removeFirst()
                if (done) throw NoSuchElementException()
                val newline = body.indexOf('\n', position)
                val end = if (newline < 0) body.length else newline
                var line = body.substring(position, end)
                if (newline < 0) done = true else position = newline + 1
                if (line.endsWith('\r')) line = line.dropLast(1)
                // \r seul comme fin de ligne : rare, découpé à part
                if (line.indexOf('\r') >= 0) {
                    val parts = line.split('\r')
                    pending.addAll(parts.drop(1))
                    return parts.first()
                }
                return line
            }
        }
    }
}

private object NodeFiles : LocalFileSystem {
    override fun systemTemporaryDirectory(): String = (Os.tmpdir() as String).trimEnd('/')

    private fun stat(path: String): dynamic = Fs.statSync(path, js("({ throwIfNoEntry: false })"))

    override fun isFile(path: String): Boolean = stat(path)?.isFile() == true

    override fun exists(path: String): Boolean = Fs.existsSync(path) as Boolean

    override fun lastModified(path: String): Long? {
        val stat = stat(path) ?: return null
        return (stat.mtimeMs as Double).toLong()
    }

    override fun touch(path: String, millis: Long) {
        Fs.writeFileSync(path, "")
        val seconds = millis / 1000.0
        Fs.utimesSync(path, seconds, seconds)
    }

    override fun mkdirs(path: String) {
        Fs.mkdirSync(path, js("({ recursive: true })"))
    }

    override fun createTempDirectory(parent: String, prefix: String): String = Fs.mkdtempSync("$parent/$prefix") as String

    override fun rename(from: String, to: String): Boolean = try {
        Fs.renameSync(from, to)
        true
    } catch (_: Throwable) {
        false
    }

    override fun deleteRecursively(path: String) {
        Fs.rmSync(path, js("({ recursive: true, force: true })"))
    }

    override fun readText(path: String): String? = if (isFile(path)) Fs.readFileSync(path, "utf8") as String else null

    override fun writeBytes(path: String, bytes: ByteArray) {
        Fs.writeFileSync(path, bufferOf(bytes))
    }

    override fun <T> useLines(path: String, block: (Sequence<String>) -> T): T? = readText(path)?.let { block(linesOf(it)) }

    override fun openWriter(path: String): TextWriter {
        val fd = Fs.openSync(path, "w") as Int
        val pending = StringBuilder()
        return object : TextWriter {
            // Écritures regroupées : l'index du GTFS complet compte des millions de petites lignes
            override fun write(text: String) {
                pending.append(text)
                if (pending.length >= 1 shl 16) flush()
            }

            override fun close() {
                flush()
                Fs.closeSync(fd)
            }

            private fun flush() {
                Fs.writeSync(fd, pending.toString())
                pending.clear()
            }
        }
    }
}

/**
 * Système de fichiers en mémoire du navigateur : le cache GTFS y vit le temps de la page. Un fichier
 * est gardé soit en octets (zip téléchargé), soit en texte (index écrit ligne à ligne).
 */
private class MemoryFiles : LocalFileSystem {
    private class Entry(val bytes: ByteArray?, val text: String?, val modified: Long)

    private val files = HashMap<String, Entry>()
    private val directories = HashSet<String>(listOf("/", "/tmp"))
    private var tempCounter = 0

    private fun now(): Long = (js("Date.now()") as Double).toLong()

    private fun normalize(path: String): String = path.trimEnd('/').ifEmpty { "/" }

    private fun isUnder(path: String, root: String): Boolean = path == root || path.startsWith("$root/")

    fun bytes(path: String): ByteArray? {
        val entry = files[normalize(path)] ?: return null
        return entry.bytes ?: entry.text?.encodeToByteArray()
    }

    override fun systemTemporaryDirectory(): String = "/tmp"

    override fun isFile(path: String): Boolean = files.containsKey(normalize(path))

    override fun exists(path: String): Boolean = normalize(path).let { files.containsKey(it) || it in directories }

    override fun lastModified(path: String): Long? = files[normalize(path)]?.modified

    override fun touch(path: String, millis: Long) {
        files[normalize(path)] = Entry(ByteArray(0), null, millis)
    }

    override fun mkdirs(path: String) {
        var current = normalize(path)
        while (current.isNotEmpty() && current != "/") {
            directories += current
            current = current.substringBeforeLast('/', "")
        }
    }

    override fun createTempDirectory(parent: String, prefix: String): String {
        val path = "${normalize(parent)}/$prefix${++tempCounter}"
        mkdirs(path)
        return path
    }

    override fun rename(from: String, to: String): Boolean {
        val source = normalize(from)
        val target = normalize(to)
        val movedFiles = files.keys.filter { isUnder(it, source) }
        val movedDirectories = directories.filter { isUnder(it, source) }
        if (movedFiles.isEmpty() && movedDirectories.isEmpty()) return false
        deleteRecursively(target)
        for (key in movedFiles) files[target + key.removePrefix(source)] = files.remove(key)!!
        for (directory in movedDirectories) {
            directories -= directory
            directories += target + directory.removePrefix(source)
        }
        return true
    }

    override fun deleteRecursively(path: String) {
        val root = normalize(path)
        files.keys.filter { isUnder(it, root) }.forEach { files.remove(it) }
        directories.removeAll { isUnder(it, root) }
    }

    override fun readText(path: String): String? {
        val entry = files[normalize(path)] ?: return null
        return entry.text ?: entry.bytes?.let(::decodeUtf8)
    }

    override fun writeBytes(path: String, bytes: ByteArray) {
        files[normalize(path)] = Entry(bytes, null, now())
    }

    override fun <T> useLines(path: String, block: (Sequence<String>) -> T): T? = readText(path)?.let { block(linesOf(it)) }

    override fun openWriter(path: String): TextWriter {
        val key = normalize(path)
        val content = StringBuilder()
        return object : TextWriter {
            override fun write(text: String) {
                content.append(text)
            }

            override fun close() {
                files[key] = Entry(null, content.toString(), now())
            }
        }
    }
}

/** UTF-8 décodé par le TextDecoder natif : decodeToString le fait en Kotlin, bien plus lentement */
private fun decodeUtf8(bytes: ByteArray): String = js("new TextDecoder()").decode(uint8Of(bytes)) as String

internal actual fun inflateRaw(data: ByteArray, size: Int): ByteArray {
    val out = if (isNode) {
        bytesOf(Zlib.inflateRawSync(bufferOf(data)))
    } else {
        val options: dynamic = js("({})")
        options.out = Uint8Array(size)
        bytesOf(Fflate.inflateSync(uint8Of(data), options))
    }
    check(out.size == size) { "archive tronquée" }
    return out
}
