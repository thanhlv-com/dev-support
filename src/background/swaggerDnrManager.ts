export const SWAGGER_YAML_URL_RULE_ID = 9001;
export const SWAGGER_YAML_HEADER_RULE_ID = 9002;

const YAML_INLINE_RESPONSE_HEADERS: chrome.declarativeNetRequest.ModifyHeaderInfo[] = [
  {
    header: 'content-type',
    operation: 'set' as chrome.declarativeNetRequest.HeaderOperation,
    value: 'text/plain; charset=utf-8'
  },
  {
    header: 'content-disposition',
    operation: 'remove' as chrome.declarativeNetRequest.HeaderOperation
  }
];

export function buildYamlUrlDnrRule(): chrome.declarativeNetRequest.Rule {
  return {
    id: SWAGGER_YAML_URL_RULE_ID,
    priority: 1,
    action: {
      type: 'modifyHeaders' as chrome.declarativeNetRequest.RuleActionType,
      responseHeaders: YAML_INLINE_RESPONSE_HEADERS
    },
    condition: {
      regexFilter: '^https?://[^?#]+\\.ya?ml([?#].*)?$',
      isUrlFilterCaseSensitive: false,
      resourceTypes: ['main_frame' as chrome.declarativeNetRequest.ResourceType]
    }
  };
}

function buildYamlContentTypeDnrRule(): chrome.declarativeNetRequest.Rule {
  return {
    id: SWAGGER_YAML_HEADER_RULE_ID,
    priority: 1,
    action: {
      type: 'modifyHeaders' as chrome.declarativeNetRequest.RuleActionType,
      responseHeaders: YAML_INLINE_RESPONSE_HEADERS
    },
    condition: {
      urlFilter: '*',
      resourceTypes: ['main_frame' as chrome.declarativeNetRequest.ResourceType],
      responseHeaders: [
        {
          header: 'content-type',
          values: ['*yaml*', '*vnd.oai.openapi*']
        }
      ]
    } as chrome.declarativeNetRequest.RuleCondition
  };
}

export async function syncSwaggerYamlRules(enabled: boolean): Promise<void> {
  if (!chrome.declarativeNetRequest?.updateDynamicRules) {
    console.warn('declarativeNetRequest API is not available');
    return;
  }

  const ruleIds = [SWAGGER_YAML_URL_RULE_ID, SWAGGER_YAML_HEADER_RULE_ID];
  if (!enabled) {
    await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: ruleIds });
    return;
  }

  try {
    // Chrome 128+ supports responseHeaders condition for extensionless YAML endpoints.
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: ruleIds,
      addRules: [buildYamlUrlDnrRule(), buildYamlContentTypeDnrRule()]
    });
  } catch (error) {
    console.warn('responseHeaders DNR condition unsupported, falling back to .yaml/.yml URL rule:', error);
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: ruleIds,
      addRules: [buildYamlUrlDnrRule()]
    });
  }
}
