import { useEffect, useState } from 'react';
import {
  PopupFeatureFlags,
  PopupToggleableFeature
} from './FeatureTogglesSection';
import {
  collectAndZipTabImages,
  deleteHistoryByRetention,
  executeTabStorageAction,
  loadActiveFeatureSummary,
  persistAndBroadcastFeatureToggle,
  requestTabCapture
} from './popupTabActions';

export interface PopupStatusSummary {
  currentUrl: string;
  activeCount: number;
}

export interface PopupStorageSummary {
  domain: string;
  cookies: number;
  localStorage: number;
  sessionStorage: number;
  indexedDB: number;
  total: number;
}

export interface ActionBannerStatus {
  message: string;
  type: 'loading' | 'success' | 'error';
}

export function usePopupController() {
  const [status, setStatus] = useState<PopupStatusSummary>({
    currentUrl: 'Loading...',
    activeCount: 0
  });
  const [featureFlags, setFeatureFlags] = useState<PopupFeatureFlags>({
    swaggerViewer: true,
    jsonViewer: true,
    freediumFeature: true,
    imageDownloader: true
  });
  const [storageData, setStorageData] = useState<PopupStorageSummary | null>(null);
  const [captureStatus, setCaptureStatus] = useState<ActionBannerStatus | null>(null);
  const [currentTab, setCurrentTab] = useState<chrome.tabs.Tab | null>(null);
  const [imageDownloadStatus, setImageDownloadStatus] = useState<ActionBannerStatus | null>(null);

  const loadCurrentTab = async (): Promise<chrome.tabs.Tab | null> => {
    try {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const resolvedTab = activeTab || (await chrome.tabs.query({ currentWindow: true }))[0] || null;
      setCurrentTab(resolvedTab);
      setStatus((prev) => ({ ...prev, currentUrl: resolvedTab?.url || 'Unknown' }));
      return resolvedTab;
    } catch (error) {
      console.error('Error loading current tab:', error);
      setCurrentTab(null);
      setStatus((prev) => ({ ...prev, currentUrl: 'Error loading URL' }));
      return null;
    }
  };

  const updateActiveCount = async (): Promise<void> => {
    try {
      const { flags, activeCount } = await loadActiveFeatureSummary();
      setFeatureFlags(flags);
      setStatus((prev) => ({ ...prev, activeCount }));
    } catch (error) {
      console.error('Error updating active count:', error);
      setStatus((prev) => ({ ...prev, activeCount: 0 }));
    }
  };

  const updateStorageCount = async (tab: chrome.tabs.Tab | null = currentTab): Promise<void> => {
    if (!tab?.url) {
      return;
    }

    try {
      const response = await chrome.runtime.sendMessage({
        action: 'getStorageCount',
        url: tab.url,
        tabId: tab.id
      });
      setStorageData(response?.success ? response.data : null);
    } catch (error) {
      console.error('Error updating storage count:', error);
      setStorageData(null);
    }
  };

  useEffect(() => {
    void loadCurrentTab();
    void updateActiveCount();
  }, []);

  useEffect(() => {
    if (currentTab) {
      void updateStorageCount(currentTab);
    }
  }, [currentTab]);

  const handleScreenCapture = async (fullPage: boolean): Promise<void> => {
    try {
      const tab = await loadCurrentTab();
      if (!tab?.id) {
        setCaptureStatus({ message: 'No active tab found - please refresh the extension', type: 'error' });
        return;
      }

      setCaptureStatus({ message: 'Capturing screenshot...', type: 'loading' });
      const response = await requestTabCapture(tab, fullPage);

      if (response?.success) {
        setCaptureStatus({ message: 'Screenshot captured and downloaded!', type: 'success' });
        setTimeout(() => setCaptureStatus(null), 4000);
      } else {
        setCaptureStatus({ message: response?.error || 'Capture failed', type: 'error' });
      }
    } catch (error) {
      console.error('Screen capture error:', error);
      setCaptureStatus({ message: 'Failed to capture screenshot', type: 'error' });
    }
  };

  const handleDeleteHistory = async (retentionDays: number, description: string): Promise<void> => {
    const confirmMessage = retentionDays === 0
      ? '⚠️ Are you sure you want to delete ALL browser history? This action cannot be undone.'
      : `Delete all browser history older than ${retentionDays} days?`;

    if (!confirm(confirmMessage)) {
      return;
    }

    try {
      const result = await deleteHistoryByRetention(retentionDays);
      if (!result.success) {
        alert(result.error || `Failed to delete ${description}`);
        return;
      }
      alert(`✅ ${description} deleted! ${result.deletedCount} items removed`);
      await updateActiveCount();
    } catch (error) {
      console.error('Quick deletion error:', error);
      alert(`Failed to delete ${description}`);
    }
  };

  const handleStorageAction = async (action: 'export' | 'clear'): Promise<void> => {
    if (!currentTab?.url) {
      alert('No active tab found');
      return;
    }

    if (action === 'clear') {
      const hostname = new URL(currentTab.url).hostname;
      if (!confirm(`Clear all storage data (cookies, localStorage, sessionStorage, IndexedDB) for ${hostname}?`)) {
        return;
      }
    }

    try {
      const message = await executeTabStorageAction(currentTab, action);
      alert(message);
      await updateStorageCount();
    } catch (error) {
      console.error(`Storage ${action} error:`, error);
      alert(error instanceof Error ? error.message : `Failed to ${action} storage`);
    }
  };

  const handleImageDownload = async (): Promise<void> => {
    if (!currentTab?.id) {
      setImageDownloadStatus({ message: 'No active tab found', type: 'error' });
      return;
    }

    try {
      setImageDownloadStatus({ message: 'Collecting images...', type: 'loading' });
      const progress = await collectAndZipTabImages(currentTab.id, (message) => {
        setImageDownloadStatus({ message, type: 'loading' });
      });

      if (!progress) {
        setImageDownloadStatus({ message: 'No images found on this page', type: 'error' });
        setTimeout(() => setImageDownloadStatus(null), 3000);
        return;
      }

      const failedSuffix = progress.failed > 0 ? ` (${progress.failed} failed)` : '';
      setImageDownloadStatus({
        message: `Zip created! ${progress.completed} images included${failedSuffix}`,
        type: 'success'
      });
      setTimeout(() => setImageDownloadStatus(null), 4000);
    } catch (error) {
      console.error('Image download error:', error);
      setImageDownloadStatus({
        message: error instanceof Error ? error.message : 'Failed to download images',
        type: 'error'
      });
      setTimeout(() => setImageDownloadStatus(null), 3000);
    }
  };

  const handleToggleFeature = async (
    feature: PopupToggleableFeature,
    enabled: boolean
  ): Promise<void> => {
    setFeatureFlags((prev) => ({ ...prev, [feature]: enabled }));
    try {
      await persistAndBroadcastFeatureToggle(feature, enabled);
      await updateActiveCount();
    } catch (error) {
      console.error(`Error toggling ${feature}:`, error);
      setFeatureFlags((prev) => ({ ...prev, [feature]: !enabled }));
    }
  };

  const openSettings = (): void => {
    chrome.runtime.openOptionsPage();
  };

  return {
    status,
    featureFlags,
    storageData,
    captureStatus,
    imageDownloadStatus,
    handleToggleFeature,
    handleScreenCapture,
    handleImageDownload,
    handleStorageAction,
    handleDeleteHistory,
    openSettings
  };
}
