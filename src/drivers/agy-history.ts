import { existsSync } from 'node:fs';
import type { HistoryStore } from '../driver.js';
import {
  convertDshMessagesToAgySteps, hydrateAgyConversationDb, repairAgyConversationDbTail, resolveAgyConversationDbPath,
} from '../trajectory-db.js';

async function waitForSqliteWalClear(dbPath: string, maxWaitMs = 800): Promise<void> {
  const walPath = `${dbPath}-wal`;
  const deadline = Date.now() + maxWaitMs;
  while (existsSync(walPath) && Date.now() < deadline) {
    await new Promise<void>((r) => setTimeout(r, 25));
  }
}

export const agyHistory: HistoryStore = {
  async repair(sessionId) {
    const dbPath = resolveAgyConversationDbPath(sessionId);
    if (!existsSync(dbPath)) return false;
    await waitForSqliteWalClear(dbPath);
    const repair = repairAgyConversationDbTail({ dbPath, sessionId });
    if (repair.repaired && repair.remainingSteps === 0) throw new Error('Repaired session has zero remaining steps');
    return repair.appendedClosingStep;
  },
  prepare(sessionId, history) {
    const dbPath = resolveAgyConversationDbPath(sessionId);
    if (!existsSync(dbPath)) return;
    const steps = convertDshMessagesToAgySteps(history);
    if (!steps.length) return;
    return async () => {
      await waitForSqliteWalClear(dbPath);
      hydrateAgyConversationDb({ dbPath, sessionId, steps, requireEmpty: true });
    };
  },
};
