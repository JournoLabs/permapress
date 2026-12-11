/**
 * The publish harness's gas model for `multiPublish`, priced from calldata alone. No side effects on
 * import, so tests can price calldata without starting the harness.
 */
import { decodeFunctionData, toFunctionSelector, type Address, type Hex } from 'viem'

/** `multiPublish` (0xa1263421) as `encodeMultiPublish` encodes it (@seedprotocol/publish 0.8.3, helpers/abi/publisher.ts). */
export const multiPublishAbi = [
  {
    type: 'function',
    name: 'multiPublish',
    stateMutability: 'payable',
    inputs: [
      {
        name: 'requests',
        type: 'tuple[]',
        components: [
          { name: 'localId', type: 'string' },
          { name: 'seedUid', type: 'bytes32' },
          { name: 'seedSchemaUid', type: 'bytes32' },
          { name: 'versionUid', type: 'bytes32' },
          { name: 'versionSchemaUid', type: 'bytes32' },
          { name: 'seedIsRevocable', type: 'bool' },
          {
            name: 'listOfAttestations',
            type: 'tuple[]',
            components: [
              { name: 'schema', type: 'bytes32' },
              {
                name: 'data',
                type: 'tuple[]',
                components: [
                  { name: 'recipient', type: 'address' },
                  { name: 'expirationTime', type: 'uint64' },
                  { name: 'revocable', type: 'bool' },
                  { name: 'refUID', type: 'bytes32' },
                  { name: 'data', type: 'bytes' },
                  { name: 'value', type: 'uint256' },
                ],
              },
            ],
          },
          {
            name: 'propertiesToUpdate',
            type: 'tuple[]',
            components: [
              { name: 'publishIndex', type: 'uint256' },
              { name: 'propertySchemaUid', type: 'bytes32' },
              { name: 'listElement', type: 'bool' },
              { name: 'elementIndex', type: 'uint256' },
            ],
          },
        ],
      },
    ],
    outputs: [{ type: 'bytes32[]' }],
  },
] as const

/**
 * Gas the stand-in chain charges. A pessimistic stand-in, set so it charges at least the `gasUsed`
 * `live:publish-large` measured on the twin for every part (decision 0309). `PER_ATTESTED_BYTE` is
 * Seed's `GAS_PER_ATTESTED_BYTE` (packages/publish/src/helpers/publishSize.ts). `NEW_PAIR` started as
 * Seed's `GAS_PER_NEW_PAIR`, 350,000; the twin's parts used up to 70,000 more per pair, so it is
 * 430,000. `ATTESTATION` stands for an EAS attest writing a fresh Attestation record (several new
 * storage slots); Seed's local estimate leaves it out, so Seed's RPC fitting has to shorten parts
 * that estimate allows.
 */
export const CHAIN_GAS = {
  BASE: 21_000n,
  PER_CALLDATA_BYTE: 16n,
  NEW_PAIR: 430_000n,
  ATTESTATION: 130_000n,
  PER_ATTESTED_BYTE: 710n,
} as const

export const MULTI_PUBLISH_SELECTOR = toFunctionSelector(
  'multiPublish((string,bytes32,bytes32,bytes32,bytes32,bool,(bytes32,(address,uint64,bool,bytes32,bytes,uint256)[])[],(uint256,bytes32,bool,uint256)[])[])',
)

export type DecodedRequest = {
  localId: string
  seedUid: Hex
  seedSchemaUid: Hex
  versionUid: Hex
  versionSchemaUid: Hex
  listOfAttestations: readonly { schema: Hex; data: readonly { recipient: Address; data: Hex }[] }[]
}

/** The requests of a `multiPublish` call. Throws on any other calldata. */
export function decodeMultiPublish(calldata: Hex): readonly DecodedRequest[] {
  if (calldata.slice(0, 10).toLowerCase() !== MULTI_PUBLISH_SELECTOR) {
    throw new Error(`chainGas: calldata ${calldata.slice(0, 10)} is not multiPublish ${MULTI_PUBLISH_SELECTOR}`)
  }
  const { args } = decodeFunctionData({ abi: multiPublishAbi, data: calldata })
  return args[0] as readonly DecodedRequest[]
}

export const byteLength = (hex: Hex): number => (hex.length - 2) / 2
export const isZero = (uid: Hex): boolean => BigInt(uid) === 0n

/**
 * The stand-in for `eth_estimateGas` on a `multiPublish`: 21,000, plus 16 per calldata byte,
 * `NEW_PAIR` per request that creates a seed or a version (a version created on an existing seed is
 * priced as a whole pair, which overstates it), `ATTESTATION` per property attestation and 710 per
 * byte of attested property data. Reads the calldata only. `attestations` counts property
 * attestations; versions are priced in the pair.
 */
export function chainGas(calldata: Hex): { gas: bigint; seeds: number; attestations: number } {
  const requests = decodeMultiPublish(calldata)
  let seeds = 0
  let pairs = 0
  let attestations = 0
  let attestedBytes = 0
  for (const r of requests) {
    if (isZero(r.seedUid)) seeds++
    if (isZero(r.seedUid) || isZero(r.versionUid)) pairs++
    for (const list of r.listOfAttestations) {
      for (const entry of list.data) {
        attestations++
        attestedBytes += byteLength(entry.data)
      }
    }
  }
  const gas =
    CHAIN_GAS.BASE +
    CHAIN_GAS.PER_CALLDATA_BYTE * BigInt(byteLength(calldata)) +
    CHAIN_GAS.NEW_PAIR * BigInt(pairs) +
    CHAIN_GAS.ATTESTATION * BigInt(attestations) +
    CHAIN_GAS.PER_ATTESTED_BYTE * BigInt(attestedBytes)
  return { gas, seeds, attestations }
}
