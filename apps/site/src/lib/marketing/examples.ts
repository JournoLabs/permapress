import { shortenHex } from '@permapress/imprint'

const ATTESTATION = '0x8506edd00314272d213a8774ef5d40063fbc806ddee377b93ce72859869404f2'
const ARWEAVE_TX = '9DleYK_zbquXUtNAOXh723lsL7v9OEaTU9BiBneRgiQ'

/**
 * Specimen values shown on the marketing homepage. Keep links real: the attestation is on OP
 * Sepolia whatever chain the host reads, so its explorer link names that chain.
 */
export const EXAMPLE = {
  title: "Humanity's Transition From Capital to Data",
  author: 'Keith Axline',
  published: '14 March 2026',
  publishedIso: '2026-03-14T09:41Z',
  attestation: {
    full: ATTESTATION,
    short: shortenHex(ATTESTATION, 10, 6),
    href: `https://optimism-sepolia.easscan.org/attestation/view/${ATTESTATION}`,
  },
  arweave: {
    full: ARWEAVE_TX,
    short: shortenHex(ARWEAVE_TX, 5, 4),
    href: `https://viewblock.io/arweave/tx/${ARWEAVE_TX}`,
  },
  page: {
    href: 'https://permapress.xyz/re-public-9471af33/humanity-s-transition-from-capital-to-data-8506edd0',
    short: 'permapress.xyz/…/8506edd0',
  },
  signerShort: '0x8f42…3a12',
} as const
