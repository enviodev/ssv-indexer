# SSV Network Indexer (HyperIndex)

A 1:1 port of the [SSV Network subgraph](../ssv-subgraph) to [Envio HyperIndex](https://docs.envio.dev).
It indexes the SSV Network contract and reproduces the original subgraph's entities and
handler logic exactly.

- **Contract:** `0xDD9BC35aE942eF0cFa76930954a156B3fF30a4E1`
- **Chain:** Ethereum mainnet (chain id 1)
- **Start block:** `17507480`
- **Events indexed:** 44 (see `config.yaml`)

## Commands

```bash
pnpm codegen   # generate types from config.yaml + schema.graphql
pnpm dev       # run the indexer locally (GraphQL playground at http://localhost:8080, password `testing`)
pnpm test      # run the Vitest test suite
```

Run `pnpm codegen` after any change to `config.yaml` or `schema.graphql`.

## Prerequisites

- [Node.js v22+ (v24 recommended)](https://nodejs.org/en/download/current)
- [pnpm v8+](https://pnpm.io/installation)
- [Docker](https://www.docker.com/products/docker-desktop/) or [Podman](https://podman.io/)

## Schema deviations forced by HyperIndex

The schema is a faithful port of `ssv-subgraph/schema.graphql`, with a few unavoidable
differences (documented in the header of `schema.graphql`):

- **`id` fields are `ID!`.** Bytes ids are stored as lowercase hex strings, matching how the
  subgraph serializes Bytes ids.
- **Direct entity-reference arrays are not supported.** `Validator.operators` and
  `Operator.whitelisted` store entity IDs as `[String!]!` instead of `[Entity!]!`.
- **`@derivedFrom` on an array field is not supported.** `Operator.validators` was dropped;
  query `Validator` by `operators` array containment instead.

## Project layout

- `config.yaml` — chain, contract address, start block, event signatures, and
  `field_selection` (transaction `hash` + `from`).
- `schema.graphql` — entity definitions.
- `src/handlers/` — one file per handler group; each registers `indexer.onEvent(...)` handlers.
- `src/helpers.ts` — shared constants, id builders, and load-or-create helpers ported from the
  subgraph's `helpers/`.
