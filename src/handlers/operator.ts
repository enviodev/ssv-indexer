import { indexer } from "envio";
import type { DAOValues, Operator } from "envio";
import {
  buildDaoId,
  buildEventEntityId,
  createDefaultDAOValues,
  DEFAULT_OPERATOR_ETH_FEE,
  eventStamp,
  loadLoopOperatorOrLog,
  loadOrCreateAccount,
  loadRequiredOperatorOwnerAccount,
  SSV_STAKING_UPDATE_BLOCK_NUMBER,
  stampUpdate,
  usesEthFeeRegime,
  ZERO_ADDRESS,
} from "../helpers";
import type { Mutable } from "../helpers";

indexer.onEvent(
  { contract: "SSVNetwork", event: "OperatorAdded" },
  async ({ event, context }) => {
    context.OperatorAdded.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      operatorId: event.params.operatorId,
      owner: event.params.owner,
      publicKey: event.params.publicKey,
      fee: event.params.fee,
      ...eventStamp(event),
    });

    const daoId = buildDaoId(event.srcAddress);
    const existingDao = await context.DAOValues.get(daoId);
    let dao: Mutable<DAOValues>;
    if (!existingDao) {
      context.log.error(
        `New DAO Event, DAO values store with ID ${daoId} does not exist on the database, creating it. Update type: OPERATOR_ADDED`,
      );

      dao = createDefaultDAOValues(event.srcAddress, event);
    } else {
      dao = { ...existingDao };
    }
    dao.updateType = "OPERATOR_ADDED";
    dao.operatorsAdded = dao.operatorsAdded + 1n;

    let owner = await context.Account.get(event.params.owner);
    if (!owner) {
      const newOwner = await loadOrCreateAccount(context, event.params.owner);
      context.Account.set(newOwner);
      owner = newOwner;
      // if it's a new account, also update total counter
      dao.totalAccounts = dao.totalAccounts + 1n;
    }

    const operatorId = event.params.operatorId.toString();
    const existingOperator = await context.Operator.get(operatorId);
    let operator: Mutable<Operator>;
    if (!existingOperator) {
      operator = {
        id: operatorId,
        operatorId: event.params.operatorId,
        owner_id: owner.id,
        publicKey: event.params.publicKey,
        removed: false,
        fee: 0n,
        feeIndex: 0n,
        feeIndexBlockNumber: 0n,
        declaredFee: 0n,
        feeSSV: 0n,
        feeIndexSSV: 0n,
        feeIndexBlockNumberSSV: 0n,
        declaredSSVFee: 0n,
        whitelisted: [],
        whitelistedContract: ZERO_ADDRESS,
        isPrivate: false,
        totalWithdrawn: 0n,
        totalWithdrawnSSV: 0n,
        totalEffectiveBalance: 0n,
        lastUpdateBlockNumber: 0n,
        lastUpdateBlockTimestamp: 0n,
        lastUpdateTransactionHash: "0x",
        validatorCount: 0n,
      };
      if (usesEthFeeRegime(dao)) {
        context.log.info(
          `Operator added event block number ${event.block.number.toString()} is after SSV staking update block number ${SSV_STAKING_UPDATE_BLOCK_NUMBER.toString()}, updating ETH operator fee`,
        );
        operator.fee = event.params.fee;
        operator.feeIndexBlockNumber = BigInt(event.block.number);
        operator.feeSSV = 0n;
        operator.feeIndexBlockNumberSSV = 0n;
      } else {
        context.log.info(
          `Operator added event block number ${event.block.number.toString()} is after SSV staking update block number ${SSV_STAKING_UPDATE_BLOCK_NUMBER.toString()}, updating SSV network fee`,
        );
        // set the operator's fee to the default fee for ETH clusters, if the operator has declared a non-zero fee for SSV clusters
        operator.fee =
          event.params.fee === 0n ? 0n : DEFAULT_OPERATOR_ETH_FEE;
        operator.feeIndexBlockNumber = 0n;
        operator.feeSSV = event.params.fee;
        operator.feeIndexBlockNumberSSV = BigInt(event.block.number);
      }
      operator.feeIndex = 0n;
      operator.declaredFee = 0n;
      operator.feeIndexSSV = 0n;
      operator.totalEffectiveBalance = 0n;
      operator.declaredSSVFee = 0n;
      operator.whitelisted = [];
      operator.isPrivate = false;
      operator.whitelistedContract = ZERO_ADDRESS;
      operator.totalWithdrawn = 0n;
      operator.totalWithdrawnSSV = 0n;
      operator.validatorCount = 0n;

      // if it's a new operator, also increase total counter
      dao.totalOperators = dao.totalOperators + 1n;
    } else {
      operator = { ...existingOperator };
    }

    stampUpdate(operator, event);
    context.Operator.set(operator);

    context.log.info(
      `Dao Values update type: ${dao.updateType}, operator count: ${dao.totalOperators}`,
    );
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "OperatorFeeDeclarationCancelled" },
  async ({ event, context }) => {
    context.OperatorFeeDeclarationCancelled.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      owner: event.params.owner,
      operatorId: event.params.operatorId,
      ...eventStamp(event),
    });

    const owner = await loadRequiredOperatorOwnerAccount(
      context,
      event.params.owner,
      event.params.operatorId,
      "Cancelling fee declaration",
    );
    if (!owner) {
      return;
    }

    const operatorId = event.params.operatorId.toString();
    const existingOperator = await context.Operator.get(operatorId);
    if (!existingOperator) {
      context.log.error(
        `Cancelling fee declaration for Operator ${event.params.operatorId}, but it does not exist on the database`,
      );
      context.log.error(
        `Could not create ${operatorId} on the database, because of missing publicKey and fee information`,
      );
    } else {
      const operator: Mutable<Operator> = { ...existingOperator };
      operator.operatorId = event.params.operatorId;
      operator.owner_id = owner.id;

      const dao = await context.DAOValues.get(buildDaoId(event.srcAddress));
      if (!dao) {
        context.log.error(
          `New DAO Event, DAO values store with ID ${buildDaoId(event.srcAddress)} does not exist on the database and cannot be created. Update type: OPERATOR_FEE_DECLARATION_CANCELLED`,
        );
        return;
      }
      if (usesEthFeeRegime(dao)) {
        operator.declaredFee = 0n;
      } else {
        operator.declaredSSVFee = 0n;
      }
      stampUpdate(operator, event);
      context.Operator.set(operator);
    }
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "OperatorFeeDeclared" },
  async ({ event, context }) => {
    context.OperatorFeeDeclared.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      owner: event.params.owner,
      operatorId: event.params.operatorId,
      // NB: original sets blockNumber = event.params.blockNumber then
      // immediately overwrites it with event.block.number; the param value is
      // never persisted, so only the eventStamp (event.block.number) is stored.
      fee: event.params.fee,
      ...eventStamp(event),
    });

    const owner = await loadRequiredOperatorOwnerAccount(
      context,
      event.params.owner,
      event.params.operatorId,
      "Declaring fees",
    );
    if (!owner) {
      return;
    }

    const operatorId = event.params.operatorId.toString();
    const existingOperator = await context.Operator.get(operatorId);
    if (!existingOperator) {
      context.log.error(
        `Declaring fees for Operator ${event.params.operatorId}, but it does not exist on the database`,
      );
      context.log.error(
        `Could not create ${operatorId} on the database, because of missing publicKey and fee information`,
      );
    } else {
      const operator: Mutable<Operator> = { ...existingOperator };
      operator.operatorId = event.params.operatorId;
      operator.owner_id = owner.id;

      const dao = await context.DAOValues.get(buildDaoId(event.srcAddress));
      if (!dao) {
        context.log.error(
          `New DAO Event, DAO values store with ID ${buildDaoId(event.srcAddress)} does not exist on the database and cannot be created. Update type: OPERATOR_FEE_DECLARED`,
        );
        return;
      }
      if (usesEthFeeRegime(dao)) {
        operator.declaredFee = event.params.fee;
      } else {
        operator.declaredSSVFee = event.params.fee;
      }
      stampUpdate(operator, event);
      context.Operator.set(operator);
    }
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "OperatorFeeExecuted" },
  async ({ event, context }) => {
    context.log.warn(
      `OperatorFeeExecuted event received. Transaction hash: ${event.transaction.hash}, block number: ${event.block.number.toString()}, operatorId: ${event.params.operatorId.toString()}, fee: ${event.params.fee.toString()}`,
    );
    context.OperatorFeeExecuted.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      owner: event.params.owner,
      operatorId: event.params.operatorId,
      // NB: original sets blockNumber = event.params.blockNumber then
      // immediately overwrites it with event.block.number; the param value is
      // never persisted, so only the eventStamp (event.block.number) is stored.
      fee: event.params.fee,
      ...eventStamp(event),
    });

    const owner = await loadRequiredOperatorOwnerAccount(
      context,
      event.params.owner,
      event.params.operatorId,
      "Executing fees change",
    );
    if (!owner) {
      return;
    }

    const operatorId = event.params.operatorId.toString();
    const existingOperator = await context.Operator.get(operatorId);
    if (!existingOperator) {
      context.log.error(
        `Executing fees change for Operator ${event.params.operatorId}, but it does not exist on the database`,
      );
      context.log.error(
        `Could not create ${operatorId} on the database, because of missing publicKey information`,
      );
    } else {
      const operator: Mutable<Operator> = { ...existingOperator };
      const dao = await context.DAOValues.get(buildDaoId(event.srcAddress));
      if (!dao) {
        context.log.error(
          `New DAO Event, DAO values store with ID ${buildDaoId(event.srcAddress)} does not exist on the database and cannot be created. Update type: OPERATOR_FEE_EXECUTED`,
        );
        return;
      }
      operator.operatorId = event.params.operatorId;
      operator.owner_id = owner.id;
      if (usesEthFeeRegime(dao)) {
        context.log.info(
          `Operator fee executed event block number ${event.block.number.toString()} is after SSV staking update block number ${SSV_STAKING_UPDATE_BLOCK_NUMBER.toString()}, updating ETH operator fee`,
        );
        if (operator.feeIndexBlockNumber !== 0n) {
          operator.feeIndex =
            operator.feeIndex +
            (BigInt(event.block.number) - operator.feeIndexBlockNumber) *
              operator.fee;
        }
        operator.feeIndexBlockNumber = BigInt(event.block.number);
        operator.fee = event.params.fee;
        operator.declaredFee = 0n;
      } else {
        context.log.info(
          `Operator fee executed event block number ${event.block.number.toString()} is before SSV staking update block number ${SSV_STAKING_UPDATE_BLOCK_NUMBER.toString()}, updating SSV operator fee`,
        );
        operator.feeIndexSSV =
          operator.feeIndexSSV +
          (BigInt(event.block.number) - operator.feeIndexBlockNumberSSV) *
            operator.feeSSV;
        operator.feeIndexBlockNumberSSV = BigInt(event.block.number);
        operator.feeSSV = event.params.fee;
        operator.declaredSSVFee = 0n;
        if (event.params.fee === 0n) {
          operator.fee = event.params.fee;
        }
      }
      stampUpdate(operator, event);
      context.Operator.set(operator);
    }
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "OperatorRemoved" },
  async ({ event, context }) => {
    context.OperatorRemoved.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      operatorId: event.params.operatorId,
      ...eventStamp(event),
    });

    const existingDao = await context.DAOValues.get(buildDaoId(event.srcAddress));
    if (!existingDao) {
      context.log.error(
        `New DAO Event, DAO values store with ID ${buildDaoId(event.srcAddress)} does not exist on the database and cannot be created. Update type: OPERATOR_REMOVED`,
      );
      return;
    }
    const dao: Mutable<DAOValues> = { ...existingDao };
    dao.updateType = "OPERATOR_REMOVED";
    dao.operatorsRemoved = dao.operatorsRemoved + 1n;
    dao.totalOperators = dao.totalOperators - 1n;

    const operatorId = event.params.operatorId.toString();
    const existingOperator = await context.Operator.get(operatorId);
    if (!existingOperator) {
      context.log.error(
        `Operator ${operatorId} is being removed, but it does not exist on the database`,
      );
      context.log.error(
        `Could not create ${operatorId} on the database, because of missing owner information`,
      );
    } else {
      const operator: Mutable<Operator> = { ...existingOperator };
      operator.operatorId = event.params.operatorId;
      operator.removed = true;
      if (usesEthFeeRegime(dao)) {
        context.log.info(
          `Operator removed event block number ${event.block.number.toString()} is after SSV staking update block number ${SSV_STAKING_UPDATE_BLOCK_NUMBER.toString()}, updating ETH operator fee index and block number`,
        );
        operator.feeIndex =
          operator.feeIndex +
          (BigInt(event.block.number) - operator.feeIndexBlockNumber) *
            operator.fee;
        operator.feeIndexBlockNumber = BigInt(event.block.number);
      }

      operator.fee = 0n;
      operator.declaredFee = 0n;
      operator.feeIndexSSV =
        operator.feeIndexSSV +
        (BigInt(event.block.number) - operator.feeIndexBlockNumberSSV) *
          operator.feeSSV;
      operator.feeIndexBlockNumberSSV = BigInt(event.block.number);
      operator.feeSSV = 0n;
      operator.declaredSSVFee = 0n;

      operator.validatorCount = 0n;
      stampUpdate(operator, event);
      context.Operator.set(operator);
    }

    context.log.info(
      `Dao Values update type: ${dao.updateType}, validator count: ${dao.totalOperators}`,
    );
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "OperatorWhitelistUpdated" },
  async ({ event, context }) => {
    context.OperatorWhitelistUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      operatorId: event.params.operatorId,
      whitelisted: event.params.whitelisted,
      ...eventStamp(event),
    });

    let whitelisted = await context.Account.get(event.params.whitelisted);
    if (!whitelisted && event.params.whitelisted !== ZERO_ADDRESS) {
      context.log.info(
        `Adding new whitelisted address ${event.params.whitelisted} to Operator ${event.params.operatorId}, this is a new Account`,
      );
      const newWhitelisted = await loadOrCreateAccount(
        context,
        event.params.whitelisted,
      );
      context.Account.set(newWhitelisted);
      whitelisted = newWhitelisted;
    }
    const operatorId = event.params.operatorId.toString();
    const existingOperator = await context.Operator.get(operatorId);
    if (!existingOperator) {
      context.log.error(
        `Updating whitelist for Operator ${event.params.operatorId}, but it does not exist on the database`,
      );
      context.log.error(
        `Could not create ${operatorId} on the database, because of missing owner, publicKey and fee information`,
      );
    } else {
      const operator: Mutable<Operator> = { ...existingOperator };
      operator.operatorId = event.params.operatorId;
      if (event.params.whitelisted === ZERO_ADDRESS) {
        operator.isPrivate = false;
        operator.whitelisted = [];
      } else if (whitelisted) {
        operator.isPrivate = true;
        operator.whitelisted = [whitelisted.id];
      }
      stampUpdate(operator, event);
      context.Operator.set(operator);
    }
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "OperatorMultipleWhitelistUpdated" },
  async ({ event, context }) => {
    context.OperatorMultipleWhitelistUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      operatorIds: event.params.operatorIds,
      whitelistAddresses: event.params.whitelistAddresses,
      ...eventStamp(event),
    });

    const whitelistIDList: string[] = [];
    for (let i = 0; i < event.params.whitelistAddresses.length; i++) {
      let whitelisted = await context.Account.get(
        event.params.whitelistAddresses[i]!,
      );
      if (!whitelisted) {
        context.log.info(
          `Adding new whitelisted address ${event.params.whitelistAddresses[i]!} to Multiple Operators: ${event.params.operatorIds}}, this is a new Account`,
        );
        const newWhitelisted = await loadOrCreateAccount(
          context,
          event.params.whitelistAddresses[i]!,
        );
        context.Account.set(newWhitelisted);
        whitelisted = newWhitelisted;
      }
      whitelistIDList.push(whitelisted.id);
    }

    for (let j = 0; j < event.params.operatorIds.length; j++) {
      const operator = await loadLoopOperatorOrLog(
        context,
        event.params.operatorIds[j]!,
        `Executing whitelist additions for Operator ${event.params.operatorIds[j]!}, but it does not exist on the database`,
        "owner, publicKey and fee information",
      );
      if (!operator) {
        continue;
      }

      operator.whitelisted = operator.whitelisted ?? [];
      operator.operatorId = event.params.operatorIds[j]!;
      operator.whitelisted = operator.whitelisted.concat(whitelistIDList);
      stampUpdate(operator, event);
      context.Operator.set(operator);
    }
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "OperatorMultipleWhitelistRemoved" },
  async ({ event, context }) => {
    context.OperatorMultipleWhitelistRemoved.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      operatorIds: event.params.operatorIds,
      whitelistAddresses: event.params.whitelistAddresses,
      ...eventStamp(event),
    });

    const whitelistAddressSet: string[] = [];
    for (let i = 0; i < event.params.whitelistAddresses.length; i++) {
      const address = event.params.whitelistAddresses[i]!;
      let whitelisted = await context.Account.get(address);
      if (!whitelisted) {
        context.log.info(
          `Removing whitelisted address ${address} to Multiple Operators: ${event.params.operatorIds}, this is a new Account`,
        );
        const newWhitelisted = await loadOrCreateAccount(context, address);
        context.Account.set(newWhitelisted);
        whitelisted = newWhitelisted;
      }
      whitelistAddressSet.push(whitelisted.id);
    }

    for (let j = 0; j < event.params.operatorIds.length; j++) {
      const operator = await loadLoopOperatorOrLog(
        context,
        event.params.operatorIds[j]!,
        `Executing whitelist removals for Operator ${event.params.operatorIds[j]!}, but it does not exist on the database`,
        "owner, publicKey and fee information",
      );
      if (!operator) {
        continue;
      }

      operator.whitelisted = operator.whitelisted ?? [];

      operator.operatorId = event.params.operatorIds[j]!;

      const whitelistArray: string[] = [...operator.whitelisted];
      const indexesToRemove: number[] = [];
      for (let k = whitelistArray.length - 1; k >= 0; k--) {
        for (let l = 0; l < whitelistAddressSet.length; l++) {
          if (whitelistAddressSet[l] === whitelistArray[k]) {
            indexesToRemove.push(k);
          }
        }
      }

      for (let m = 0; m < indexesToRemove.length; m++) {
        whitelistArray.splice(indexesToRemove[m]!, 1);
      }

      operator.whitelisted = whitelistArray;
      stampUpdate(operator, event);
      context.Operator.set(operator);
    }
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "OperatorWhitelistingContractUpdated" },
  async ({ event, context }) => {
    context.OperatorWhitelistingContractUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      operatorIds: event.params.operatorIds,
      whitelistingContract: event.params.whitelistingContract,
      ...eventStamp(event),
    });

    for (let i = 0; i < event.params.operatorIds.length; i++) {
      const operator = await loadLoopOperatorOrLog(
        context,
        event.params.operatorIds[i]!,
        `Executing whitelist contract updates for Operator ${event.params.operatorIds[i]!}, but it does not exist on the database`,
        "owner, publicKey and fee information",
      );
      if (!operator) {
        continue;
      }

      operator.whitelisted = operator.whitelisted ?? [];
      operator.operatorId = event.params.operatorIds[i]!;
      operator.whitelistedContract = event.params.whitelistingContract;
      stampUpdate(operator, event);
      context.Operator.set(operator);
    }
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "OperatorPrivacyStatusUpdated" },
  async ({ event, context }) => {
    context.OperatorPrivacyStatusUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      operatorIds: event.params.operatorIds,
      toPrivate: event.params.toPrivate,
      ...eventStamp(event),
    });

    for (let i = 0; i < event.params.operatorIds.length; i++) {
      const operator = await loadLoopOperatorOrLog(
        context,
        event.params.operatorIds[i]!,
        `Executing privacy status updates for Operator ${event.params.operatorIds[i]!}, but it does not exist on the database`,
        "owner, publicKey and fee information",
      );
      if (!operator) {
        continue;
      }

      operator.whitelisted = operator.whitelisted ?? [];
      operator.operatorId = event.params.operatorIds[i]!;
      operator.isPrivate = event.params.toPrivate;
      stampUpdate(operator, event);
      context.Operator.set(operator);
    }
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "OperatorWithdrawn" },
  async ({ event, context }) => {
    context.OperatorWithdrawn.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      owner: event.params.owner,
      operatorId: event.params.operatorId,
      value: event.params.value,
      ...eventStamp(event),
    });

    const owner = await loadRequiredOperatorOwnerAccount(
      context,
      event.params.owner,
      event.params.operatorId,
      "Processing operator withdrawal",
    );
    if (!owner) {
      return;
    }

    const operatorId = event.params.operatorId.toString();
    const existingOperator = await context.Operator.get(operatorId);
    if (!existingOperator) {
      context.log.error(
        `Processing operator withdrawal for Operator ${event.params.operatorId}, but it does not exist on the database`,
      );
      context.log.error(
        `Could not create ${operatorId} on the database, because of missing publicKey and fee information`,
      );
    } else {
      const operator: Mutable<Operator> = { ...existingOperator };
      operator.operatorId = event.params.operatorId;

      const dao = await context.DAOValues.get(buildDaoId(event.srcAddress));
      if (!dao) {
        context.log.error(
          `New DAO Event, DAO values store with ID ${buildDaoId(event.srcAddress)} does not exist on the database and cannot be created. Update type: OPERATOR_WITHDRAWN`,
        );
        return;
      }
      if (usesEthFeeRegime(dao)) {
        operator.totalWithdrawn = operator.totalWithdrawn + event.params.value;
      } else {
        operator.totalWithdrawnSSV =
          operator.totalWithdrawnSSV + event.params.value;
      }
      stampUpdate(operator, event);
      context.Operator.set(operator);
    }
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "OperatorWithdrawnSSV" },
  async ({ event, context }) => {
    context.OperatorWithdrawnSSV.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      owner: event.params.owner,
      operatorId: event.params.operatorId,
      value: event.params.value,
      ...eventStamp(event),
    });

    const owner = await loadRequiredOperatorOwnerAccount(
      context,
      event.params.owner,
      event.params.operatorId,
      "Processing SSV operator withdrawal",
    );
    if (!owner) {
      return;
    }

    const operatorId = event.params.operatorId.toString();
    const existingOperator = await context.Operator.get(operatorId);
    if (!existingOperator) {
      context.log.error(
        `Processing SSV operator withdrawal for Operator ${event.params.operatorId}, but it does not exist on the database`,
      );
      context.log.error(
        `Could not create ${operatorId} on the database, because of missing publicKey and fee information`,
      );
    } else {
      const operator: Mutable<Operator> = { ...existingOperator };
      operator.operatorId = event.params.operatorId;
      operator.totalWithdrawnSSV =
        operator.totalWithdrawnSSV + event.params.value;
      stampUpdate(operator, event);
      context.Operator.set(operator);
    }
  },
);
