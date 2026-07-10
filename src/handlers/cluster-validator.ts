import { indexer } from "envio";
import type { Cluster, DAOValues, Operator, Validator } from "envio";
import {
  applyOwnerValidatorAdded,
  applyOwnerValidatorRemoved,
  assignClusterMembership,
  assignClusterSnapshot,
  buildClusterId,
  buildDaoId,
  buildEventEntityId,
  clusterUsesEthFees,
  createEmptyCluster,
  DEFAULT_BALANCE,
  ETH_FEE_ASSET,
  eventStamp,
  getInitialClusterFeeAsset,
  loadLoopOperatorOrLog,
  loadOrCreateValidatorOwnerAccount,
  loadRequiredClusterOwnerAccount,
  loadRequiredLifecycleCluster,
  SSV_FEE_ASSET,
  stampUpdate,
  VUNITS_PRECISION,
} from "../helpers";
import type { Mutable } from "../helpers";

indexer.onEvent(
  { contract: "SSVNetwork", event: "ClusterBalanceUpdated" },
  async ({ event, context }) => {
    context.ClusterBalanceUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      owner: event.params.owner,
      operatorIds: event.params.operatorIds,
      effectiveBalance: event.params.effectiveBalance,
      cluster_validatorCount: event.params.cluster.validatorCount,
      cluster_networkFeeIndex: event.params.cluster.networkFeeIndex,
      cluster_index: event.params.cluster.index,
      cluster_active: event.params.cluster.active,
      cluster_balance: event.params.cluster.balance,
      ...eventStamp(event),
    });

    const clusterId = buildClusterId(
      event.params.owner,
      event.params.operatorIds,
    );
    const existingCluster = await context.Cluster.get(clusterId);
    let cluster: Mutable<Cluster>;
    if (!existingCluster) {
      context.log.error(
        `Cluster ${clusterId} is having its balance updated, but it does not exist on the database`,
      );
      cluster = createEmptyCluster(clusterId);
      cluster.effectiveBalance = DEFAULT_BALANCE;
      cluster.feeAsset = SSV_FEE_ASSET;
    } else {
      cluster = { ...existingCluster };
    }

    const owner = await loadRequiredClusterOwnerAccount(
      context,
      event.params.owner,
    );
    if (!owner) {
      return;
    }
    owner.effectiveBalance =
      owner.effectiveBalance -
      cluster.effectiveBalance +
      event.params.effectiveBalance;

    assignClusterMembership(
      cluster,
      owner,
      event.params.operatorIds,
      event.params.cluster.validatorCount,
    );
    context.log.info(
      `Set validator count of cluster ${cluster.id} to ${event.params.cluster.validatorCount}`,
    );
    const clusterPreviousBalance = cluster.effectiveBalance;
    cluster.effectiveBalance = event.params.effectiveBalance;
    cluster.vUnits =
      (cluster.effectiveBalance * VUNITS_PRECISION) / DEFAULT_BALANCE;
    assignClusterSnapshot(
      cluster,
      event.params.cluster.networkFeeIndex,
      event.params.cluster.index,
      event.params.cluster.active,
      event.params.cluster.balance,
    );
    stampUpdate(cluster, event);
    context.Cluster.set(cluster);

    const daoId = buildDaoId(event.srcAddress);
    const daoExisting = await context.DAOValues.get(daoId);
    if (!daoExisting) {
      context.log.error(
        `New DAO Event, DAO values store with ID ${daoId} does not exist on the database and cannot be created. Update type: CLUSTER_BALANCE_UPDATED`,
      );
      return;
    }
    const dao: Mutable<DAOValues> = { ...daoExisting };
    dao.updateType = "CLUSTER_BALANCE_UPDATED";
    dao.totalEffectiveBalance =
      dao.totalEffectiveBalance - clusterPreviousBalance + cluster.effectiveBalance;
    if (clusterUsesEthFees(cluster)) {
      dao.effectiveBalanceETH =
        dao.effectiveBalanceETH - clusterPreviousBalance + cluster.effectiveBalance;
    }
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "ClusterMigratedToETH" },
  async ({ event, context }) => {
    const owner = await loadRequiredClusterOwnerAccount(
      context,
      event.params.owner,
    );
    if (!owner) {
      return;
    }

    const clusterId = buildClusterId(
      event.params.owner,
      event.params.operatorIds,
    );
    const existingCluster = await context.Cluster.get(clusterId);
    let cluster: Mutable<Cluster>;
    if (!existingCluster) {
      context.log.error(
        `Cluster ${clusterId} is being migrated to ETH, but it does not exist on the database`,
      );
      cluster = createEmptyCluster(clusterId);
    } else {
      cluster = { ...existingCluster };
    }

    context.ClusterMigratedToETH.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      owner: event.params.owner,
      operatorIds: event.params.operatorIds,
      ethDeposited: event.params.ethDeposited,
      ssvRefunded: event.params.ssvRefunded,
      effectiveBalance: event.params.effectiveBalance,
      cluster_id: cluster.id,
      cluster_validatorCount: event.params.cluster.validatorCount,
      cluster_networkFeeIndex: event.params.cluster.networkFeeIndex,
      cluster_index: event.params.cluster.index,
      cluster_active: event.params.cluster.active,
      cluster_balance: event.params.cluster.balance,
      ...eventStamp(event),
    });

    assignClusterMembership(
      cluster,
      owner,
      event.params.operatorIds,
      event.params.cluster.validatorCount,
    );
    context.log.info(
      `Set validator count of cluster ${cluster.id} to ${event.params.cluster.validatorCount}`,
    );
    cluster.feeAsset = ETH_FEE_ASSET;
    cluster.effectiveBalance = event.params.effectiveBalance;
    cluster.vUnits =
      (cluster.effectiveBalance * VUNITS_PRECISION) / DEFAULT_BALANCE;
    assignClusterSnapshot(
      cluster,
      event.params.cluster.networkFeeIndex,
      event.params.cluster.index,
      event.params.cluster.active,
      event.params.cluster.balance,
    );
    stampUpdate(cluster, event);
    context.Cluster.set(cluster);

    for (let i = 0; i < event.params.operatorIds.length; i++) {
      const operator = await loadLoopOperatorOrLog(
        context,
        event.params.operatorIds[i]!,
        `Cluster is migrated to ETH, but Operator ${event.params.operatorIds[i]!} does not exist on the database`,
        "information",
      );
      if (!operator) {
        continue;
      }

      stampUpdate(operator, event);
      context.Operator.set(operator);
    }
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "ClusterDeposited" },
  async ({ event, context }) => {
    context.ClusterDeposited.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      owner: event.params.owner,
      operatorIds: event.params.operatorIds,
      value: event.params.value,
      cluster_validatorCount: event.params.cluster.validatorCount,
      cluster_networkFeeIndex: event.params.cluster.networkFeeIndex,
      cluster_index: event.params.cluster.index,
      cluster_active: event.params.cluster.active,
      cluster_balance: event.params.cluster.balance,
      ...eventStamp(event),
    });

    const owner = await loadRequiredClusterOwnerAccount(
      context,
      event.params.owner,
    );
    if (!owner) {
      return;
    }

    const clusterId = buildClusterId(
      event.params.owner,
      event.params.operatorIds,
    );
    const cluster = await loadRequiredLifecycleCluster(
      context,
      clusterId,
      "deposited",
    );
    if (!cluster) {
      return;
    }

    assignClusterMembership(
      cluster,
      owner,
      event.params.operatorIds,
      event.params.cluster.validatorCount,
    );
    assignClusterSnapshot(
      cluster,
      event.params.cluster.networkFeeIndex,
      event.params.cluster.index,
      event.params.cluster.active,
      event.params.cluster.balance,
    );
    stampUpdate(cluster, event);
    context.Cluster.set(cluster);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "ClusterLiquidated" },
  async ({ event, context }) => {
    const clusterId = buildClusterId(
      event.params.owner,
      event.params.operatorIds,
    );
    const cluster = await loadRequiredLifecycleCluster(
      context,
      clusterId,
      "liquidated",
    );
    if (!cluster) {
      return;
    }

    const owner = await loadRequiredClusterOwnerAccount(
      context,
      event.params.owner,
    );
    if (!owner) {
      return;
    }
    owner.validatorCount =
      owner.validatorCount - event.params.cluster.validatorCount;
    owner.effectiveBalance = owner.effectiveBalance - cluster.effectiveBalance;
    context.Account.set(owner);

    const daoId = buildDaoId(event.srcAddress);
    const daoExisting = await context.DAOValues.get(daoId);
    if (!daoExisting) {
      context.log.error(
        `New DAO Event, DAO values store with ID ${daoId} does not exist on the database and cannot be created. Update type: CLUSTER_LIQUIDATED`,
      );
      return;
    }
    const dao: Mutable<DAOValues> = { ...daoExisting };
    dao.totalValidators =
      dao.totalValidators - event.params.cluster.validatorCount;
    dao.totalEffectiveBalance =
      dao.totalEffectiveBalance - cluster.effectiveBalance;
    if (clusterUsesEthFees(cluster)) {
      dao.effectiveBalanceETH =
        dao.effectiveBalanceETH - cluster.effectiveBalance;
    }
    context.DAOValues.set(dao);

    assignClusterMembership(
      cluster,
      owner,
      event.params.operatorIds,
      event.params.cluster.validatorCount,
    );
    assignClusterSnapshot(
      cluster,
      event.params.cluster.networkFeeIndex,
      event.params.cluster.index,
      event.params.cluster.active,
      event.params.cluster.balance,
    );
    stampUpdate(cluster, event);
    context.Cluster.set(cluster);

    context.ClusterLiquidated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      owner: event.params.owner,
      operatorIds: event.params.operatorIds,
      cluster_id: cluster.id,
      cluster_validatorCount: event.params.cluster.validatorCount,
      cluster_networkFeeIndex: event.params.cluster.networkFeeIndex,
      cluster_index: event.params.cluster.index,
      cluster_active: event.params.cluster.active,
      cluster_balance: event.params.cluster.balance,
      ...eventStamp(event),
    });

    for (let i = 0; i < event.params.operatorIds.length; i++) {
      const operator = await loadLoopOperatorOrLog(
        context,
        event.params.operatorIds[i]!,
        `Removing validator data for Operator ${event.params.operatorIds[i]!}, but it does not exist on the database`,
        "owner, publicKey and fee information",
      );
      if (!operator) {
        continue;
      }

      if (!operator.removed) {
        operator.validatorCount =
          operator.validatorCount - event.params.cluster.validatorCount;
        stampUpdate(operator, event);
        context.Operator.set(operator);
      }
    }
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "ClusterReactivated" },
  async ({ event, context }) => {
    const clusterId = buildClusterId(
      event.params.owner,
      event.params.operatorIds,
    );
    const cluster = await loadRequiredLifecycleCluster(
      context,
      clusterId,
      "reactivated",
    );
    if (!cluster) {
      return;
    }

    const owner = await loadRequiredClusterOwnerAccount(
      context,
      event.params.owner,
    );
    if (!owner) {
      return;
    }
    owner.validatorCount =
      owner.validatorCount + event.params.cluster.validatorCount;
    owner.effectiveBalance = owner.effectiveBalance + cluster.effectiveBalance;
    context.Account.set(owner);

    const daoId = buildDaoId(event.srcAddress);
    const daoExisting = await context.DAOValues.get(daoId);
    if (!daoExisting) {
      context.log.error(
        `New DAO Event, DAO values store with ID ${daoId} does not exist on the database and cannot be created. Update type: CLUSTER_REACTIVATED`,
      );
      return;
    }
    const dao: Mutable<DAOValues> = { ...daoExisting };
    dao.totalValidators =
      dao.totalValidators + event.params.cluster.validatorCount;
    dao.totalEffectiveBalance =
      dao.totalEffectiveBalance + cluster.effectiveBalance;
    if (clusterUsesEthFees(cluster)) {
      dao.effectiveBalanceETH =
        dao.effectiveBalanceETH + cluster.effectiveBalance;
    }
    context.DAOValues.set(dao);

    assignClusterMembership(
      cluster,
      owner,
      event.params.operatorIds,
      event.params.cluster.validatorCount,
    );
    context.log.info(
      `Set validator count of cluster ${cluster.id} to ${event.params.cluster.validatorCount}`,
    );
    assignClusterSnapshot(
      cluster,
      event.params.cluster.networkFeeIndex,
      event.params.cluster.index,
      event.params.cluster.active,
      event.params.cluster.balance,
    );
    stampUpdate(cluster, event);
    context.Cluster.set(cluster);

    context.ClusterReactivated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      owner: event.params.owner,
      operatorIds: event.params.operatorIds,
      cluster_id: cluster.id,
      cluster_validatorCount: event.params.cluster.validatorCount,
      cluster_networkFeeIndex: event.params.cluster.networkFeeIndex,
      cluster_index: event.params.cluster.index,
      cluster_active: event.params.cluster.active,
      cluster_balance: event.params.cluster.balance,
      ...eventStamp(event),
    });

    for (let i = 0; i < event.params.operatorIds.length; i++) {
      const operator = await loadLoopOperatorOrLog(
        context,
        event.params.operatorIds[i]!,
        `Adding validator data for Operator ${event.params.operatorIds[i]!}, but it does not exist on the database`,
        "owner, publicKey and fee information",
      );
      if (!operator) {
        continue;
      }

      if (!operator.removed) {
        operator.validatorCount =
          operator.validatorCount + event.params.cluster.validatorCount;
        stampUpdate(operator, event);
        context.Operator.set(operator);
      }
    }
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "ClusterWithdrawn" },
  async ({ event, context }) => {
    context.ClusterWithdrawn.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      owner: event.params.owner,
      operatorIds: event.params.operatorIds,
      value: event.params.value,
      cluster_validatorCount: event.params.cluster.validatorCount,
      cluster_networkFeeIndex: event.params.cluster.networkFeeIndex,
      cluster_index: event.params.cluster.index,
      cluster_active: event.params.cluster.active,
      cluster_balance: event.params.cluster.balance,
      ...eventStamp(event),
    });

    const owner = await loadRequiredClusterOwnerAccount(
      context,
      event.params.owner,
    );
    if (!owner) {
      return;
    }

    const clusterId = buildClusterId(
      event.params.owner,
      event.params.operatorIds,
    );
    const cluster = await loadRequiredLifecycleCluster(
      context,
      clusterId,
      "withdrawn",
    );
    if (!cluster) {
      return;
    }

    assignClusterMembership(
      cluster,
      owner,
      event.params.operatorIds,
      event.params.cluster.validatorCount,
    );
    context.log.info(
      `Set validator count of cluster ${cluster.id} to ${event.params.cluster.validatorCount}`,
    );
    assignClusterSnapshot(
      cluster,
      event.params.cluster.networkFeeIndex,
      event.params.cluster.index,
      event.params.cluster.active,
      event.params.cluster.balance,
    );
    stampUpdate(cluster, event);
    context.Cluster.set(cluster);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "ValidatorAdded" },
  async ({ event, context }) => {
    const daoId = buildDaoId(event.srcAddress);
    const daoExisting = await context.DAOValues.get(daoId);
    if (!daoExisting) {
      context.log.error(
        `New DAO Event, DAO values store with ID ${daoId} does not exist on the database and cannot be created. Update type: VALIDATOR_ADDED`,
      );
      return;
    }
    const dao: Mutable<DAOValues> = { ...daoExisting };
    dao.updateType = "VALIDATOR_ADDED";
    dao.totalEffectiveBalance = dao.totalEffectiveBalance + DEFAULT_BALANCE;
    dao.validatorsAdded = dao.validatorsAdded + 1n;
    dao.totalValidators = dao.totalValidators + 1n;

    const owner = await loadOrCreateValidatorOwnerAccount(
      context,
      event.params.owner,
      dao,
    );
    applyOwnerValidatorAdded(context, owner);
    context.Account.set(owner);

    const clusterId = buildClusterId(
      event.params.owner,
      event.params.operatorIds,
    );
    const existingCluster = await context.Cluster.get(clusterId);
    let cluster: Mutable<Cluster>;
    if (!existingCluster) {
      context.log.info(
        `Validator ${event.params.publicKey} is being added to new Cluster ${clusterId}`,
      );
      cluster = createEmptyCluster(clusterId);
      cluster.effectiveBalance = 0n;
      cluster.feeAsset = getInitialClusterFeeAsset(dao);
    } else {
      cluster = { ...existingCluster };
    }

    assignClusterMembership(
      cluster,
      owner,
      event.params.operatorIds,
      event.params.cluster.validatorCount,
    );
    context.log.info(
      `Set validator count of cluster ${cluster.id} to ${event.params.cluster.validatorCount}`,
    );
    cluster.effectiveBalance = cluster.effectiveBalance + DEFAULT_BALANCE;
    cluster.vUnits =
      (cluster.effectiveBalance * VUNITS_PRECISION) / DEFAULT_BALANCE;
    assignClusterSnapshot(
      cluster,
      event.params.cluster.networkFeeIndex,
      event.params.cluster.index,
      event.params.cluster.active,
      event.params.cluster.balance,
    );
    stampUpdate(cluster, event);
    context.Cluster.set(cluster);

    context.ValidatorAdded.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      owner: event.params.owner,
      operatorIds: event.params.operatorIds,
      publicKey: event.params.publicKey,
      shares: event.params.shares,
      cluster_id: cluster.id,
      cluster_validatorCount: event.params.cluster.validatorCount,
      cluster_networkFeeIndex: event.params.cluster.networkFeeIndex,
      cluster_index: event.params.cluster.index,
      cluster_active: event.params.cluster.active,
      cluster_balance: event.params.cluster.balance,
      ...eventStamp(event),
    });

    const validatorId = event.params.publicKey;
    const existingValidator = await context.Validator.get(validatorId);
    if (!existingValidator) {
      context.log.info(
        `new Validator ${event.params.publicKey} being added to Cluster ${clusterId}`,
      );
    }
    const validator: Mutable<Validator> = existingValidator
      ? { ...existingValidator }
      : {
          id: validatorId,
          owner_id: owner.id,
          operators: [],
          cluster_id: cluster.id,
          removed: false,
          shares: event.params.shares,
          lastUpdateBlockNumber: 0n,
          lastUpdateBlockTimestamp: 0n,
          lastUpdateTransactionHash: "0x",
        };

    validator.owner_id = owner.id;
    validator.operators = event.params.operatorIds.map((id) => id.toString());
    validator.cluster_id = cluster.id;
    validator.removed = false;
    validator.shares = event.params.shares;
    stampUpdate(validator, event);
    context.Validator.set(validator);

    for (let i = 0; i < event.params.operatorIds.length; i++) {
      const operatorId = event.params.operatorIds[i]!.toString();
      const existingOperator = await context.Operator.get(operatorId);
      if (!existingOperator) {
        context.log.error(
          `Adding validator data for Operator ${event.params.operatorIds[i]!}, but it does not exist on the database`,
        );
        context.log.error(
          `Could not create ${operatorId} on the database, because of missing owner, publicKey and fee information`,
        );
        return;
      }
      const operator: Mutable<Operator> = { ...existingOperator };
      operator.operatorId = event.params.operatorIds[i]!;
      operator.validatorCount = operator.validatorCount + 1n;

      stampUpdate(operator, event);
      context.Operator.set(operator);
    }

    context.log.info(
      `Dao Values update type: ${dao.updateType}, validator count: ${dao.totalValidators}`,
    );
    if (clusterUsesEthFees(cluster)) {
      dao.effectiveBalanceETH =
        dao.effectiveBalanceETH + cluster.effectiveBalance;
    }
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "ValidatorRemoved" },
  async ({ event, context }) => {
    const daoId = buildDaoId(event.srcAddress);
    const daoExisting = await context.DAOValues.get(daoId);
    if (!daoExisting) {
      context.log.error(
        `New DAO Event, DAO values store with ID ${daoId} does not exist on the database and cannot be created. Update type: VALIDATOR_REMOVED`,
      );
      return;
    }
    const dao: Mutable<DAOValues> = { ...daoExisting };
    dao.updateType = "VALIDATOR_REMOVED";
    dao.totalEffectiveBalance = dao.totalEffectiveBalance - DEFAULT_BALANCE;
    dao.validatorsRemoved = dao.validatorsRemoved + 1n;
    dao.totalValidators = dao.totalValidators - 1n;

    const owner = await loadRequiredClusterOwnerAccount(
      context,
      event.params.owner,
    );
    if (!owner) {
      return;
    }
    if (event.params.cluster.active) {
      applyOwnerValidatorRemoved(owner);
    }
    context.Account.set(owner);

    const clusterId = buildClusterId(
      event.params.owner,
      event.params.operatorIds,
    );
    const existingCluster = await context.Cluster.get(clusterId);
    if (!existingCluster) {
      context.log.error(
        `Validator ${event.params.publicKey} is being removed from Cluster ${clusterId} which does not exist on DB`,
      );
      return;
    }
    const cluster: Mutable<Cluster> = { ...existingCluster };

    assignClusterMembership(
      cluster,
      owner,
      event.params.operatorIds,
      event.params.cluster.validatorCount,
    );
    context.log.info(
      `Set validator count of cluster ${cluster.id} to ${event.params.cluster.validatorCount}`,
    );
    cluster.effectiveBalance = cluster.effectiveBalance - DEFAULT_BALANCE;
    cluster.vUnits =
      (cluster.effectiveBalance * VUNITS_PRECISION) / DEFAULT_BALANCE;
    assignClusterSnapshot(
      cluster,
      event.params.cluster.networkFeeIndex,
      event.params.cluster.index,
      event.params.cluster.active,
      event.params.cluster.balance,
    );
    stampUpdate(cluster, event);
    context.Cluster.set(cluster);

    context.ValidatorRemoved.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      owner: event.params.owner,
      operatorIds: event.params.operatorIds,
      publicKey: event.params.publicKey,
      cluster_id: cluster.id,
      cluster_validatorCount: event.params.cluster.validatorCount,
      cluster_networkFeeIndex: event.params.cluster.networkFeeIndex,
      cluster_index: event.params.cluster.index,
      cluster_active: event.params.cluster.active,
      cluster_balance: event.params.cluster.balance,
      ...eventStamp(event),
    });

    const validatorId = event.params.publicKey;
    const existingValidator = await context.Validator.get(validatorId);
    if (!existingValidator) {
      context.log.info(
        `Validator ${event.params.publicKey} is being removed from Cluster ${clusterId}, but it does not exist on the database`,
      );
      context.log.error(
        `Could not create ${event.params.publicKey} on the database, because of missing shares information`,
      );
    } else {
      const validator: Mutable<Validator> = { ...existingValidator };
      validator.operators = event.params.operatorIds.map((id) => id.toString());
      validator.owner_id = owner.id;
      validator.removed = true;
      stampUpdate(validator, event);
      context.Validator.set(validator);
    }

    for (let i = 0; i < event.params.operatorIds.length; i++) {
      const operator = await loadLoopOperatorOrLog(
        context,
        event.params.operatorIds[i]!,
        `Removing validator data for Operator ${event.params.operatorIds[i]!}, but it does not exist on the database`,
        "owner, publicKey and fee information",
      );
      if (!operator) {
        continue;
      }

      if (!operator.removed && cluster.active) {
        operator.operatorId = event.params.operatorIds[i]!;
        operator.validatorCount = operator.validatorCount - 1n;
        stampUpdate(operator, event);
        context.Operator.set(operator);
      }
    }

    context.log.info(
      `Dao Values update type: ${dao.updateType}, validator count: ${dao.totalValidators}`,
    );
    if (clusterUsesEthFees(cluster)) {
      dao.effectiveBalanceETH =
        dao.effectiveBalanceETH - cluster.effectiveBalance;
    }
    context.DAOValues.set(dao);
  },
);
