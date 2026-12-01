import React from 'react';

export type PopupToggleableFeature =
  | 'swaggerViewer'
  | 'jsonViewer'
  | 'freediumFeature'
  | 'imageDownloader';

export interface PopupFeatureFlags {
  swaggerViewer: boolean;
  jsonViewer: boolean;
  freediumFeature: boolean;
  imageDownloader: boolean;
}

interface FeatureItemConfig {
  key: PopupToggleableFeature;
  title: string;
  description: string;
}

const FEATURE_ITEMS: FeatureItemConfig[] = [
  {
    key: 'swaggerViewer',
    title: '⚡ Swagger / OpenAPI UI',
    description: 'Auto-render YAML, YML & JSON specs'
  },
  {
    key: 'jsonViewer',
    title: '📋 JSON Viewer',
    description: 'Format & search raw JSON responses'
  },
  {
    key: 'freediumFeature',
    title: '🌟 Medium Freedium',
    description: 'Quick redirect button on Medium pages'
  },
  {
    key: 'imageDownloader',
    title: '📸 Image Downloader',
    description: 'Floating zip-all button on webpages'
  }
];

export const FeatureTogglesSection: React.FC<{
  features: PopupFeatureFlags;
  onToggle: (feature: PopupToggleableFeature, enabled: boolean) => void;
}> = ({ features, onToggle }) => (
  <div className="features-section">
    <h2>🎛️ Feature Controls</h2>
    <div className="popup-toggle-list">
      {FEATURE_ITEMS.map((item) => (
        <label key={item.key} className="popup-toggle-row">
          <div className="popup-toggle-info">
            <span className="popup-toggle-title">{item.title}</span>
            <small className="popup-toggle-desc">{item.description}</small>
          </div>
          <span className="popup-switch">
            <input
              type="checkbox"
              checked={features[item.key]}
              onChange={(event) => onToggle(item.key, event.target.checked)}
            />
            <span className="popup-switch-slider" />
          </span>
        </label>
      ))}
    </div>
  </div>
);
