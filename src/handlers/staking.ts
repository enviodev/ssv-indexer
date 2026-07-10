import { indexer } from "envio";
import type { DAOValues } from "envio";
import {
  buildDaoId,
  buildEventEntityId,
  eventStamp,
  loadOrCreateAccount,
  loadRequiredStakingAccount,
  stampUpdate,
} from "../helpers";
import type { Mutable } from "../helpers";

indexer.onEvent(
  { contract: "SSVNetwork", event: "ERC20Rescued" },
  async ({ event, context }) => {
    context.ERC20Rescued.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      token: event.params.token,
      to: event.params.to,
      amount: event.params.amount,
      ...eventStamp(event),
    });
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "FeesSynced" },
  async ({ event, context }) => {
    context.log.info(
      `New feesWei: ${event.params.newFeesWei}, accEthPerShare: ${event.params.accEthPerShare}`,
    );

    context.FeesSynced.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      newFeesWei: event.params.newFeesWei,
      accEthPerShare: event.params.accEthPerShare,
      ...eventStamp(event),
    });

    const daoId = buildDaoId(event.srcAddress);
    const existingDao = await context.DAOValues.get(daoId);
    if (!existingDao) {
      context.log.error(
        `New DAO Event, DAO values store with ID ${daoId} does not exist on the database and cannot be created. Update type: FEES_SYNCED`,
      );
      return;
    }

    const dao: Mutable<DAOValues> = { ...existingDao };
    dao.updateType = "FEES_SYNCED";
    dao.accEthPerShare = event.params.accEthPerShare;
    dao.newFeesWei = event.params.newFeesWei;
    stampUpdate(dao, event);

    context.log.info(
      `Dao Values update type: ${dao.updateType}, new ETH per share: ${dao.accEthPerShare}, new fees wei: ${dao.newFeesWei}`,
    );
    context.DAOValues.set(dao);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "NetworkEarningsWithdrawn" },
  async ({ event, context }) => {
    context.NetworkEarningsWithdrawn.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      value: event.params.value,
      recipient: event.params.recipient,
      ...eventStamp(event),
    });
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "RewardsClaimed" },
  async ({ event, context }) => {
    context.RewardsClaimed.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      user: event.params.user,
      amount: event.params.amount,
      ...eventStamp(event),
    });
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "RewardsSettled" },
  async ({ event, context }) => {
    context.RewardsSettled.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      user: event.params.user,
      accrued: event.params.accrued,
      pending: event.params.pending,
      userIndex: event.params.userIndex,
      ...eventStamp(event),
    });
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "Staked" },
  async ({ event, context }) => {
    context.Staked.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      user: event.params.user,
      amount: event.params.amount,
      ...eventStamp(event),
    });

    const user = await loadOrCreateAccount(context, event.params.user);
    user.stakedAmount = user.stakedAmount + event.params.amount;
    context.Account.set(user);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "UnstakeRequested" },
  async ({ event, context }) => {
    context.UnstakeRequested.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      user: event.params.user,
      amount: event.params.amount,
      unlockTime: event.params.unlockTime,
      ...eventStamp(event),
    });

    const user = await loadRequiredStakingAccount(
      context,
      event.params.user,
      "Unstake requested",
    );
    if (!user) {
      return;
    }
    user.unstakePendingAmount = user.unstakePendingAmount + event.params.amount;
    user.stakedAmount = user.stakedAmount - event.params.amount;
    context.Account.set(user);
  },
);

indexer.onEvent(
  { contract: "SSVNetwork", event: "UnstakedWithdrawn" },
  async ({ event, context }) => {
    context.UnstakedWithdrawn.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      user: event.params.user,
      amount: event.params.amount,
      ...eventStamp(event),
    });

    const user = await loadRequiredStakingAccount(
      context,
      event.params.user,
      "Unstake withdrawn",
    );
    if (!user) {
      return;
    }
    user.unstakePendingAmount = user.unstakePendingAmount - event.params.amount;
    context.Account.set(user);
  },
);
