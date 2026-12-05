# Page and Component Mapping

| Reference page | Route in this project | Frontend page file | Backend endpoints | Evidence |
|---|---|---|---|---|
| (not captured) Login | /login | pages/LoginPage.tsx | POST /api/auth/login | none, original design |
| (not captured) Forgot / Reset | /forgot-password, /reset-password | pages/ForgotPasswordPage.tsx, ResetPasswordPage.tsx | POST /api/auth/forgot-password, /reset-password | none |
| Dashboard | /dashboard | pages/DashboardPage.tsx | GET /api/dashboard/stats, /analytics | captured |
| Call Log | /calls | pages/CallsPage.tsx | GET /api/recordings | captured |
| Call Detail | /calls/:id | pages/CallDetailPage.tsx | GET /api/recordings/:id (+ transcript, translation, summary, insights, audio-url) | captured + screenshot |
| Upload | /upload | pages/UploadPage.tsx | POST /api/recordings/upload-url, /complete-upload | captured |
| MCP Setup | /integrations/mcp | pages/McpSetupPage.tsx | GET /api/mcp/info (info only) | captured; real MCP server not implemented |
| Templates | /admin/core/templates | pages/TemplatesPage.tsx | /api/templates | captured |
| Settings | /admin/settings | pages/SettingsPage.tsx | /api/settings | captured |
| Integration | /integration | pages/IntegrationPage.tsx | /api/integrations, POST /api/integration/:org/call | captured |
| Queue | /admin/queue | pages/QueuePage.tsx | /api/queue | captured |
| Users | /admin/users | pages/UsersPage.tsx, UserEditPage.tsx | /api/users | captured |
| User Groups | /admin/user-groups | pages/UserGroupsPage.tsx | /api/user-groups | captured |
| Privileges | /admin/privileges | pages/PrivilegesPage.tsx, PrivilegeEditPage.tsx | /api/privileges | captured |
| Billing | /billing | pages/BillingPage.tsx | /api/billing | captured; no real payments |
| Org Profile | /org-profile | pages/OrgProfilePage.tsx | /api/organization | captured |
| Profile | /profile | pages/ProfilePage.tsx | /api/auth/me, /api/api-keys | captured |

Shared components: AppShell, Sidebar, Header, ScoreRing, StatCard, DataTable, Modal, Badge, SentimentBadge, EmptyState, Toaster, ProtectedRoute, ErrorBoundary, AudioPlayer, TranscriptView, ChipList.
