import { indexer } from "envio";
import type {
  DAOValues,
  Oracle,
  OracleReplaced,
  RootCommitted,
  WeightedRootProposed,
} from "envio";
import {
  buildDaoId,
  buildEventEntityId,
  eventStamp,
  stampUpdate,
  updateStamp,
} from "../helpers";
import type { Mutable } from "../helpers";

indexer.onEvent(
  { contract: "SSVNetwork", event: "RootCommitted" },
  async ({ event, context }) => {
    const entity: RootCommitted = {
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      merkleRoot: event.params.merkleRoot,
      sender: event.transaction.from!,
      ...eventStamp(event),
    };

    context.RootCommitted.set(entity);

    const existing = await context.DAOValues.get(buildDaoId(event.srcAddress));
    if (!existing) {
      context.log.error(
        `New DAO Event, DAO values store with ID ${event.srcAddress} does not exist on the database and cannot be created. Update type: ROOT_COMMITTED`,
      );
      return;
    }
    const dao: Mutable<DAOValues> = { ...existing };
    dao.updateType = "ROOT_COMMITTED";
    dao.latestMerkleRoot = event.params.merkleRoot;
    stampUpdate(dao, event);

    context.log.info(
      `Dao Values update type: ${dao.updateType}, new latest merkle root: ${dao.latestMerkleRoot}`,
    );
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "OracleReplaced" },
  async ({ event, context }) => {
    const entity: OracleReplaced = {
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      oracleId: event.params.oracleId,
      oldOracle: event.params.oldOracle,
      newOracle: event.params.newOracle,
      ...eventStamp(event),
    };

    context.OracleReplaced.set(entity);

    const oracleId = event.params.oracleId.toString();
    const existing = await context.Oracle.get(oracleId);
    const oracle: Mutable<Oracle> = existing
      ? { ...existing }
      : {
          id: oracleId,
          oracleId: event.params.oracleId,
          oracleAddress: event.params.newOracle,
          ...updateStamp(event),
        };
    oracle.oracleAddress = event.params.newOracle;
    context.Oracle.set(oracle);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "WeightedRootProposed" },
  async ({ event, context }) => {
    const entity: WeightedRootProposed = {
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      merkleRoot: event.params.merkleRoot,
      accumulatedWeight: event.params.accumulatedWeight,
      quorum: event.params.quorum,
      oracleId: event.params.oracleId,
      oracle: event.params.oracle,
      ...eventStamp(event),
    };

    context.WeightedRootProposed.set(entity);
  },
);
