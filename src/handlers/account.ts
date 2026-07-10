import { indexer } from "envio";
import type { Account } from "envio";
import { buildEventEntityId, eventStamp } from "../helpers";
import type { Mutable } from "../helpers";

indexer.onEvent(
  { contract: "SSVNetwork", event: "FeeRecipientAddressUpdated" },
  async ({ event, context }) => {
    context.FeeRecipientAddressUpdated.set({
      id: buildEventEntityId(event.transaction.hash, event.logIndex),
      owner: event.params.owner,
      recipientAddress: event.params.recipientAddress,
      ...eventStamp(event),
    });

    const existing = await context.Account.get(event.params.owner);
    if (!existing) {
      context.log.error(
        `Attemping to update Account with address ${event.params.owner}, but it cannot be created at this time.`,
      );
      return;
    }
    const owner: Mutable<Account> = { ...existing };
    owner.feeRecipient = event.params.recipientAddress;
    context.Account.set(owner);
  },
);
