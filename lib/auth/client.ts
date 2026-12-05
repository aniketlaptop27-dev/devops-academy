'use client'
import { createAuthClient } from 'better-auth/react'

/** Browser-side auth helpers (sign in / sign up / sign out). No secrets here. */
export const authClient = createAuthClient()
