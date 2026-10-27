import { boot } from 'quasar/wrappers'
import { Notify } from 'quasar'
import { Capacitor } from '@capacitor/core'

import { isUnlocked } from 'src/router/authGuard'
import {
  consumePwaSharedPayload,
  getShareReceiver,
  setPendingSharedFiles,
} from 'src/services/shareReceiver'

export default boot(({ router }) => {
  const processedShareIds = new Set()
  const queuedShares = []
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
    if (queuedShares.length === 0 || !isUnlocked || navigationInProgress) return

    const share = queuedShares.shift()
    navigationInProgress = true
    try {
      const files = Array.isArray(share.files) ? share.files : []
      if (files.length > 0) {
        setPendingSharedFiles(files)
        await router.replace({ path: '/add', query: { shared: String(share.id) } })
        return
      }

      const text =
        typeof share.url === 'string' && share.url.trim()
          ? share.url.trim()
          : typeof share.text === 'string'
            ? share.text.trim()
            : ''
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
            shared: String(share.id),
            ...((share.subject || share.title)
              ? { title: share.subject || share.title }
              : {}),
          },
        })
        return
      }

      if (text) {
        setPendingSharedFiles([createTextFile(text, share.subject)])
        await router.replace({ path: '/add', query: { shared: String(share.id) } })
      }
    } catch (error) {
      Notify.create({
        type: 'negative',
        message: error?.message || 'Could not open shared content.',
      })
    } finally {
      navigationInProgress = false
      if (queuedShares.length > 0) {
        void openQueuedShare()
      }
    }
  }

  function receiveShare(share) {
    if (!share || !share.id) return
    const shareId = String(share.id)
    if (processedShareIds.has(shareId)) return
    processedShareIds.add(shareId)
    queuedShares.push(share)
    void openQueuedShare()
  }

  router.afterEach(() => {
    void openQueuedShare()
  })

  function receivePwaShareFromLaunch() {
    const query = new URLSearchParams(window.location.search)
    const shareId = query.get('share-target')
    if (!shareId) return

    window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`)
    if (shareId === '1') {
      receiveShare({
        id: `web-${Date.now()}`,
        title: query.get('title') || '',
        text: query.get('text') || '',
        url: query.get('url') || '',
        files: [],
      })
      return
    }

    void consumePwaSharedPayload(shareId)
      .then((share) => {
        if (share) receiveShare(share)
      })
      .catch((error) => {
        Notify.create({
          type: 'negative',
          message: error?.message || 'Could not read the shared content.',
        })
      })
  }

  receivePwaShareFromLaunch()

  if (Capacitor.isNativePlatform()) {
    const shareReceiver = getShareReceiver()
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
  }
})
