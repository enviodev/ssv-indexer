import { indexer } from "envio";
import type { DAOValues } from "envio";
import {
  SSV_STAKING_UPDATE_BLOCK_NUMBER,
  buildDaoId,
  buildEventEntityId,
  createDefaultDAOValues,
  eventStamp,
  legacyDaoFeeEventTargetsPrimaryFields,
  stampUpdate,
  usesEthFeeRegime,
} from "../helpers";
import type { HandlerContext, Mutable } from "../helpers";

// Shape shared by every DAO-governance event: enough to build the DAO id and
// stamp the metadata trio. Concrete Envio event types satisfy it structurally.
type DaoGovernanceEvent = {
  readonly srcAddress: string;
  readonly block: { readonly number: number; readonly timestamp: number };
  readonly transaction: { readonly hash: string };
};

async function loadOrCreateDAOValuesWithWarning(
  context: HandlerContext,
  event: DaoGovernanceEvent,
  updateType: string,
): Promise<Mutable<DAOValues>> {
  const daoId = buildDaoId(event.srcAddress);
  const dao = await context.DAOValues.get(daoId);
  if (!dao) {
    context.log.warn(
      `New DAO Event, DAO values store with ID ${daoId} does not exist on the database, creating it. Update type: ${updateType}`,
    );
    return createDefaultDAOValues(event.srcAddress, event);
  }

  return { ...dao };
}

