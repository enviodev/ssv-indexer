// 1:1 port of ssv-subgraph/src/helpers/* to HyperIndex.
// Entities in Envio are readonly objects: helpers either build fresh objects or
// operate on `Mutable<T>` drafts that handlers create by spreading and finally
// persist with `context.<Entity>.set(...)` at the same points the subgraph
// called `entity.save()`.
import type {
  Account,
  Cluster,
  DAOValues,
  EvmOnEventContext,
  Operator,
} from "envio";

export type HandlerContext = EvmOnEventContext;
export type Mutable<T> = { -readonly [K in keyof T]: T[K] };

// ---------------------------------------------------------------- constants

export const ETH_FEE_ASSET = "ETH" as const;
export const SSV_FEE_ASSET = "SSV" as const;
export const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
// helpers/account.ts & handlers/cluster-validator.ts
export const DEFAULT_BALANCE = 32n;
export const VUNITS_PRECISION = 100000n;
// handlers/{operator,dao-governance}.ts (only used in log messages)
export const SSV_STAKING_UPDATE_BLOCK_NUMBER = 2442571n;
// handlers/operator.ts
export const DEFAULT_OPERATOR_ETH_FEE = 1_778_800_000n;

// --------------------------------------------------------------------- ids

// The subgraph serializes Bytes ids as lowercase hex; addresses arrive
// lowercase already (config address_format: lowercase) but we lowercase
// defensively wherever an id is built.
export function buildEventEntityId(
  transactionHash: string,
  logIndex: number,
): string {
  return `${transactionHash.toLowerCase()}-${logIndex.toString().padStart(5, "0")}`;
}

export function buildClusterId(
  owner: string,
  operatorIds: readonly bigint[],
): string {
  return `${owner.toLowerCase()}-${operatorIds.join("-")}`;
}

// Subgraph keys DAOValues by `event.address` (the emitting contract).
export function buildDaoId(srcAddress: string): string {
  return srcAddress.toLowerCase();
}

// ---------------------------------------------------------------- metadata

type StampSource = {
  block: { number: number; timestamp: number };
  transaction: { hash: string };
};

// Replaces the subgraph's stampUpdate(entity, blockNumber, blockTimestamp,
// transactionHash): spread the result into the entity draft.
export function updateStamp(event: StampSource): {
  lastUpdateBlockNumber: bigint;
  lastUpdateBlockTimestamp: bigint;
  lastUpdateTransactionHash: string;
} {
  return {
    lastUpdateBlockNumber: BigInt(event.block.number),
    lastUpdateBlockTimestamp: BigInt(event.block.timestamp),
    lastUpdateTransactionHash: event.transaction.hash,
  };
}

export function stampUpdate<
  T extends {
    lastUpdateBlockNumber: bigint;
    lastUpdateBlockTimestamp: bigint;
    lastUpdateTransactionHash: string;
  },
>(entity: T, event: StampSource): void {
  entity.lastUpdateBlockNumber = BigInt(event.block.number);
  entity.lastUpdateBlockTimestamp = BigInt(event.block.timestamp);
  entity.lastUpdateTransactionHash = event.transaction.hash;
}

// blockNumber/blockTimestamp/transactionHash trio on immutable event entities.
export function eventStamp(event: StampSource): {
  blockNumber: bigint;
  blockTimestamp: bigint;
  transactionHash: string;
} {
  return {
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  };
}

// ----------------------------------------------------------------- account

export function createDefaultAccount(address: string): Mutable<Account> {
  const id = address.toLowerCase();
  return {
    id,
    nonce: 0n,
    validatorCount: 0n,
    feeRecipient: id,
    stakedAmount: 0n,
    unstakePendingAmount: 0n,
    effectiveBalance: 0n,
  };
}

export async function loadOrCreateAccount(
  context: HandlerContext,
  address: string,
): Promise<Mutable<Account>> {
  const account = await context.Account.get(address.toLowerCase());
  return account ? { ...account } : createDefaultAccount(address);
}

