const FREEDIUM_BUTTON_ID = 'dev-support-freedium-btn';

const FREEDIUM_ICON_SVG = [
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">',
  '<path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  '<path d="M2 17L12 22L22 17" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  '<path d="M2 12L12 17L22 12" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  '</svg>'
].join('');

function trackFreediumRedirect(originalUrl: string, freediumUrl: string): void {
  try {
    chrome.runtime.sendMessage({
      action: 'trackEvent',
      event: 'freedium_redirect',
      data: { originalUrl, freediumUrl, timestamp: Date.now() } as AnalyticsData
    });
  } catch (error) {
    console.warn('Unable to report Freedium analytics:', error);
  }
}

export class FreediumButtonController {
  private buttonContainer: HTMLDivElement | null = null;

  public mount(): void {
    this.unmount();

    const container = document.createElement('div');
    container.id = FREEDIUM_BUTTON_ID;

    const button = document.createElement('div');
    button.className = 'freedium-button';
    button.title = 'Open in Freedium (Free Access)';
    button.innerHTML = FREEDIUM_ICON_SVG;

    const label = document.createElement('span');
    label.className = 'freedium-text';
    label.textContent = 'Free';
    button.appendChild(label);

    container.appendChild(button);
    container.addEventListener('click', (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      this.openInFreedium();
    });

    document.body.appendChild(container);
    this.buttonContainer = container;
  }

  public unmount(): void {
    this.buttonContainer?.remove();
    this.buttonContainer = null;
    document.getElementById(FREEDIUM_BUTTON_ID)?.remove();
  }

  private openInFreedium(): void {
    const originalUrl = window.location.href;
    const freediumUrl = `https://freedium.cfd/${originalUrl}`;

    if (this.buttonContainer) {
      this.buttonContainer.style.animation = 'freediumPulse 0.3s ease-out';
      setTimeout(() => {
        if (this.buttonContainer) {
          this.buttonContainer.style.animation = '';
        }
      }, 300);
    }

    window.open(freediumUrl, '_blank', 'noopener,noreferrer');
    trackFreediumRedirect(originalUrl, freediumUrl);
  }
}
