import type { Payload } from 'payload'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { generateUserToken, getPayloadCookies } from './session.js'
import { createWorkOSStrategy } from './strategy.js'

const collection = (slug: string) => ({
  config: { slug, auth: { tokenExpiration: 7200 }, fields: [], flattenedFields: [] },
})

describe('createWorkOSStrategy', () => {
  const findByID = vi.fn()
  const payload = {
    secret: 'test-secret',
    config: { admin: { user: 'admins' }, cookiePrefix: 'payload', csrf: [] },
    collections: { admins: collection('admins'), members: collection('members') },
    findByID,
  } as unknown as Payload

  // Both collections have a user with ID 1
  beforeEach(() => {
    findByID.mockReset()
    findByID.mockImplementation(async ({ collection, id }) => ({
      id,
      email: `${collection}-${id}@example.com`,
    }))
  })

  const tokenFor = async (slug: string) => (await generateUserToken(payload, slug, 1)).token

  // Sends the token in the cookie that `slug` reads
  const authenticate = (slug: string, token: string) =>
    createWorkOSStrategy(slug).authenticate({
      headers: new Headers({ cookie: getPayloadCookies(payload, slug, token)[0].split(';')[0] }),
      payload,
    })

  it.each(['admins', 'members'])('accepts a token issued for %s', async (slug) => {
    const { user } = await authenticate(slug, await tokenFor(slug))
    expect(user).toMatchObject({ id: 1, collection: slug, email: `${slug}-1@example.com` })
  })

  it.each([
    ['members', 'admins'],
    ['admins', 'members'],
  ])('rejects a token issued for %s when used for %s', async (issuedFor, usedFor) => {
    const token = await tokenFor(issuedFor)
    expect(await authenticate(usedFor, token)).toEqual({ user: null })
  })
})
