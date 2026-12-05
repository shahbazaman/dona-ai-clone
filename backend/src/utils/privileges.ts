export const PRIVILEGES = [
  { key: 'delete_calls', group: 'Call Access', label: 'Delete Calls', description: 'Permanently delete a call, its analysis and its recording' },
  { key: 'view_all_calls', group: 'Call Access', label: 'View All Calls', description: 'See calls of all agents, not just mapped agents' },
  { key: 'manage_templates', group: 'Content', label: 'Manage Templates', description: 'Create, edit, and delete prompt templates' },
  { key: 'manage_api_keys', group: 'System', label: 'Manage API Keys', description: 'Manage global API keys' },
  { key: 'manage_gemini_keys', group: 'System', label: 'Manage Gemini Keys', description: 'Gemini keys are configured on the server only; this controls read-only visibility of AI status' },
  { key: 'manage_queue', group: 'System', label: 'Manage Queue', description: 'View and manage call queue' },
  { key: 'manage_integrations', group: 'System', label: 'Manage Integrations', description: 'Create and revoke integrations' },
  { key: 'manage_settings', group: 'System', label: 'Manage Settings', description: 'Change system and organization settings' },
] as const;
export type PrivilegeKey = (typeof PRIVILEGES)[number]['key'];
export const PRIVILEGE_KEYS = PRIVILEGES.map((p) => p.key) as PrivilegeKey[];