indexer.onEvent(
  { contract: "SSVNetwork", event: "DeclareOperatorFeePeriodUpdated" },
  async ({ event, context }) => {
    context.DeclareOperatorFeePeriodUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      value: event.params.value,
      ...eventStamp(event),
    });

    const dao = await loadOrCreateDAOValuesWithWarning(
      context,
      event,
      "OPERATOR_MAX_FEE",
    );
    dao.updateType = "DECLARE_OPERATOR_FEE_PERIOD";
    dao.declareOperatorFeePeriod = event.params.value;
    stampUpdate(dao, event);
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "ExecuteOperatorFeePeriodUpdated" },
  async ({ event, context }) => {
    context.ExecuteOperatorFeePeriodUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      value: event.params.value,
      ...eventStamp(event),
    });

    const dao = await loadOrCreateDAOValuesWithWarning(
      context,
      event,
      "EXECUTE_OPERATOR_FEE_PERIOD",
    );
    dao.updateType = "EXECUTE_OPERATOR_FEE_PERIOD";
    dao.executeOperatorFeePeriod = event.params.value;
    stampUpdate(dao, event);
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "LiquidationThresholdPeriodUpdated" },
  async ({ event, context }) => {
    context.LiquidationThresholdPeriodUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      value: event.params.value,
      ...eventStamp(event),
    });

    const dao = await loadOrCreateDAOValuesWithWarning(
      context,
      event,
      "LIQUIDATION_THRESHOLD",
    );
    if (legacyDaoFeeEventTargetsPrimaryFields(dao)) {
      context.log.info(
        `Liquidation Threshold Period for SSV fees updated to ${event.params.value} at block ${event.block.number}`,
      );
      dao.updateType = "LIQUIDATION_THRESHOLD_SSV";
      dao.liquidationThreshold = event.params.value;
    } else {
      context.log.error(
        `Liquidation Threshold Period for ETH fees updated to ${event.params.value} at block ${event.block.number}`,
      );
      dao.updateType = "LIQUIDATION_THRESHOLD";
      dao.liquidationThresholdSSV = event.params.value;
    }
    stampUpdate(dao, event);
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "LiquidationThresholdPeriodSSVUpdated" },
  async ({ event, context }) => {
    context.LiquidationThresholdPeriodSSVUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      value: event.params.value,
      ...eventStamp(event),
    });

    const dao = await loadOrCreateDAOValuesWithWarning(
      context,
      event,
      "LIQUIDATION_THRESHOLD_SSV",
    );
    dao.updateType = "LIQUIDATION_THRESHOLD_SSV";
    dao.liquidationThresholdSSV = event.params.value;
    stampUpdate(dao, event);
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "MinimumLiquidationCollateralUpdated" },
  async ({ event, context }) => {
    context.MinimumLiquidationCollateralUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      value: event.params.value,
      ...eventStamp(event),
    });

    const dao = await loadOrCreateDAOValuesWithWarning(
      context,
      event,
      "MIN_LIQUIDATION_COLLATERAL",
    );

    if (legacyDaoFeeEventTargetsPrimaryFields(dao)) {
      context.log.info(
        `Minimum Liquidation Collateral for SSV fees updated to ${event.params.value} at block ${event.block.number}`,
      );
      dao.updateType = "MIN_LIQUIDATION_COLLATERAL";
      dao.minimumLiquidationCollateral = event.params.value;
    } else {
      context.log.error(
        `Minimum Liquidation Collateral for ETH fees updated to ${event.params.value} at block ${event.block.number}`,
      );
      dao.updateType = "MIN_LIQUIDATION_COLLATERAL_SSV";
      dao.minimumLiquidationCollateralSSV = event.params.value;
    }
    stampUpdate(dao, event);
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "MinimumLiquidationCollateralSSVUpdated" },
  async ({ event, context }) => {
    context.MinimumLiquidationCollateralSSVUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      value: event.params.value,
      ...eventStamp(event),
    });

    const dao = await loadOrCreateDAOValuesWithWarning(
      context,
      event,
      "MIN_LIQUIDATION_COLLATERAL_SSV",
    );
    dao.updateType = "MIN_LIQUIDATION_COLLATERAL_SSV";
    dao.minimumLiquidationCollateralSSV = event.params.value;
    stampUpdate(dao, event);
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "NetworkFeeUpdated" },
  async ({ event, context }) => {
    context.NetworkFeeUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      oldFee: event.params.oldFee,
      newFee: event.params.newFee,
      ...eventStamp(event),
    });
    context.log.info(
      `New DAO Event, Update type: NETWORK_FEE. New fee: ${event.params.newFee}. Old fee: ${event.params.oldFee}. Block number: ${event.block.number}`,
    );

    const dao = await loadOrCreateDAOValuesWithWarning(
      context,
      event,
      "NETWORK_FEE",
    );
    dao.updateType = "NETWORK_FEE";

    if (usesEthFeeRegime(dao)) {
      context.log.info(
        `Network fee updated event block number ${event.block.number} is after SSV staking update block number ${SSV_STAKING_UPDATE_BLOCK_NUMBER}, updating ETH network fee`,
      );

      dao.networkFeeIndex =
        dao.networkFeeIndex +
        (BigInt(event.block.number) - dao.networkFeeIndexBlockNumber) *
          dao.networkFee;
      dao.networkFeeIndexBlockNumber = BigInt(event.block.number);
      dao.networkFee = event.params.newFee;
    } else {
      context.log.info(
        `Network fee updated event block number ${event.block.number} is before SSV staking update block number ${SSV_STAKING_UPDATE_BLOCK_NUMBER}, updating SSV network fee`,
      );
      dao.networkFeeIndexSSV =
        dao.networkFeeIndexSSV +
        (BigInt(event.block.number) - dao.networkFeeIndexBlockNumberSSV) *
          dao.networkFeeSSV;
      dao.networkFeeIndexBlockNumberSSV = BigInt(event.block.number);
      dao.networkFeeSSV = event.params.newFee;
    }
    stampUpdate(dao, event);
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "NetworkFeeUpdatedSSV" },
  async ({ event, context }) => {
    context.NetworkFeeUpdatedSSV.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      oldFee: event.params.oldFee,
      newFee: event.params.newFee,
      ...eventStamp(event),
    });

    const dao = await loadOrCreateDAOValuesWithWarning(
      context,
      event,
      "NETWORK_FEE_SSV",
    );
    dao.updateType = "NETWORK_FEE_SSV";
    dao.networkFeeIndexSSV =
      dao.networkFeeIndexSSV +
      (BigInt(event.block.number) - dao.networkFeeIndexBlockNumberSSV) *
        dao.networkFeeSSV;
    dao.networkFeeIndexBlockNumberSSV = BigInt(event.block.number);
    dao.networkFeeSSV = event.params.newFee;
    stampUpdate(dao, event);
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "OperatorFeeIncreaseLimitUpdated" },
  async ({ event, context }) => {
    context.OperatorFeeIncreaseLimitUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      value: event.params.value,
      ...eventStamp(event),
    });

    const dao = await loadOrCreateDAOValuesWithWarning(
      context,
      event,
      "OPERATOR_FEE_INCREASE_LIMIT",
    );
    dao.updateType = "OPERATOR_FEE_INCREASE_LIMIT";
    dao.operatorFeeIncreaseLimit = event.params.value;
    stampUpdate(dao, event);
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "OperatorMaximumFeeUpdated" },
  async ({ event, context }) => {
    context.OperatorMaximumFeeUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      maxFee: event.params.maxFee,
      ...eventStamp(event),
    });

    const dao = await loadOrCreateDAOValuesWithWarning(
      context,
      event,
      "DECLARE_OPERATOR_FEE_PERIOD",
    );
    dao.updateType = "OPERATOR_MAX_FEE";
    dao.operatorMaximumFee = event.params.maxFee;
    stampUpdate(dao, event);
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "QuorumUpdated" },
  async ({ event, context }) => {
    context.QuorumUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      newQuorum: Number(event.params.newQuorum),
      ...eventStamp(event),
    });

    const daoId = buildDaoId(event.srcAddress);
    const existing = await context.DAOValues.get(daoId);
    if (!existing) {
      context.log.error(
        `New DAO Event, DAO values store with ID ${daoId} does not exist on the database and cannot be created. Update type: QUORUM_UPDATED`,
      );
      return;
    }

    const dao: Mutable<DAOValues> = { ...existing };
    dao.updateType = "QUORUM_UPDATED";
    dao.quorum = Number(event.params.newQuorum);
    stampUpdate(dao, event);

    context.log.info(
      `Dao Values update type: ${dao.updateType}, new quorum: ${dao.quorum}`,
    );
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "SSVNetworkUpgradeBlock" },
  async ({ event, context }) => {
    context.SSVNetworkUpgradeBlock.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      version: event.params.version,
      blockNumber: event.params.blockNumber,
      blockTimestamp: BigInt(event.block.timestamp),
      transactionHash: event.transaction.hash,
    });

    const daoId = buildDaoId(event.srcAddress);
    const existing = await context.DAOValues.get(daoId);
    if (!existing) {
      context.log.error(
        `New DAO Event, DAO values store with ID ${daoId} does not exist on the database and cannot be created. Update type: SSV_NETWORK_UPGRADE`,
      );
      return;
    }

    const dao: Mutable<DAOValues> = { ...existing };
    dao.updateType = "SSV_NETWORK_UPGRADE";
    dao.version = event.params.version;
    if (usesEthFeeRegime(dao)) {
      dao.networkFeeIndex = 0n;
      dao.networkFeeIndexBlockNumber = event.params.blockNumber;
    }
    stampUpdate(dao, event);

    context.log.info(
      `Dao Values update type: ${dao.updateType}, contract upgraded to version ${dao.version}`,
    );
    context.DAOValues.set(dao);
  },
);
