module.exports = {
  root: true,
  env: { browser: true, es2020: true },
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:react-hooks/recommended',
  ],
  ignorePatterns: [
    'dist',
    '**/dist',
    '**/dist-electron',
    '.eslintrc.cjs',
  ],
  parser: '@typescript-eslint/parser',
  rules: {
    // Align with tsconfig (strict: false); re-enable gradually if desired.
    '@typescript-eslint/no-explicit-any': 'off',
    '@typescript-eslint/no-unused-vars': [
      'warn',
      { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
    ],
    '@typescript-eslint/no-unused-expressions': 'off',
    'react-hooks/exhaustive-deps': 'warn',
    'react-hooks/rules-of-hooks': 'warn',
    'no-extra-semi': 'off',
    '@typescript-eslint/ban-ts-comment': 'warn',
    '@typescript-eslint/no-empty-object-type': 'off',
    'prefer-const': 'warn',
    'no-extra-boolean-cast': 'off',
    'no-useless-escape': 'off',
  },
  overrides: [
    {
      // One file names chains; everything else reads the chain profile.
      files: ['packages/**/*.{ts,tsx}', 'apps/**/*.{ts,tsx}'],
      excludedFiles: ['packages/app/src/helpers/chain.ts', 'packages/app/src/wallet/thirdweb/appChain*.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              { name: 'thirdweb/chains', message: "Use getAppChain() from '~/wallet/thirdweb/appChain'." },
              { name: 'viem/chains', message: "Use the chain profile from '~/helpers/chain'." },
            ],
          },
        ],
      },
    },
    {
      files: ['**/*.d.ts'],
      rules: {
        '@typescript-eslint/no-explicit-any': 'off',
        '@typescript-eslint/no-unused-vars': 'off',
      },
    },
  ],
}