export async function loadOrCreateValidatorOwnerAccount(
  context: HandlerContext,
  ownerAddress: string,
  dao: Mutable<DAOValues>,
): Promise<Mutable<Account>> {
  const owner = await context.Account.get(ownerAddress.toLowerCase());
  if (!owner) {
    context.log.info(
      `New Address ${ownerAddress.toLowerCase()} is adding a validator, creating new Account`,
    );
    dao.totalAccounts = dao.totalAccounts + 1n;
    return createDefaultAccount(ownerAddress);
  }
  return { ...owner };
}

export async function loadRequiredClusterOwnerAccount(
  context: HandlerContext,
  ownerAddress: string,
): Promise<Mutable<Account> | undefined> {
  const owner = await context.Account.get(ownerAddress.toLowerCase());
  if (!owner) {
    context.log.error(
      `Trying to update cluster or validator owner account ${ownerAddress.toLowerCase()}, but it does not exist on the database`,
    );
    return undefined;
  }
  return { ...owner };
}

export async function loadRequiredOperatorOwnerAccount(
  context: HandlerContext,
  ownerAddress: string,
  operatorId: bigint,
  action: string,
): Promise<Mutable<Account> | undefined> {
  const owner = await context.Account.get(ownerAddress.toLowerCase());
  if (!owner) {
    context.log.error(
      `${action} for Operator ${operatorId}, but Owner ${ownerAddress.toLowerCase()} did not exist on the database`,
    );
    return undefined;
  }
  return { ...owner };
}

export async function loadRequiredStakingAccount(
  context: HandlerContext,
  userAddress: string,
  action: string,
): Promise<Mutable<Account> | undefined> {
  const user = await context.Account.get(userAddress.toLowerCase());
  if (!user) {
    context.log.error(
      `${action} for User ${userAddress.toLowerCase()}, but the account does not exist on the database`,
    );
    return undefined;
  }
  return { ...user };
}

export function applyOwnerValidatorAdded(
  context: HandlerContext,
  owner: Mutable<Account>,
): void {
  context.log.info(`Old nonce of Account ${owner.id}: ${owner.nonce}`);
  owner.nonce = owner.nonce + 1n;
  context.log.info(`Increased nonce of Account ${owner.id} to ${owner.nonce}`);
  owner.validatorCount = owner.validatorCount + 1n;
  owner.effectiveBalance = owner.effectiveBalance + DEFAULT_BALANCE;
}

export function applyOwnerValidatorRemoved(owner: Mutable<Account>): void {
  owner.validatorCount = owner.validatorCount - 1n;
  owner.effectiveBalance = owner.effectiveBalance - DEFAULT_BALANCE;
}

// ----------------------------------------------------------------- cluster

// All-zero draft standing in for graph-ts `new Cluster(id)`; every field the
// subgraph leaves unset at creation is overwritten before save in the
// handlers, exactly as in the original flow.
export function createEmptyCluster(id: string): Mutable<Cluster> {
  return {
    id,
    owner_id: ZERO_ADDRESS,
    operatorIds: [],
    validatorCount: 0n,
    effectiveBalance: 0n,
    vUnits: 0n,
    feeAsset: SSV_FEE_ASSET,
    networkFeeIndex: 0n,
    index: 0n,
    active: false,
    balance: 0n,
    lastUpdateBlockNumber: 0n,
    lastUpdateBlockTimestamp: 0n,
    lastUpdateTransactionHash: "0x",
  };
}

export function assignClusterMembership(
  cluster: Mutable<Cluster>,
  owner: Account,
  operatorIds: readonly bigint[],
  validatorCount: bigint,
): void {
  cluster.owner_id = owner.id;
  cluster.operatorIds = operatorIds;
  cluster.validatorCount = validatorCount;
}

export function assignClusterSnapshot(
  cluster: Mutable<Cluster>,
  networkFeeIndex: bigint,
  index: bigint,
  active: boolean,
  balance: bigint,
): void {
  cluster.networkFeeIndex = networkFeeIndex;
  cluster.index = index;
  cluster.active = active;
  cluster.balance = balance;
}

export function clusterUsesEthFees(cluster: Cluster): boolean {
  return cluster.feeAsset === ETH_FEE_ASSET;
}

