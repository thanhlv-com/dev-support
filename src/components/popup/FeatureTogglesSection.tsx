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
    title: '⚡ OpenAPI UI Viewer',
    description: 'Swagger UI, ReDoc & RapiDoc for YAML/JSON'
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
  swaggerDefaultUi: SwaggerDefaultUi;
  onToggle: (feature: PopupToggleableFeature, enabled: boolean) => void;
  onChangeSwaggerDefaultUi: (ui: SwaggerDefaultUi) => void;
}> = ({ features, swaggerDefaultUi, onToggle, onChangeSwaggerDefaultUi }) => (
  <div className="features-section">
    <h2>🎛️ Feature Controls</h2>
    <div className="popup-toggle-list">
      {FEATURE_ITEMS.map((item) => (
        <div key={item.key} className="popup-toggle-group">
          <label className="popup-toggle-row">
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
          {item.key === 'swaggerViewer' && features.swaggerViewer && (
            <div className="popup-sub-setting">
              <span className="popup-sub-setting__label">Default UI:</span>
              <div className="popup-segmented" role="group" aria-label="Default OpenAPI UI">
                <button
                  type="button"
                  className={`popup-segmented__btn ${swaggerDefaultUi === 'swagger' ? 'is-active' : ''}`}
                  onClick={() => onChangeSwaggerDefaultUi('swagger')}
                >
                  ⚡ Swagger
                </button>
                <button
                  type="button"
                  className={`popup-segmented__btn ${swaggerDefaultUi === 'redoc' ? 'is-active' : ''}`}
                  onClick={() => onChangeSwaggerDefaultUi('redoc')}
                >
                  📘 ReDoc
                </button>
                <button
                  type="button"
                  className={`popup-segmented__btn ${swaggerDefaultUi === 'rapidoc' ? 'is-active' : ''}`}
                  onClick={() => onChangeSwaggerDefaultUi('rapidoc')}
                >
                  🚀 RapiDoc
                </button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  </div>
);
