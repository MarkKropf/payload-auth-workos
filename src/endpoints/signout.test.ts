import type { PayloadRequest } from 'payload'
import { UnsecuredJWT } from 'jose'
import { describe, expect, it, vi } from 'vitest'
import type { AuthPluginConfig } from '../types.js'
import { createAuthEndpoints } from './index.js'

describe('signout with endWorkOsSessionOnSignout', () => {
  const signout = async (userCollection: string) => {
    const find = vi.fn().mockResolvedValue({
      docs: [{ accessToken: new UnsecuredJWT({ sid: 'session_1' }).encode() }],
    })
    const endpoint = createAuthEndpoints({
      name: 'app',
      accountsCollectionSlug: 'member-accounts',
      endWorkOsSessionOnSignout: true,
      usersCollectionSlug: 'members',
    } as AuthPluginConfig).find(({ path }) => path === '/app/auth/signout')!

    const response = await endpoint.handler({
      headers: new Headers({ host: 'example.com' }),
      payload: { collections: { members: { config: { auth: {} } } }, config: {}, find },
      user: { id: 1, collection: userCollection },
    } as unknown as PayloadRequest)
    return { find, location: response.headers.get('location') }
  }

  it('ends the WorkOS session of a user of this collection', async () => {
    const { location } = await signout('members')
    expect(location).toContain('session_id=session_1')
  })

  it('leaves the account with the same ID alone for a user of another collection', async () => {
    const { find, location } = await signout('admins')
    expect(find).not.toHaveBeenCalled()
    expect(location).toBe('http://example.com/')
  })
})
