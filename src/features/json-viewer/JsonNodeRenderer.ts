export interface JsonNode {
  key?: string;
  value: unknown;
  type: 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';
  expanded?: boolean;
  path: string;
}

export interface JsonViewerOptions {
  theme?: 'dark' | 'light';
  collapsible?: boolean;
  searchable?: boolean;
  copyable?: boolean;
  formattable?: boolean;
}

export interface RenderNodeContext {
  container: HTMLElement;
  value: unknown;
  key: string;
  path: string;
}

export interface ToolbarCallbacks {
  onSearch: (term: string) => void;
  onCopy: () => void;
  onToggleFormat: () => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
}

function createButton(className: string, label: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.className = className;
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

export function buildToolbarElement(
  options: JsonViewerOptions,
  isFormattedView: boolean,
  callbacks: ToolbarCallbacks
): HTMLElement {
  const toolbar = document.createElement('div');
  toolbar.className = 'json-viewer__toolbar';

  if (options.searchable) {
    const searchContainer = document.createElement('div');
    searchContainer.className = 'json-viewer__search';
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.placeholder = 'Search JSON...';
    searchInput.className = 'json-viewer__search-input';
    searchInput.addEventListener('input', (event) => {
      callbacks.onSearch((event.target as HTMLInputElement).value.toLowerCase());
    });
    searchContainer.appendChild(searchInput);
    toolbar.appendChild(searchContainer);
  }

  if (options.copyable) {
    toolbar.appendChild(createButton('json-viewer__copy-btn', '📋 Copy JSON', callbacks.onCopy));
  }

  if (options.formattable) {
    const label = isFormattedView ? '🌳 Tree View' : '📄 Format JSON';
    toolbar.appendChild(createButton('json-viewer__format-btn', label, callbacks.onToggleFormat));
  }

  if (!isFormattedView) {
    toolbar.appendChild(createButton('json-viewer__expand-btn', '⬇️ Expand All', callbacks.onExpandAll));
    toolbar.appendChild(createButton('json-viewer__collapse-btn', '⬆️ Collapse All', callbacks.onCollapseAll));
  }

  return toolbar;
}

export function buildFormattedView(jsonData: unknown): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'json-viewer__formatted-container';

  const preElement = document.createElement('pre');
  preElement.className = 'json-viewer__formatted-text';
  preElement.textContent = JSON.stringify(jsonData, null, 2);

  wrapper.appendChild(preElement);
  return wrapper;
}

export function buildErrorElement(message: string): HTMLElement {
  const errorElement = document.createElement('div');
  errorElement.className = 'json-viewer__error';
  errorElement.textContent = message;
  return errorElement;
}

export function buildSimpleNodeElement(node: JsonNode): HTMLElement {
  const nodeContent = document.createElement('div');
  nodeContent.className = 'json-viewer__simple-node';

  if (node.key) {
    const keySpan = document.createElement('span');
    keySpan.className = 'json-viewer__key';
    keySpan.textContent = `"${node.key}": `;
    nodeContent.appendChild(keySpan);
  }

  const valueSpan = document.createElement('span');
  valueSpan.className = `json-viewer__value json-viewer__value--${node.type}`;
  valueSpan.textContent = node.type === 'string' ? `"${String(node.value)}"` : String(node.value);

  nodeContent.appendChild(valueSpan);
  return nodeContent;
}

export function buildComplexNodeHeader(
  node: JsonNode,
  collapsible: boolean,
  onToggle: (path: string) => void
): HTMLElement {
  const header = document.createElement('div');
  header.className = 'json-viewer__node-header';

  if (collapsible) {
    const toggle = document.createElement('span');
    toggle.className = `json-viewer__toggle ${node.expanded ? 'json-viewer__toggle--expanded' : ''}`;
    toggle.textContent = node.expanded ? '▼' : '▶';
    toggle.addEventListener('click', () => onToggle(node.path));
    header.appendChild(toggle);
  }

  if (node.key) {
    const keySpan = document.createElement('span');
    keySpan.className = 'json-viewer__key';
    keySpan.textContent = `"${node.key}": `;
    header.appendChild(keySpan);
  }

  const typeInfo = document.createElement('span');
  typeInfo.className = 'json-viewer__type-info';
  typeInfo.textContent = node.type === 'array'
    ? `Array[${(node.value as unknown[]).length}]`
    : `Object{${Object.keys(node.value as Record<string, unknown>).length}}`;

  header.appendChild(typeInfo);
  return header;
}
