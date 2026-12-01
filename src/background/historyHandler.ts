import { shouldExcludeUrl } from '../utils/domain';
import { trackAnalyticsEvent } from './analyticsService';
import { ExtensionResponse } from './backgroundTypes';

interface HistoryDeletionSummary {
  deletedCount: number;
  skippedCount: number;
  totalFound: number;
  method: string;
  deleteAll: boolean;
}

const INTERVAL_MINUTES: Record<HistoryDeletionConfig['interval'], number> = {
  daily: 24 * 60,
  weekly: 7 * 24 * 60,
  monthly: 30 * 24 * 60
};

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_HISTORY_RESULTS = 10000;

async function deleteUrlsIndividually(
  items: chrome.history.HistoryItem[],
  excludePatterns: string[]
): Promise<{ deletedCount: number; skippedCount: number }> {
  let deletedCount = 0;
  let skippedCount = 0;

  for (const historyItem of items) {
    const itemUrl = historyItem.url;
    if (!itemUrl || shouldExcludeUrl(itemUrl, excludePatterns)) {
      skippedCount++;
      continue;
    }

    try {
      await chrome.history.deleteUrl({ url: itemUrl });
      deletedCount++;
    } catch (error) {
      console.error('Error deleting history item:', itemUrl, error);
      skippedCount++;
    }
  }

  return { deletedCount, skippedCount };
}

async function executeHistoryDeletion(config: HistoryDeletionConfig): Promise<HistoryDeletionSummary> {
  if (!chrome.history) {
    throw new Error('History API not available - missing permission');
  }

  const isDeleteAll = config.retentionDays === 0;
  const cutoffTime = isDeleteAll ? Date.now() : Date.now() - config.retentionDays * DAY_MS;
  const historyItems = await chrome.history.search({
    text: '',
    startTime: 0,
    endTime: cutoffTime,
    maxResults: MAX_HISTORY_RESULTS
  });

  if (historyItems.length === 0) {
    return { deletedCount: 0, skippedCount: 0, totalFound: 0, method: 'none', deleteAll: isDeleteAll };
  }

  const hasExclusions = config.excludePatterns.length > 0;
  if (!hasExclusions) {
    try {
      if (isDeleteAll) {
        await chrome.history.deleteAll();
      } else {
        await chrome.history.deleteRange({ startTime: 0, endTime: cutoffTime });
      }
      return {
        deletedCount: historyItems.length,
        skippedCount: 0,
        totalFound: historyItems.length,
        method: isDeleteAll ? 'deleteAll' : 'bulk',
        deleteAll: isDeleteAll
      };
    } catch (bulkError) {
      console.error('Bulk history deletion failed, falling back to per-URL deletion:', bulkError);
    }
  }

  const { deletedCount, skippedCount } = await deleteUrlsIndividually(
    historyItems,
    config.excludePatterns
  );
  return {
    deletedCount,
    skippedCount,
    totalFound: historyItems.length,
    method: isDeleteAll ? 'individual_delete_all' : 'individual',
    deleteAll: isDeleteAll
  };
}

export async function setupHistoryDeletionAlarms(): Promise<void> {
  try {
    const result = (await chrome.storage.sync.get(['historyDeletion'])) as {
      historyDeletion?: HistoryDeletionConfig;
    };
    const historyConfig = result.historyDeletion;

    await chrome.alarms.clear('historyDeletion');
    if (!historyConfig?.enabled) {
      return;
    }

    const periodInMinutes = INTERVAL_MINUTES[historyConfig.interval] ?? INTERVAL_MINUTES.weekly;
    chrome.alarms.create('historyDeletion', { periodInMinutes });

    if (historyConfig.deleteOnStartup) {
      await performScheduledHistoryDeletion();
    }
  } catch (error) {
    console.error('Error setting up history deletion alarms:', error);
  }
}

export async function performScheduledHistoryDeletion(): Promise<void> {
  try {
    const result = (await chrome.storage.sync.get(['historyDeletion'])) as {
      historyDeletion?: HistoryDeletionConfig;
    };
    const historyConfig = result.historyDeletion;

    if (!historyConfig?.enabled) {
      return;
    }

    const summary = await executeHistoryDeletion(historyConfig);
    trackAnalyticsEvent('history_deletion_scheduled', {
      ...summary,
      retentionDays: historyConfig.retentionDays,
      interval: historyConfig.interval,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('Error performing scheduled history deletion:', error);
  }
}

export async function handleSaveHistoryConfig(
  config: HistoryDeletionConfig,
  sendResponse: (response: ExtensionResponse) => void
): Promise<void> {
  try {
    await chrome.storage.sync.set({ historyDeletion: config });
    await setupHistoryDeletionAlarms();
    sendResponse({ success: true });
  } catch (error) {
    console.error('Error saving history deletion configuration:', error);
    sendResponse({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

export async function handleDeleteHistoryNow(
  config: HistoryDeletionConfig,
  sendResponse: (response: ExtensionResponse) => void
): Promise<void> {
  try {
    const summary = await executeHistoryDeletion(config);
    trackAnalyticsEvent('history_deletion_manual', {
      ...summary,
      retentionDays: config.retentionDays,
      timestamp: Date.now()
    });
    sendResponse({ success: true, data: summary });
  } catch (error) {
    console.error('Error performing immediate history deletion:', error);
    sendResponse({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

export async function handleGetHistoryStats(
  sendResponse: (response: ExtensionResponse) => void
): Promise<void> {
  try {
    const allHistory = await chrome.history.search({ text: '', maxResults: MAX_HISTORY_RESULTS });
    const recentHistory = await chrome.history.search({
      text: '',
      startTime: Date.now() - 30 * DAY_MS,
      maxResults: MAX_HISTORY_RESULTS
    });

    sendResponse({
      success: true,
      data: {
        totalItems: allHistory.length,
        recentItems: recentHistory.length,
        oldestItem: allHistory.length > 0 ? allHistory[allHistory.length - 1] : null
      }
    });
  } catch (error) {
    console.error('Error getting history stats:', error);
    sendResponse({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}
