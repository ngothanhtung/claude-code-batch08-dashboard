import "server-only"

import { cert, getApp, getApps, initializeApp } from "firebase-admin/app"
import { getAuth } from "firebase-admin/auth"
import { getFirestore } from "firebase-admin/firestore"

const ADMIN_APP_NAME = "admin"

/**
 * Initialized lazily so a missing key only fails the request that needs it,
 * not the build. Reused across hot reloads.
 */
function getAdminApp() {
  if (getApps().some((app) => app.name === ADMIN_APP_NAME)) {
    return getApp(ADMIN_APP_NAME)
  }

  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  const clientEmail = process.env.PRIVATE_FIREBASE_ADMIN_SDK_CLIENT_EMAIL
  // `.env` files often keep the PEM on one line with literal "\n".
  const privateKey = process.env.PRIVATE_FIREBASE_ADMIN_SDK_PRIVATE_KEY?.replace(
    /\\n/g,
    "\n"
  )
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      "Firebase Admin SDK is not configured. Set NEXT_PUBLIC_FIREBASE_PROJECT_ID, PRIVATE_FIREBASE_ADMIN_SDK_CLIENT_EMAIL and PRIVATE_FIREBASE_ADMIN_SDK_PRIVATE_KEY."
    )
  }

  return initializeApp(
    { credential: cert({ projectId, clientEmail, privateKey }), projectId },
    ADMIN_APP_NAME
  )
}

export function getAdminAuth() {
  return getAuth(getAdminApp())
}

export function getAdminDb() {
  return getFirestore(getAdminApp())
}
