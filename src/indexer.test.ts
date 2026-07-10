import { describe, it } from "vitest";
import { createTestIndexer } from "envio";

describe("SSV indexer", () => {
  it("processes the first mainnet blocks with SSVNetwork events", { timeout: 120_000 }, async (t) => {
    const indexer = createTestIndexer();

    t.expect(
      await indexer.process({ chains: { 1: {} } }),
      "First block with an SSVNetwork event",
    ).toMatchInlineSnapshot(`
      {
        "changes": [
          {
            "DAOValues": {
              "sets": [
                {
                  "accEthPerShare": 0n,
                  "declareOperatorFeePeriod": 0n,
                  "effectiveBalanceETH": 0n,
                  "executeOperatorFeePeriod": 0n,
                  "id": "0xdd9bc35ae942ef0cfa76930954a156b3ff30a4e1",
                  "lastUpdateBlockNumber": 17507688n,
                  "lastUpdateBlockTimestamp": 1687103747n,
                  "lastUpdateTransactionHash": "0x2779488fd3d0582ff1cd340095fe9eefe2a09b180163714f783b1d3c61192ced",
                  "latestMerkleRoot": "0x",
                  "liquidationThreshold": 0n,
                  "liquidationThresholdSSV": 214800n,
                  "minimumLiquidationCollateral": 0n,
                  "minimumLiquidationCollateralSSV": 1000000000000000000n,
                  "networkFee": 0n,
                  "networkFeeIndex": 0n,
                  "networkFeeIndexBlockNumber": 0n,
                  "networkFeeIndexBlockNumberSSV": 17507688n,
                  "networkFeeIndexSSV": 0n,
                  "networkFeeSSV": 382600000000n,
                  "newFeesWei": 0n,
                  "operatorFeeIncreaseLimit": 0n,
                  "operatorMaximumFee": 0n,
                  "operatorMaximumFeeSSV": 0n,
                  "operatorsAdded": 0n,
                  "operatorsRemoved": 0n,
                  "quorum": 0,
                  "totalAccounts": 0n,
                  "totalEffectiveBalance": 0n,
                  "totalOperators": 0n,
                  "totalValidators": 0n,
                  "updateType": "NETWORK_FEE",
                  "validatorsAdded": 0n,
                  "validatorsPerOperatorLimit": 3000n,
                  "validatorsRemoved": 0n,
                  "version": "v1.2.0",
                },
              ],
            },
            "NetworkFeeUpdated": {
              "sets": [
                {
                  "blockNumber": 17507688n,
                  "blockTimestamp": 1687103747n,
                  "id": "0x2779488fd3d0582ff1cd340095fe9eefe2a09b180163714f783b1d3c61192ced-00179",
                  "newFee": 382600000000n,
                  "oldFee": 0n,
                  "transactionHash": "0x2779488fd3d0582ff1cd340095fe9eefe2a09b180163714f783b1d3c61192ced",
                },
              ],
            },
            "block": 17507688,
            "chainId": 1,
            "eventsProcessed": 1,
          },
        ],
      }
    `);

    t.expect(
      await indexer.process({ chains: { 1: {} } }),
      "Second block with an SSVNetwork event",
    ).toMatchInlineSnapshot(`
      {
        "changes": [
          {
            "Account": {
              "sets": [
                {
                  "effectiveBalance": 0n,
                  "feeRecipient": "0x3187a42658417a4d60866163a4534ce00d40c0c8",
                  "id": "0x3187a42658417a4d60866163a4534ce00d40c0c8",
                  "nonce": 0n,
                  "stakedAmount": 0n,
                  "unstakePendingAmount": 0n,
                  "validatorCount": 0n,
                },
              ],
            },
            "DAOValues": {
              "sets": [
                {
                  "accEthPerShare": 0n,
                  "declareOperatorFeePeriod": 0n,
                  "effectiveBalanceETH": 0n,
                  "executeOperatorFeePeriod": 0n,
                  "id": "0xdd9bc35ae942ef0cfa76930954a156b3ff30a4e1",
                  "lastUpdateBlockNumber": 17507688n,
                  "lastUpdateBlockTimestamp": 1687103747n,
                  "lastUpdateTransactionHash": "0x2779488fd3d0582ff1cd340095fe9eefe2a09b180163714f783b1d3c61192ced",
                  "latestMerkleRoot": "0x",
                  "liquidationThreshold": 0n,
                  "liquidationThresholdSSV": 214800n,
                  "minimumLiquidationCollateral": 0n,
                  "minimumLiquidationCollateralSSV": 1000000000000000000n,
                  "networkFee": 0n,
                  "networkFeeIndex": 0n,
                  "networkFeeIndexBlockNumber": 0n,
                  "networkFeeIndexBlockNumberSSV": 17507688n,
                  "networkFeeIndexSSV": 0n,
                  "networkFeeSSV": 382600000000n,
                  "newFeesWei": 0n,
                  "operatorFeeIncreaseLimit": 0n,
                  "operatorMaximumFee": 0n,
                  "operatorMaximumFeeSSV": 0n,
                  "operatorsAdded": 1n,
                  "operatorsRemoved": 0n,
                  "quorum": 0,
                  "totalAccounts": 1n,
                  "totalEffectiveBalance": 0n,
                  "totalOperators": 1n,
                  "totalValidators": 0n,
                  "updateType": "OPERATOR_ADDED",
                  "validatorsAdded": 0n,
                  "validatorsPerOperatorLimit": 3000n,
                  "validatorsRemoved": 0n,
                  "version": "v1.2.0",
                },
              ],
            },
            "Operator": {
              "sets": [
                {
                  "declaredFee": 0n,
                  "declaredSSVFee": 0n,
                  "fee": 1778800000n,
                  "feeIndex": 0n,
                  "feeIndexBlockNumber": 0n,
                  "feeIndexBlockNumberSSV": 17507918n,
                  "feeIndexSSV": 0n,
                  "feeSSV": 382640000000n,
                  "id": "1",
                  "isPrivate": false,
                  "lastUpdateBlockNumber": 17507918n,
                  "lastUpdateBlockTimestamp": 1687106519n,
                  "lastUpdateTransactionHash": "0x227713e04312380328c679b027e8e46fde000969b41db07eaef112832098a287",
                  "operatorId": 1n,
                  "owner_id": "0x3187a42658417a4d60866163a4534ce00d40c0c8",
                  "publicKey": "0x000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000002644c5330744c5331435255644a54694253553045675546564354456c4449457446575330744c533074436b314a53554a4a616b464f516d64726357687261556335647a424351564646526b464254304e425554684254556c4a516b4e6e53304e4255555642655670474e5552324d325577536b457a5432355453477779516d4d4b4e474678626d70555457467255584e5a536b5935654535354d32314356545a53516c64316432785664316449656c4a47575546766230466c524552334e6c59784c33685251304a4661574a77544778315256644c54676f784e6d527063553545566d593556455a6e646d5a6c4d324e486333704e63445a435545303462576842646b78306330314463486c5865445a745445637a566d307a5656524e4b33685264554a7756465a7364484e4e436b563665555a455a7a4e57546c70684f5739685a6b7377626b565952485669646c4249626b4a436457686c5557354c5a54686f556b4a6e52556f30656d49725633646e636a46724d335979576d6b77544574574e55514b59576433633251784b32354c62316772566b746a596d4a465646424564475250563141765a6c70584d3364424d47703352317053646b68774e533878556a426d5a7939314e303142556b314b546b52575646597851776f30566c683165484a6b62485a5751324a695331706e5755497a5931524f53454d7a5a6b566c646974304e46564565464a75517a645563554e3057465a53596e705a5130303157485653655546526133426959553077436a6c525355524255554643436930744c5330745255354549464a545153425156554a4d53554d675330565a4c5330744c53304b00000000000000000000000000000000000000000000000000000000",
                  "removed": false,
                  "totalEffectiveBalance": 0n,
                  "totalWithdrawn": 0n,
                  "totalWithdrawnSSV": 0n,
                  "validatorCount": 0n,
                  "whitelisted": [],
                  "whitelistedContract": "0x0000000000000000000000000000000000000000",
                },
              ],
            },
            "OperatorAdded": {
              "sets": [
                {
                  "blockNumber": 17507918n,
                  "blockTimestamp": 1687106519n,
                  "fee": 382640000000n,
                  "id": "0x227713e04312380328c679b027e8e46fde000969b41db07eaef112832098a287-00108",
                  "operatorId": 1n,
                  "owner": "0x3187a42658417a4d60866163a4534ce00d40c0c8",
                  "publicKey": "0x000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000002644c5330744c5331435255644a54694253553045675546564354456c4449457446575330744c533074436b314a53554a4a616b464f516d64726357687261556335647a424351564646526b464254304e425554684254556c4a516b4e6e53304e4255555642655670474e5552324d325577536b457a5432355453477779516d4d4b4e474678626d70555457467255584e5a536b5935654535354d32314356545a53516c64316432785664316449656c4a47575546766230466c524552334e6c59784c33685251304a4661574a77544778315256644c54676f784e6d527063553545566d593556455a6e646d5a6c4d324e486333704e63445a435545303462576842646b78306330314463486c5865445a745445637a566d307a5656524e4b33685264554a7756465a7364484e4e436b563665555a455a7a4e57546c70684f5739685a6b7377626b565952485669646c4249626b4a436457686c5557354c5a54686f556b4a6e52556f30656d49725633646e636a46724d335979576d6b77544574574e55514b59576433633251784b32354c62316772566b746a596d4a465646424564475250563141765a6c70584d3364424d47703352317053646b68774e533878556a426d5a7939314e303142556b314b546b52575646597851776f30566c683165484a6b62485a5751324a695331706e5755497a5931524f53454d7a5a6b566c646974304e46564565464a75517a645563554e3057465a53596e705a5130303157485653655546526133426959553077436a6c525355524255554643436930744c5330745255354549464a545153425156554a4d53554d675330565a4c5330744c53304b00000000000000000000000000000000000000000000000000000000",
                  "transactionHash": "0x227713e04312380328c679b027e8e46fde000969b41db07eaef112832098a287",
                },
              ],
            },
            "block": 17507918,
            "chainId": 1,
            "eventsProcessed": 1,
          },
        ],
      }
    `);
  });
});
