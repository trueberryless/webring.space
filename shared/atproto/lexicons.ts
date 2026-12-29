import { defineLexicons, field, record, space } from 'airspace/lexicon'

export const lexicons = defineLexicons('space.webring', {
  ring: record(
    {
      name: field.text({ max: 100 }),
      description: field.text({ max: 1000 }).optional().describe('What the sites in this ring have in common.'),
      homepage: field.text({ max: 2000, format: 'uri' }).optional().describe('A website about the ring.'),
      icon: field
        .image({ accept: ['image/png', 'image/webp'], max: 1_000_000 })
        .optional()
        .describe('A square picture of the ring, at most 512 by 512 pixels and without metadata. Wins over emblem.'),
      emblem: field
        .object({
          name: field
            .text({ max: 64 })
            .describe('An icon of the webring.space set, as set:id, such as sprite:heart or pixel:music.'),
          color: field
            .enum(['pink', 'yellow', 'cyan', 'green', 'orange', 'violet'])
            .optional()
            .describe('Background of the icon. Without it the color follows from the ring.'),
        })
        .optional()
        .describe('An icon from the webring.space set, shown when the ring has no picture.'),
      directory: field
        .text({ max: 2000, format: 'uri' })
        .optional()
        .describe('A directory that lists this ring, such as https://webring.space. Unlisted rings leave it out.'),
      joinPolicy: field
        .enum(['open', 'approval', 'invite', 'group'])
        .describe(
          'open: every site that joins is listed. approval: a site is listed once the owner accepts it. invite: a private ring whose members the owner invites. group: the ring belongs to an Atmosphere group, and the sites are in its space.webring.group space with the same key.',
        ),
      createdAt: field.datetime(),
      updatedAt: field.datetime().optional(),
    },
    { description: 'A webring: a circle of websites that link to each other.' },
  ),

  site: record(
    {
      ring: field
        .ref('ring')
        .optional()
        .describe(
          'The ring this site joined. Absent inside a private ring or a group ring, where the space is the ring.',
        ),
      url: field.text({ max: 2000, format: 'uri' }),
      title: field.text({ max: 100 }),
      description: field.text({ max: 300 }).optional(),
      createdAt: field.datetime().describe('When the site joined. Sites are ordered by this in the ring.'),
      updatedAt: field.datetime().optional(),
    },
    { description: 'A website that joined a webring. Lives in the repo of the person who owns the website.' },
  ),

  accept: {
    description: 'The ring owner accepting a site into a ring that needs approval.',
    ring: field.ref('ring'),
    site: field.ref('site'),
    createdAt: field.datetime(),
  },

  block: {
    description: 'The ring owner removing an account from a ring. Its sites are no longer listed.',
    ring: field.ref('ring'),
    subject: field.text({ max: 2048, format: 'did' }).describe('DID of the account that is removed.'),
    createdAt: field.datetime(),
  },

  preferences: {
    key: 'self',
    description: 'Settings of the account that follow it to every device.',
    accent: field.text({ max: 9 }).optional().describe('Hex accent color, e.g. #3b82f6.'),
    locale: field.text({ max: 16 }).optional().describe('Language of the interface, e.g. de.'),
    updatedAt: field.datetime(),
  },

  private: space(['ring', 'site'], {
    key: 'tid',
    title: 'webring.space private ring',
    description: 'A webring that only its invited members can see.',
  }),

  group: space(['site'], {
    key: 'tid',
    title: 'webring.space group ring',
    description:
      'The sites of a webring that belongs to an Atmosphere group. Has the record key of the ring as its key.',
  }),

  vault: space(['preferences'], {
    key: 'self',
    title: 'webring.space',
    description: 'Private webring.space settings.',
  }),
})
