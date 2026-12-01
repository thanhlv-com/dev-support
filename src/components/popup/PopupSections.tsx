import React from 'react';
import { ActionBannerStatus, PopupStorageSummary } from './usePopupController';

function formatStorageBreakdown(storageData: PopupStorageSummary | null): string {
  if (!storageData) {
    return 'Cookies • localStorage • sessionStorage';
  }

  const parts: string[] = [];
  if (storageData.cookies > 0) parts.push(`${storageData.cookies} cookies`);
  if (storageData.localStorage > 0) parts.push(`${storageData.localStorage} localStorage`);
  if (storageData.sessionStorage > 0) parts.push(`${storageData.sessionStorage} sessionStorage`);
  if (storageData.indexedDB > 0) parts.push(`${storageData.indexedDB} IndexedDB`);
  return parts.length === 0 ? 'No storage data found' : parts.join(' • ');
}

export const QuickActionsSection: React.FC<{
  captureStatus: ActionBannerStatus | null;
  onCapture: (fullPage: boolean) => void;
}> = ({ captureStatus, onCapture }) => (
  <div className="action-section">
    <h2>Quick Actions</h2>
    <div className="action-buttons">
      <button
        className="btn action-btn action-btn--primary"
        onClick={() => onCapture(true)}
        disabled={Boolean(captureStatus)}
      >
        <span>📸 Capture Full Page</span>
      </button>
      <button
        className="btn action-btn action-btn--secondary"
        onClick={() => onCapture(false)}
        disabled={Boolean(captureStatus)}
      >
        <span>📷 Capture Visible Area</span>
      </button>
    </div>
    {captureStatus && (
      <div className={`capture-status capture-status--${captureStatus.type}`}>
        <span className="capture-status-text">{captureStatus.message}</span>
      </div>
    )}
  </div>
);

export const ImageDownloadSection: React.FC<{
  imageDownloadStatus: ActionBannerStatus | null;
  onDownloadImages: () => void;
}> = ({ imageDownloadStatus, onDownloadImages }) => (
  <div className="image-section">
    <h2>📸 Image Download</h2>
    <div className="image-actions">
      <button
        className="btn image-btn image-btn--primary"
        onClick={onDownloadImages}
        disabled={Boolean(imageDownloadStatus)}
      >
        <span>📦 Download Images as Zip</span>
      </button>
    </div>
    {imageDownloadStatus && (
      <div className={`image-status image-status--${imageDownloadStatus.type}`}>
        <span className="image-status-text">{imageDownloadStatus.message}</span>
      </div>
    )}
    <div className="image-info">
      <small className="image-info-text">
        Downloads all images from the current page (≥32px) as a single zip file
      </small>
    </div>
  </div>
);

export const StorageSection: React.FC<{
  storageData: PopupStorageSummary | null;
  onStorageAction: (action: 'export' | 'clear') => void;
}> = ({ storageData, onStorageAction }) => (
  <div className="storage-section">
    <h2>💾 Storage Management</h2>
    <div className="storage-actions">
      <button className="btn storage-btn storage-btn--primary" onClick={() => onStorageAction('export')}>
        <span>📤 Export All Storage</span>
      </button>
      <button className="btn storage-btn storage-btn--danger" onClick={() => onStorageAction('clear')}>
        <span>🧹 Clear All Storage</span>
      </button>
    </div>
    <div className="storage-info">
      <div className="storage-counts">
        <span className="storage-count">
          {storageData ? `${storageData.total} items for ${storageData.domain}` : 'Loading storage info...'}
        </span>
      </div>
      <div className="storage-details">
        <small className="storage-details-text">{formatStorageBreakdown(storageData)}</small>
      </div>
    </div>
  </div>
);

export const HistorySection: React.FC<{
  onDeleteHistory: (retentionDays: number, description: string) => void;
  onOpenSettings: () => void;
}> = ({ onDeleteHistory, onOpenSettings }) => (
  <div className="quick-section">
    <h2>🗑️ Quick History Actions</h2>
    <div className="quick-actions">
      <button className="btn quick-btn quick-btn--danger" onClick={() => onDeleteHistory(0, 'ALL HISTORY')}>
        <span>🗑️ Delete ALL History</span>
      </button>
      <button className="btn quick-btn quick-btn--warning" onClick={() => onDeleteHistory(30, '30+ day old history')}>
        <span>🕐 Delete 30+ Days Old</span>
      </button>
      <button className="btn quick-btn quick-btn--warning" onClick={() => onDeleteHistory(7, '7+ day old history')}>
        <span>📅 Delete 7+ Days Old</span>
      </button>
    </div>
    <div className="quick-info">
      <div className="info-icon">⚙️</div>
      <div className="info-text">
        <strong>Need more control?</strong> Go to Extension Settings for advanced configuration,
        scheduling, and exclusion patterns.
      </div>
    </div>
    <div className="quick-actions">
      <button className="btn quick-btn quick-btn--secondary" onClick={onOpenSettings}>
        <span>⚙️ Open Settings</span>
      </button>
    </div>
  </div>
);
