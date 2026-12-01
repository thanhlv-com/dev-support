interface AnalyticsStorage {
  analytics?: ChromeAnalyticsEvent[];
}

const MAX_ANALYTICS_EVENTS = 100;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function trackAnalyticsEvent(event: string, data: unknown): void {
  chrome.storage.local.get(['analytics'], (rawResult) => {
    const result = rawResult as AnalyticsStorage;
    const analytics: ChromeAnalyticsEvent[] = Array.isArray(result.analytics)
      ? [...result.analytics]
      : [];

    analytics.push({
      event,
      data,
      timestamp: Date.now(),
      userAgent: navigator.userAgent
    });

    const trimmed = analytics.length > MAX_ANALYTICS_EVENTS
      ? analytics.slice(analytics.length - MAX_ANALYTICS_EVENTS)
      : analytics;

    chrome.storage.local.set({ analytics: trimmed });
  });
}

export function cleanupOldAnalytics(): void {
  chrome.storage.local.get(['analytics'], (rawResult) => {
    const result = rawResult as AnalyticsStorage;
    const analytics: ChromeAnalyticsEvent[] = Array.isArray(result.analytics)
      ? result.analytics
      : [];
    const cutoff = Date.now() - SEVEN_DAYS_MS;
    const cleaned = analytics.filter((entry) => entry.timestamp > cutoff);

    if (cleaned.length !== analytics.length) {
      chrome.storage.local.set({ analytics: cleaned });
    }
  });
}
