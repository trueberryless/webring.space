const ENTRY_RE = /(did:[a-z]+:[a-zA-Z0-9._:%-]+)(?:\/(?:space\.webring\.ring\/)?([a-zA-Z0-9._:~-]+))?\/?$/

export interface Hidden {
  account: (did: string) => boolean
  ring: (did: string, rkey: string) => boolean
}

export function parseHidden(list: string): Hidden {
  const entries = new Set<string>()
  for (const entry of list.split(/[\s,]+/).filter(Boolean)) {
    const [, did, rkey] = ENTRY_RE.exec(entry) ?? []
    if (did) entries.add(rkey ? `${did}/${rkey}` : did)
    else console.warn(`[webring] \`NUXT_HIDDEN\` has an entry without a DID: \`${entry}\`.`)
  }
  const account = (did: string) => entries.has(did)
  return { account, ring: (did, rkey) => account(did) || entries.has(`${did}/${rkey}`) }
}
