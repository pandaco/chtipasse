// Step 0 spike: proves the Kotlin core runs in the Even Hub WebView and measures a cold start.
// Replaced by the real glasses UI once the timings are known.
import {
  CreateStartUpPageContainer,
  TextContainerProperty,
  TextContainerUpgrade,
  waitForEvenAppBridge,
} from '@evenrealities/even_hub_sdk'
import { CoreClient } from './core/client.ts'

const log = document.getElementById('log')!
const say = (line: string) => {
  console.log(line)
  log.textContent += `${line}\n`
}

const bridge = await waitForEvenAppBridge()
const screen = { containerID: 1, containerName: 'main' }

await bridge.createStartUpPageContainer(
  new CreateStartUpPageContainer({
    containerTotalNum: 1,
    textObject: [
      new TextContainerProperty({
        ...screen,
        xPosition: 0,
        yPosition: 0,
        width: 576,
        height: 288,
        borderWidth: 0,
        borderColor: 0,
        paddingLength: 8,
        content: 'Chtipasse\nLoading timetable…',
        isEventCapture: 1,
      }),
    ],
  }),
)

const show = (content: string) =>
  bridge.textContainerUpgrade(
    new TextContainerUpgrade({ ...screen, content: content.slice(0, 1900), contentOffset: 0, contentLength: 0 }),
  )

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`

try {
  const core = new CoreClient()
  const prepared = await core.prepare()
  say(`timetable ready in ${seconds(prepared.elapsedMs)}`)

  const cold = await core.run(['tram', 'croise', 'laroche'])
  say(`first query in ${Math.round(cold.elapsedMs)} ms (exit ${cold.value.exit})`)
  const warm = await core.run(['tram', 'croise', 'laroche'])
  say(`second query in ${Math.round(warm.elapsedMs)} ms`)

  const answer = (warm.value.out || warm.value.err).trim()
  say(answer)
  await show(
    `${answer}\n\n[timetable ${seconds(prepared.elapsedMs)} · query ${Math.round(cold.elapsedMs)} ms · ` +
      `warm ${Math.round(warm.elapsedMs)} ms]`,
  )
} catch (error) {
  say(`failed: ${String(error)}`)
  await show(`Chtipasse\nFailed: ${String(error)}`)
}
