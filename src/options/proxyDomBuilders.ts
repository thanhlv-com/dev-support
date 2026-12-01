const PROXY_TYPES: Array<{ value: ProxyProfile['proxyType']; label: string }> = [
  { value: 'http', label: 'HTTP' },
  { value: 'https', label: 'HTTPS' },
  { value: 'socks4', label: 'SOCKS4' },
  { value: 'socks5', label: 'SOCKS5' }
];

export interface ProfileCardCallbacks {
  onTest: (profileId: string) => void;
  onRemove: (profileId: string) => void;
}

export interface RuleCardCallbacks {
  onTest: (ruleId: string) => void;
  onRemove: (ruleId: string) => void;
}

function createFieldWrapper(labelText: string, control: HTMLElement, fullWidth = false): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.className = fullWidth ? 'config-item full-width' : 'config-item';
  const label = document.createElement('label');
  label.textContent = labelText;
  wrapper.append(label, control);
  return wrapper;
}

interface InputFieldConfig {
  className: string;
  type: string;
  value: string;
  placeholder?: string;
}

function createInputField(config: InputFieldConfig): HTMLInputElement {
  const input = document.createElement('input');
  input.type = config.type;
  input.className = config.className;
  input.value = config.value;
  input.placeholder = config.placeholder || '';
  return input;
}

function createActionButton(className: string, text: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.className = className;
  button.textContent = text;
  button.addEventListener('click', onClick);
  return button;
}

export function populateProfileSelect(
  selectElement: HTMLSelectElement,
  profiles: ProxyProfile[],
  selectedProfileId?: string
): void {
  selectElement.replaceChildren();

  const defaultOption = document.createElement('option');
  defaultOption.value = '';
  defaultOption.textContent = 'Select a profile...';
  selectElement.appendChild(defaultOption);

  profiles.forEach((profile) => {
    const option = document.createElement('option');
    option.value = profile.id;
    option.textContent = `${profile.name} (${profile.proxyType.toUpperCase()} ${profile.host}:${profile.port})`;
    option.selected = profile.id === selectedProfileId;
    selectElement.appendChild(option);
  });
}

