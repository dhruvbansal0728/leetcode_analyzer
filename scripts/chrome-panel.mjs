import { setTimeout as delay } from 'node:timers/promises'

export async function until(check, label) {
  for (let i = 0; i < 100; i++) {
    const value = await check()
    if (value) return value
    await delay(50)
  }
  throw Error('Timed out waiting for ' + label)
}

// A side panel is a separate Chrome target, outside Playwright's ordinary tabs.
export async function attach(browser, targetId) {
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: false })
  let seq = 0
  return function send(method, params = {}) {
    const id = ++seq
    return new Promise((resolve, reject) => {
      function receive(event) {
        if (event.sessionId !== sessionId) return
        const msg = JSON.parse(event.message)
        if (msg.id !== id) return
        browser.off('Target.receivedMessageFromTarget', receive)
        if (msg.error) reject(Error(msg.error.message))
        else resolve(msg.result)
      }
      browser.on('Target.receivedMessageFromTarget', receive)
      browser
        .send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) })
        .catch(reject)
    })
  }
}
