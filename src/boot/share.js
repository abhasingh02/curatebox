import { boot } from 'quasar/wrappers'
import { Notify } from 'quasar'

import { isUnlocked } from 'src/router/authGuard'
import { getShareReceiver, setPendingSharedFiles } from 'src/services/shareReceiver'

export default boot(({ router }) => {
  const shareReceiver = getShareReceiver()
  const processedShareIds = new Set()
  let queuedShare = null
  let navigationInProgress = false

  function findSharedUrl(text) {
    const match = text.match(/https?:\/\/[^\s<>"']+/i)
    if (!match) return ''

    const candidate = match[0].replace(/[),.!?;]+$/, '')
    try {
      const url = new URL(candidate)
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : ''
    } catch {
      return ''
    }
  }

  function createTextFile(text, subject) {
    const bytes = new TextEncoder().encode(text)
    let binary = ''
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte)
    })
    return {
      name: `${(subject || 'shared-text').replace(/[\\/]/g, '_')}.txt`,
      mimeType: 'text/plain',
      base64: btoa(binary),
    }
  }

  async function openQueuedShare() {
    if (!queuedShare || !isUnlocked || navigationInProgress) return

    const share = queuedShare
    queuedShare = null
    navigationInProgress = true
    try {
      const files = Array.isArray(share.files) ? share.files : []
      if (files.length > 0) {
        setPendingSharedFiles(files)
        await router.replace('/add')
        return
      }

      const text = typeof share.text === 'string' ? share.text.trim() : ''
      const sharedUrl = findSharedUrl(text)
      if (sharedUrl) {
        const host = new URL(sharedUrl).hostname.toLowerCase().replace(/^www\./, '')
        const isYouTube =
          host === 'youtu.be' ||
          host === 'youtube.com' ||
          host.endsWith('.youtube.com') ||
          host === 'youtube-nocookie.com' ||
          host.endsWith('.youtube-nocookie.com')

        await router.replace({
          path: isYouTube ? '/add-youtube' : '/add-social-link',
          query: {
            url: sharedUrl,
            ...(share.subject ? { title: share.subject } : {}),
          },
        })
        return
      }

      if (text) {
        setPendingSharedFiles([createTextFile(text, share.subject)])
        await router.replace('/add')
      }
    } finally {
      navigationInProgress = false
    }
  }

  function receiveShare(share) {
    if (!share || !share.id) return
    const shareId = String(share.id)
    if (processedShareIds.has(shareId)) return
    processedShareIds.add(shareId)
    queuedShare = share
    void openQueuedShare()
  }

  router.afterEach(() => {
    void openQueuedShare()
  })

  void (async () => {
    try {
      await shareReceiver.addListener('shareReceived', receiveShare)
      await shareReceiver.addListener('shareError', ({ message }) => {
        Notify.create({ type: 'negative', message: message || 'Could not open shared content.' })
      })
      receiveShare(await shareReceiver.getPendingShare())
    } catch (error) {
      Notify.create({
        type: 'negative',
        message: error?.message || 'Could not receive shared content.',
      })
    }
  })()
})