export async function loadRequiredLifecycleCluster(
  context: HandlerContext,
  clusterId: string,
  action: string,
): Promise<Mutable<Cluster> | undefined> {
  const cluster = await context.Cluster.get(clusterId);
  if (!cluster) {
    context.log.error(
      `Cluster ${clusterId} is being ${action}, but it does not exist on the database`,
    );
    return undefined;
  }
  return { ...cluster };
}

// --------------------------------------------------------------------- dao

// The subgraph never sets updateType in createDefaultDAOValues (callers
// overwrite it before saving); INITIALIZATION is the required-field stand-in.
export function createDefaultDAOValues(
  address: string,
  event: StampSource,
): Mutable<DAOValues> {
  return {
    id: buildDaoId(address),
    networkFee: 0n,
    networkFeeIndex: 0n,
    networkFeeIndexBlockNumber: 0n,
    liquidationThreshold: 0n,
    minimumLiquidationCollateral: 0n,
    networkFeeSSV: 0n,
    networkFeeIndexSSV: 0n,
    networkFeeIndexBlockNumberSSV: 0n,
    liquidationThresholdSSV: 214800n,
    minimumLiquidationCollateralSSV: 1000000000000000000n,
    operatorFeeIncreaseLimit: 0n,
    declareOperatorFeePeriod: 0n,
    executeOperatorFeePeriod: 0n,
    operatorMaximumFee: 0n,
    operatorMaximumFeeSSV: 0n,
    validatorsPerOperatorLimit: 3000n,
    updateType: "INITIALIZATION",
    accEthPerShare: 0n,
    newFeesWei: 0n,
    quorum: 0,
    version: "v1.2.0",
    latestMerkleRoot: "0x",
    totalAccounts: 0n,
    totalValidators: 0n,
    totalOperators: 0n,
    totalEffectiveBalance: 0n,
    effectiveBalanceETH: 0n,
    validatorsAdded: 0n,
    validatorsRemoved: 0n,
    operatorsAdded: 0n,
    operatorsRemoved: 0n,
    ...updateStamp(event),
  };
}

export function usesEthFeeRegime(dao: DAOValues): boolean {
  return compareSemver(dao.version, "v2.0.0") >= 0;
}

export function getInitialClusterFeeAsset(
  dao: DAOValues,
): typeof ETH_FEE_ASSET | typeof SSV_FEE_ASSET {
  return usesEthFeeRegime(dao) ? ETH_FEE_ASSET : SSV_FEE_ASSET;
}

export function legacyDaoFeeEventTargetsPrimaryFields(dao: DAOValues): boolean {
  // After v2.0.0, the legacy event names still map to the primary fee fields.
  return usesEthFeeRegime(dao);
}

// Ported verbatim from the subgraph, including the components[0] quirk that
// makes minor/patch comparisons resolve to NaN (i.e. only majors compare).
function compareSemver(version1: string, version2: string): number {
  const components1 = version1.split(".");
  const components2 = version2.split(".");

  const major1 = parseInt(components1[0]!.replace("v", ""));
  const major2 = parseInt(components2[0]!.replace("v", ""));
  const minor1 = parseInt(components1[0]!);
  const minor2 = parseInt(components2[0]!);
  const patch1 = parseInt(components1[0]!);
  const patch2 = parseInt(components2[0]!);

  if (major1 > major2) return 1;
  if (major1 < major2) return -1;
  if (minor1 > minor2) return 1;
  if (minor1 < minor2) return -1;
  if (patch1 > patch2) return 1;
  if (patch1 < patch2) return -1;
  return 0;
}

// ---------------------------------------------------------------- operator

export async function loadLoopOperatorOrLog(
  context: HandlerContext,
  operatorId: bigint,
  missingMessage: string,
  missingInformation: string,
): Promise<Mutable<Operator> | undefined> {
  const operator = await context.Operator.get(operatorId.toString());
  if (!operator) {
    context.log.error(missingMessage);
    context.log.error(
      `Could not create ${operatorId.toString()} on the database, because of missing ${missingInformation}`,
    );
    return undefined;
  }
  return { ...operator };
}
