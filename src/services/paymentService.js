import axios from 'axios'
import { getSessionToken } from 'src/services/accountService'

const API_URL = import.meta.env.VITE_AWS_API_URL
const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID
const APP_ID = 'curatebox'
const PRODUCT_ID = 'cloud-upload'
const RAZORPAY_SCRIPT_ID = 'razorpay-checkout-script'

function getApiUrl(path) {
  if (!API_URL) {
    throw new Error('Payment services are not configured.')
  }
  return `${API_URL.replace(/\/$/, '')}${path}`
}

function loadRazorpay() {
  if (window.Razorpay) {
    return Promise.resolve()
  }

  return new Promise((resolve, reject) => {
    let script = document.getElementById(RAZORPAY_SCRIPT_ID)
    if (!script) {
      script = document.createElement('script')
      script.id = RAZORPAY_SCRIPT_ID
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.async = true
      document.head.appendChild(script)
    }

    script.addEventListener('load', resolve, { once: true })
    script.addEventListener(
      'error',
      () => reject(new Error('Unable to load Razorpay checkout.')),
      { once: true },
    )
  })
}

export async function startCloudUploadCheckout(user, onResult, onFailure) {
  if (!RAZORPAY_KEY_ID) {
    throw new Error('Razorpay checkout is not configured.')
  }

  const { data: order } = await axios.post(getApiUrl('/create-order'), {
    userId: user.userId,
    email: user.email,
    name: user.name,
    appId: APP_ID,
    appName: 'CurateBox',
    productId: PRODUCT_ID,
    productType: 'subscription',
  }, {
    headers: { Authorization: `Bearer ${getSessionToken()}` },
  })

  if (!order?.id || !Number.isInteger(order.amount) || !order.currency) {
    throw new Error('The payment service returned an invalid order.')
  }

  await loadRazorpay()
  if (!window.Razorpay) {
    throw new Error('Razorpay checkout did not initialize.')
  }

  let finished = false
  function failOnce(error) {
    if (finished) return
    finished = true
    onFailure(error instanceof Error ? error : new Error('Payment cancelled.'))
  }

  const checkout = new window.Razorpay({
    key: RAZORPAY_KEY_ID,
    order_id: order.id,
    amount: order.amount,
    currency: order.currency,
    name: 'CurateBox',
    description: 'Cloud upload subscription',
    prefill: { name: user.name, email: user.email },
    notes: {
      appId: APP_ID,
      appName: 'CurateBox',
      productId: PRODUCT_ID,
      productType: 'subscription',
      userId: user.userId,
      email: user.email,
    },
    modal: { ondismiss: failOnce },
    handler: async (payment) => {
      try {
        const { data } = await axios.post(getApiUrl('/verify-payment'), {
          ...payment,
          userId: user.userId,
          email: user.email,
          name: user.name,
          appId: APP_ID,
          appName: 'CurateBox',
          productId: PRODUCT_ID,
          productType: 'subscription',
        }, {
          headers: { Authorization: `Bearer ${getSessionToken()}` },
        })

        if (data?.success !== true) {
          throw new Error('The payment could not be verified.')
        }
        finished = true
        onResult()
      } catch (error) {
        failOnce(error)
      }
    },
  })

  checkout.on('payment.failed', (event) => {
    failOnce(new Error(event?.error?.description || 'Razorpay payment failed.'))
  })
  checkout.open()
}
