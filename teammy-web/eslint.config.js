import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

// Rule quy chuẩn (QUY_CHUAN_FRONTEND.md) luôn để 'error'. Vi phạm cũ nằm trong eslint-suppressions.json
// để vi phạm mới bị chặn ngay; dọn xong chạy `npx eslint src --prune-suppressions`.
const msg = {
  deep: 'Không import đi lên thư mục cha: cùng thư mục dùng "./", còn lại dùng alias "@/" (QC §3).',
  axios: 'Chỉ shared/api/httpClient.js được import axios; gọi API qua xxxApi/httpClient (QC §5).',
  signalr: 'Chỉ shared/realtime được import SignalR; dùng useRealtimeEvent/useRealtimeStatus (QC §7).',
  lib: 'Giao diện dùng Tailwind thuần và tiếng Việt viết trực tiếp, không dùng antd/MUI/i18n (QC §8).',
  shared: 'shared không được import features hoặc app (QC §1).',
  features: 'features không được import app (QC §1).',
  api: 'Component/trang không gọi xxxApi hay xxxQueries trực tiếp: đưa logic vào hook useXxx (QC §8).',
}

// Dựng cấu hình no-restricted-imports; gộp pattern vì override sau ghi đè hoàn toàn override trước.
const imports = ({ axios = true, signalr = true, layer, api } = {}) => {
  const paths = [
    ...(axios ? [{ name: 'axios', message: msg.axios }] : []),
    ...(signalr ? [{ name: '@microsoft/signalr', message: msg.signalr }] : []),
    ...['antd', 'i18next', 'react-i18next'].map((name) => ({ name, message: msg.lib })),
  ]
  // Import đi lên ('..', '../', './../x') do selector parentImport chặn; alias duy nhất là '@' nên chỉ cần khớp '@/...'.
  const patterns = [{ group: ['@mui/*', '@ant-design/*', 'antd/*', 'i18next/*', 'react-i18next/*'], message: msg.lib }]
  if (layer === 'shared') {
    patterns.push({ group: ['@/features', '@/features/**', '@/app', '@/app/**'], message: msg.shared })
  }
  if (layer === 'features') {
    patterns.push({ group: ['@/app', '@/app/**'], message: msg.features })
  }
  if (api) {
    patterns.push({
      group: ['**/api/*Api', '**/api/*Api.js', '**/api/*Queries', '**/api/*Queries.js'],
      message: msg.api,
    })
  }
  return ['error', { paths, patterns }]
}

const emptyCatch = {
  selector: 'CatchClause > BlockStatement[body.length=0]',
  message: 'Không để catch rỗng: báo lỗi bằng notifyError(error, fallback) hoặc xử lý rõ ràng (QC §6).',
}
const errorResponse = {
  selector: "MemberExpression[property.name='response'][object.type='Identifier'][object.name=/^(e|err|error|ex)$/]",
  message: 'Dùng notifyError/getErrorMessage thay vì đọc error.response (QC §6).',
}
// \x2F là '/': esquery không cho '/' trần trong regex. Bắt cả import động import('..').
const parentImport = {
  selector:
    ':matches(ImportDeclaration, ExportAllDeclaration, ExportNamedDeclaration, ImportExpression)[source.value=/(^|\\x2F)\\.\\.(\\x2F|$)/]',
  message: msg.deep,
}
// no-restricted-imports không xét import() động: chặn lại bằng selector cho cùng quy tắc layer và api.
const dynamicImport = (pattern, message) => ({ selector: `ImportExpression[source.value=${pattern}]`, message })

// Dựng cả hai rule cho một vùng file; override sau ghi đè hoàn toàn rule cùng tên nên luôn dựng đủ.
const restrict = ({ errorResponse: checkErrorResponse = true, ...opts } = {}) => {
  const syntax = ['error', emptyCatch, parentImport]
  if (checkErrorResponse) syntax.push(errorResponse)
  if (opts.layer === 'shared') syntax.push(dynamicImport('/^@\\x2F(features|app)(\\x2F|$)/', msg.shared))
  if (opts.layer === 'features') syntax.push(dynamicImport('/^@\\x2Fapp(\\x2F|$)/', msg.features))
  if (opts.api) syntax.push(dynamicImport('/\\x2Fapi\\x2F\\w+(Api|Queries)(\\.js)?$/', msg.api))
  return { 'no-restricted-imports': imports(opts), 'no-restricted-syntax': syntax }
}

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs['recommended-latest'],
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }],
      'no-console': 'error',
      ...restrict(),
    },
  },
  {
    files: ['src/shared/**/*.{js,jsx}'],
    rules: restrict({ layer: 'shared' }),
  },
  {
    files: ['src/shared/api/httpClient.js'],
    // Nơi bọc lỗi axios thành ApiError nên được import axios và đọc error.response.
    rules: restrict({ layer: 'shared', axios: false, errorResponse: false }),
  },
  {
    files: ['src/shared/realtime/**/*.{js,jsx}'],
    rules: restrict({ layer: 'shared', signalr: false }),
  },
  {
    files: ['src/shared/components/**/*.{js,jsx}'],
    rules: restrict({ layer: 'shared', api: true }),
  },
  {
    files: ['src/features/**/*.{js,jsx}'],
    rules: restrict({ layer: 'features' }),
  },
  {
    files: ['src/features/*/components/**/*.{js,jsx}', 'src/features/*/pages/**/*.{js,jsx}'],
    rules: restrict({ layer: 'features', api: true }),
  },
  {
    // Giao diện trong app cũng chỉ hiển thị; hook và phần khởi tạo client được gọi API.
    files: ['src/app/**/*.{js,jsx}'],
    ignores: ['src/app/**/hooks/**', 'src/app/**/setupClients.js', 'src/app/**/useRealtimeConnection.js'],
    rules: restrict({ api: true }),
  },
  {
    files: ['src/shared/utils/logger.js'],
    rules: { 'no-console': 'off' },
  },
])
