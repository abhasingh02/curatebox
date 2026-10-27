if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(process.env.SERVICE_WORKER_FILE)
      .catch((error) => console.error('Could not register the app service worker:', error))
  })
}
