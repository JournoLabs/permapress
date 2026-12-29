// Thirdweb is one provider behind `~/wallet`. Only `packages/app/src/wallet/thirdweb/` may import it, or
// be imported, except that `wallet/` loads that folder with import(), so no page downloads Thirdweb
// before it is needed. One file names chains; everything else reads the chain profile.
const VIEM_CHAINS = { name: 'viem/chains', message: "Use the chain profile from '~/helpers/chain'." }
const THIRDWEB_CHAINS = { name: 'thirdweb/chains', message: "Use getAppChain() from './appChain'." }
const USE_WALLET = "Only wallet/thirdweb/ may use Thirdweb. Use '~/wallet'."
// Matches the package, `@seedprotocol/publish/thirdweb`, and `wallet/thirdweb/` by alias or relative path.
const THIRDWEB = { group: ['thirdweb', 'thirdweb/**'], message: USE_WALLET }

/** Refuses import() of a source matching `pattern`. \u002F is a slash, which a selector's regex can't hold. */
const noDynamic = (pattern, message) =>
  [`Literal[value=/${pattern}/]`, `TemplateLiteral[quasis.0.value.raw=/${pattern}/]`].map((source) => ({
    selector: `ImportExpression > ${source}`,
    message,
  }))
const NO_DYNAMIC_VIEM_CHAINS = noDynamic('^viem\\u002Fchains$', VIEM_CHAINS.message)
const ANY_THIRDWEB = '(^|\\u002F)thirdweb(\\u002F|$)'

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
    // An override replaces a rule's options rather than adding to them, so each lists all it refuses.
    {
      files: ['packages/**/*.{ts,tsx}', 'apps/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': ['error', { paths: [VIEM_CHAINS], patterns: [THIRDWEB] }],
        'no-restricted-syntax': ['error', ...NO_DYNAMIC_VIEM_CHAINS, ...noDynamic(ANY_THIRDWEB, USE_WALLET)],
      },
    },
    {
      files: ['packages/app/src/helpers/chain.ts'],
      rules: {
        'no-restricted-imports': ['error', { patterns: [THIRDWEB] }],
        'no-restricted-syntax': ['error', ...noDynamic(ANY_THIRDWEB, USE_WALLET)],
      },
    },
    {
      files: ['packages/app/src/wallet/*.{ts,tsx}'],
      rules: {
        'no-restricted-syntax': [
          'error',
          ...NO_DYNAMIC_VIEM_CHAINS,
          ...noDynamic(`^(?!\\.\\u002Fthirdweb\\u002F).*${ANY_THIRDWEB}`, USE_WALLET),
        ],
      },
    },
    {
      files: ['packages/app/src/wallet/thirdweb/**/*.{ts,tsx}', 'packages/app/test/publishHarness.ts'],
      rules: {
        'no-restricted-imports': ['error', { paths: [VIEM_CHAINS, THIRDWEB_CHAINS] }],
        'no-restricted-syntax': ['error', ...NO_DYNAMIC_VIEM_CHAINS],
      },
    },
    {
      files: ['packages/app/src/wallet/thirdweb/appChain*.ts'],
      rules: { 'no-restricted-imports': ['error', { paths: [VIEM_CHAINS] }] },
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
