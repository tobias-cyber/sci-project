import PushNotifications from 'node-pushnotifications'
import fs from 'fs'
import serviceAccount from './cert/service-account.json' with { type: 'json' }

let CERT_PATH = './dist/push/cert/cert.p8'
if (!fs.existsSync(CERT_PATH)) {
  CERT_PATH = './lib/push/cert/cert.p8'
}

const settings = {
  // gcm: {
  //   id: process.env.GCM_KEY,
  // },
  fcm: {
    appName: 'sci-movement',
    serviceAccountKey: {
      projectId: serviceAccount.project_id,
      clientEmail: serviceAccount.client_email,
      privateKey: serviceAccount.private_key,
    },
    credential: null,
  },
  apn: {
    token: {
      key: fs.readFileSync(CERT_PATH),
      keyId: 'AUR4NK22L7',
      teamId: '5KQ3D3FG5H',
    },
    production: process.env.NODE_ENV === 'production',
  },
}

const push = new PushNotifications(settings)

export type PushMessage = {
  title: string
  body: string
}

export const send = ({
  deviceId,
  message,
  action,
}: {
  deviceId: string
  message: PushMessage
  action?: string
}) => {
  // the library passes pushType on to APNs, but its types do not list it
  const body: PushNotifications.Data & { pushType: 'alert' } = {
    title: message.title,
    body: message.body,
    sound: 'default',
    topic: process.env.APN_TOPIC,
    // without apns-push-type, APNs accepts the push but iOS may never show it
    pushType: 'alert',
  }
  if (action) {
    body.action = action
    body.expiry = Math.floor(Date.now() / 1000) + 3600
  }

  return push
    .send([deviceId], body)
    .then((results) => {
      // failed deliveries resolve normally, so they have to be checked here
      for (const result of results) {
        if (result.failure > 0) {
          const reasons = result.message.map((m) => m.errorMsg).join(', ')
          console.error(`Push failed (${result.method}): ${reasons}`)
        }
      }
      return results
    })
    .catch(console.error)
}