export function buildProxyProfileCard(
  profile: ProxyProfile,
  callbacks: ProfileCardCallbacks
): HTMLElement {
  const card = document.createElement('div');
  card.className = 'proxy-profile';
  card.dataset.profileId = profile.id;

  const header = document.createElement('div');
  header.className = 'proxy-profile-header';

  const info = document.createElement('div');
  info.className = 'proxy-profile-info';
  const nameInput = createInputField({
    className: 'profile-name',
    type: 'text',
    value: profile.name,
    placeholder: 'Profile name'
  });
  const details = document.createElement('span');
  details.className = 'profile-details';
  details.textContent = `${profile.proxyType.toUpperCase()} ${profile.host}:${profile.port}`;
  info.append(nameInput, details);

  const actions = document.createElement('div');
  actions.className = 'proxy-profile-actions';
  actions.append(
    createActionButton('config-btn config-btn--secondary test-profile', '🧪 Test', () => callbacks.onTest(profile.id)),
    createActionButton('config-btn config-btn--danger remove-profile', '🗑️ Remove', () => callbacks.onRemove(profile.id))
  );
  header.append(info, actions);

  const typeSelect = document.createElement('select');
  typeSelect.className = 'config-select profile-type';
  PROXY_TYPES.forEach((opt) => {
    const option = document.createElement('option');
    option.value = opt.value;
    option.textContent = opt.label;
    option.selected = profile.proxyType === opt.value;
    typeSelect.appendChild(option);
  });

  const portInput = createInputField({
    className: 'config-input profile-port',
    type: 'number',
    value: String(profile.port)
  });
  portInput.min = '1';
  portInput.max = '65535';

  const grid = document.createElement('div');
  grid.className = 'config-grid';
  grid.append(
    createFieldWrapper('Type:', typeSelect),
    createFieldWrapper('Host:', createInputField({ className: 'config-input profile-host', type: 'text', value: profile.host, placeholder: '127.0.0.1' })),
    createFieldWrapper('Port:', portInput),
    createFieldWrapper('Username:', createInputField({ className: 'config-input profile-username', type: 'text', value: profile.username || '', placeholder: 'optional' })),
    createFieldWrapper('Password:', createInputField({ className: 'config-input profile-password', type: 'password', value: profile.password || '', placeholder: 'optional' })),
    createFieldWrapper('Description:', createInputField({ className: 'config-input profile-description', type: 'text', value: profile.description || '', placeholder: 'Optional description' }), true)
  );

  const body = document.createElement('div');
  body.className = 'proxy-profile-config';
  body.appendChild(grid);

  card.append(header, body);
  return card;
}
export function buildProxyRuleCard(
  rule: ProxyRule,
  profiles: ProxyProfile[],
  callbacks: RuleCardCallbacks
): HTMLElement {
  const card = document.createElement('div');
  card.className = 'proxy-rule';
  card.dataset.ruleId = rule.id;

  const header = document.createElement('div');
  header.className = 'proxy-rule-header';

  const info = document.createElement('div');
  info.className = 'proxy-rule-info';
  const nameInput = createInputField({
    className: 'rule-name',
    type: 'text',
    value: rule.name,
    placeholder: 'Rule name'
  });

  const toggleLabel = document.createElement('label');
  toggleLabel.className = 'toggle-switch';
  const enabledCheckbox = document.createElement('input');
  enabledCheckbox.type = 'checkbox';
  enabledCheckbox.className = 'rule-enabled';
  enabledCheckbox.checked = rule.enabled;
  const slider = document.createElement('span');
  slider.className = 'slider';
  toggleLabel.append(enabledCheckbox, slider);
  info.append(nameInput, toggleLabel);

  const actions = document.createElement('div');
  actions.className = 'proxy-rule-actions';
  actions.append(
    createActionButton('config-btn config-btn--secondary test-rule', '🧪 Test', () => callbacks.onTest(rule.id)),
    createActionButton('config-btn config-btn--danger remove-rule', '🗑️ Remove', () => callbacks.onRemove(rule.id))
  );
  header.append(info, actions);

  const profileSelect = document.createElement('select');
  profileSelect.className = 'config-select rule-profile-select';
  populateProfileSelect(profileSelect, profiles, rule.profileId);

  const matchedProfile = profiles.find((p) => p.id === rule.profileId);
  const profileHelp = document.createElement('small');
  profileHelp.className = 'config-help';
  profileHelp.textContent = matchedProfile
    ? `Current: ${matchedProfile.name} (${matchedProfile.proxyType.toUpperCase()} ${matchedProfile.host}:${matchedProfile.port})`
    : 'Current: Profile not found';

  const profileField = createFieldWrapper('Proxy Profile:', profileSelect, true);
  profileField.appendChild(profileHelp);

  const patternsArea = document.createElement('textarea');
  patternsArea.className = 'config-textarea rule-patterns';
  patternsArea.rows = 3;
  patternsArea.placeholder = '*.example.com\napi.domain.com\n*.test.org';
  patternsArea.value = rule.domainPatterns.join('\n');

  const bypassArea = document.createElement('textarea');
  bypassArea.className = 'config-textarea rule-bypass';
  bypassArea.rows = 2;
  bypassArea.placeholder = 'localhost\n127.0.0.1\n*.local';
  bypassArea.value = (rule.bypassList || []).join('\n');

  const grid = document.createElement('div');
  grid.className = 'config-grid';
  grid.append(
    profileField,
    createFieldWrapper('Domain patterns (one per line):', patternsArea, true),
    createFieldWrapper('Bypass list (one per line):', bypassArea, true)
  );

  const body = document.createElement('div');
  body.className = 'proxy-rule-config';
  body.appendChild(grid);

  card.append(header, body);
  return card;
}
