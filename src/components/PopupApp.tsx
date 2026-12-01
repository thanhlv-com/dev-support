import React from 'react';
import { FeatureTogglesSection } from './popup/FeatureTogglesSection';
import {
  HistorySection,
  ImageDownloadSection,
  QuickActionsSection,
  StorageSection
} from './popup/PopupSections';
import { usePopupController } from './popup/usePopupController';

const PopupApp: React.FC = () => {
  const {
    status,
    featureFlags,
    swaggerDefaultUi,
    storageData,
    captureStatus,
    imageDownloadStatus,
    handleToggleFeature,
    handleChangeSwaggerDefaultUi,
    handleScreenCapture,
    handleImageDownload,
    handleStorageAction,
    handleDeleteHistory,
    openSettings
  } = usePopupController();

  return (
    <div className="container">
      <header className="header">
        <h1>🛠️ Dev Support</h1>
        <p className="subtitle">Admin Panel</p>
      </header>

      <main className="main-content">
        <div className="admin-section">
          <FeatureTogglesSection
            features={featureFlags}
            swaggerDefaultUi={swaggerDefaultUi}
            onToggle={(feature, enabled) => {
              void handleToggleFeature(feature, enabled);
            }}
            onChangeSwaggerDefaultUi={(ui) => {
              void handleChangeSwaggerDefaultUi(ui);
            }}
          />
          <QuickActionsSection
            captureStatus={captureStatus}
            onCapture={(fullPage) => {
              void handleScreenCapture(fullPage);
            }}
          />
          <ImageDownloadSection
            imageDownloadStatus={imageDownloadStatus}
            onDownloadImages={() => {
              void handleImageDownload();
            }}
          />
          <StorageSection
            storageData={storageData}
            onStorageAction={(action) => {
              void handleStorageAction(action);
            }}
          />
          <HistorySection
            onDeleteHistory={(days, label) => {
              void handleDeleteHistory(days, label);
            }}
            onOpenSettings={openSettings}
          />
        </div>

        <div className="status-section">
          <h2>Status</h2>
          <div className="status-item">
            <span className="status-label">Active Features:</span>
            <span className="status-value">{status.activeCount}</span>
          </div>
          <div className="status-item">
            <span className="status-label">Current URL:</span>
            <span className="status-value">{status.currentUrl}</span>
          </div>
        </div>
      </main>

      <footer className="footer">
        <p>v2.0.0 | Feature Manager</p>
      </footer>
    </div>
  );
};

export default PopupApp;
