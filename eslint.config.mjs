import { createRequire } from 'node:module'

// MegaLinter provides the parser and plugin via its container's NODE_PATH.
const require = createRequire(import.meta.url)
const parser = require('@typescript-eslint/parser')
const typescript = require('@typescript-eslint/eslint-plugin')

const unimplementedError = ':matches(NewExpression, CallExpression)[callee.name="NotImplementedError"]'
const testModifier = 'MemberExpression[object.name=/^(test|it|describe|suite)$/]'

export default [
  {
    files: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}'],
    languageOptions: { parser },
    plugins: { '@typescript-eslint': typescript },
    rules: {
      'no-unreachable': 'error',
      'no-empty': 'error',
      'complexity': ['error', 35],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'CatchClause[body.body.length=0]',
          message: 'Handle the caught error or use a control-flow branch that does not need a catch.',
        },
        {
          selector: unimplementedError,
          message: 'Complete the implementation before merging.',
        },
        {
          selector: 'ThrowStatement > NewExpression[callee.name="Error"] > Literal[value=/^not implemented/i]',
          message: 'Complete the implementation before merging.',
        },
        {
          selector: `${testModifier}:matches([property.name=/^(only|skip)$/], [property.value=/^(only|skip)$/])`,
          message: 'Enable all tests and remove focused or skipped cases.',
        },
      ],
    },
  },
]
