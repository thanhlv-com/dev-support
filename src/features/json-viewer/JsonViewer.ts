import { escapeRegExp } from '../../utils/domain';
import {
  buildComplexNodeHeader,
  buildErrorElement,
  buildFormattedView,
  buildSimpleNodeElement,
  buildToolbarElement,
  JsonNode,
  JsonViewerOptions,
  RenderNodeContext
} from './JsonNodeRenderer';

export function buildHighlightedFragment(text: string, searchTerm: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  if (!searchTerm) {
    fragment.appendChild(document.createTextNode(text));
    return fragment;
  }

  const regex = new RegExp(`(${escapeRegExp(searchTerm)})`, 'gi');
  const parts = text.split(regex);

  parts.forEach((part, index) => {
    if (index % 2 === 1) {
      const mark = document.createElement('mark');
      mark.className = 'json-viewer__highlighted';
      mark.textContent = part;
      fragment.appendChild(mark);
    } else if (part) {
      fragment.appendChild(document.createTextNode(part));
    }
  });

  return fragment;
}

export class JsonViewer {
  private container: HTMLElement;
  private jsonData: unknown;
  private options: JsonViewerOptions;
  private searchTerm = '';
  private expandedPaths: Set<string> = new Set();
  private isFormattedView = false;

  constructor(container: HTMLElement, jsonData: unknown, options: JsonViewerOptions = {}) {
    this.container = container;
    this.jsonData = jsonData;
    this.options = {
      theme: 'dark',
      collapsible: true,
      searchable: true,
      copyable: true,
      formattable: true,
      ...options
    };

    this.addAllPaths(this.jsonData, '');
    this.render();
  }

  public updateData(jsonData: unknown): void {
    this.jsonData = jsonData;
    this.render();
  }

  public destroy(): void {
    this.container.replaceChildren();
    this.expandedPaths.clear();
  }

  private render(): void {
    this.container.replaceChildren();
    this.container.className = `json-viewer json-viewer--${this.options.theme}`;

    if (this.options.searchable || this.options.copyable || this.options.formattable) {
      const toolbar = buildToolbarElement(this.options, this.isFormattedView, {
        onSearch: (term) => {
          this.searchTerm = term;
          this.highlightSearch();
        },
        onCopy: () => {
          void this.copyToClipboard();
        },
        onToggleFormat: () => this.toggleFormat(),
        onExpandAll: () => this.expandAll(),
        onCollapseAll: () => this.collapseAll()
      });
      this.container.appendChild(toolbar);
    }

    const jsonContainer = document.createElement('div');
    jsonContainer.className = 'json-viewer__content';

    try {
      if (this.isFormattedView) {
        jsonContainer.appendChild(buildFormattedView(this.jsonData));
      } else {
        this.renderJsonNode({ container: jsonContainer, value: this.jsonData, key: '', path: '' });
      }
    } catch (error) {
      console.error('Failed to render JSON data:', error);
      jsonContainer.appendChild(buildErrorElement('Invalid JSON data'));
    }

    this.container.appendChild(jsonContainer);
  }

  private renderJsonNode(context: RenderNodeContext): void {
    const node = this.createJsonNode(context);
    const element = document.createElement('div');
    element.className = 'json-viewer__node';
    element.dataset.path = node.path;

    if (node.type === 'object' || node.type === 'array') {
      this.appendComplexNode(element, node);
    } else {
      element.appendChild(buildSimpleNodeElement(node));
    }

    context.container.appendChild(element);
  }

  private createJsonNode(context: RenderNodeContext): JsonNode {
    const fullPath = context.path ? `${context.path}.${context.key}` : context.key;
    if (context.value === null) {
      return { key: context.key, value: null, type: 'null', path: fullPath };
    }

    const type = Array.isArray(context.value) ? 'array' : typeof context.value;
    return {
      key: context.key,
      value: context.value,
      type: type as JsonNode['type'],
      expanded: this.expandedPaths.has(fullPath),
      path: fullPath
    };
  }

  private appendComplexNode(element: HTMLElement, node: JsonNode): void {
    const header = buildComplexNodeHeader(
      node,
      Boolean(this.options.collapsible),
      (path) => this.toggleNode(path)
    );
    element.appendChild(header);

    if (!node.expanded && this.options.collapsible) {
      return;
    }

    const content = document.createElement('div');
    content.className = 'json-viewer__node-content';

    const entries = node.type === 'array'
      ? (node.value as unknown[]).map((val, idx): [string, unknown] => [String(idx), val])
      : Object.entries(node.value as Record<string, unknown>);

    entries.forEach(([key, value]) => {
      this.renderJsonNode({ container: content, value, key, path: node.path });
    });

    element.appendChild(content);
  }

  private toggleNode(path: string): void {
    if (this.expandedPaths.has(path)) {
      this.expandedPaths.delete(path);
    } else {
      this.expandedPaths.add(path);
    }
    this.render();
  }

  private expandAll(): void {
    this.expandedPaths.clear();
    this.addAllPaths(this.jsonData, '');
    this.render();
  }

  private collapseAll(): void {
    this.expandedPaths.clear();
    this.render();
  }

  private addAllPaths(value: unknown, currentPath: string): void {
    if (typeof value !== 'object' || value === null) {
      return;
    }

    this.expandedPaths.add(currentPath);
    Object.entries(value as Record<string, unknown>).forEach(([key, child]) => {
      const nextPath = currentPath ? `${currentPath}.${key}` : key;
      this.addAllPaths(child, nextPath);
    });
  }

  private highlightSearch(): void {
    if (this.isFormattedView) {
      const preElement = this.container.querySelector('.json-viewer__formatted-text');
      if (!preElement) {
        return;
      }
      const rawText = JSON.stringify(this.jsonData, null, 2);
      preElement.replaceChildren(buildHighlightedFragment(rawText, this.searchTerm));
      return;
    }

    const nodes = this.container.querySelectorAll('.json-viewer__key, .json-viewer__value');
    nodes.forEach((node) => {
      const text = (node.textContent || '').toLowerCase();
      const matched = Boolean(this.searchTerm) && text.includes(this.searchTerm);
      node.classList.toggle('json-viewer__highlighted', matched);
    });
  }

  private async copyToClipboard(): Promise<void> {
    const copyButton = this.container.querySelector('.json-viewer__copy-btn') as HTMLElement | null;
    try {
      const jsonString = JSON.stringify(this.jsonData, null, 2);
      await navigator.clipboard.writeText(jsonString);

      if (!copyButton) {
        return;
      }

      const originalLabel = copyButton.textContent || '📋 Copy JSON';
      copyButton.textContent = '✅ Copied!';
      setTimeout(() => {
        copyButton.textContent = originalLabel;
      }, 2000);
    } catch (error) {
      console.error('Failed to copy JSON:', error);
      if (copyButton) {
        copyButton.textContent = '❌ Copy failed';
      }
    }
  }

  private toggleFormat(): void {
    this.isFormattedView = !this.isFormattedView;
    this.render();
  }
}
