import next from '@next/eslint-plugin-next';
import tseslint from 'typescript-eslint';

const pure = (what) => `Engines must be pure: pass ${what} in as an argument.`;

export default tseslint.config(
  { ignores: ['**/.next/**', '**/out/**', '**/node_modules/**', '**/next-env.d.ts', '**/test-results/**', '**/playwright-report/**'] },
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['eslint.config.js'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  { files: ['**/*.js'], ...tseslint.configs.disableTypeChecked },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    plugins: { '@next/next': next },
    rules: { ...next.configs.recommended.rules, ...next.configs['core-web-vitals'].rules },
    settings: { next: { rootDir: 'apps/web' } },
  },
  {
    // Money is integer cents and rates are decimal strings; results must be reproducible.
    files: ['packages/*/src/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: pure('data') },
        { name: 'process', message: pure('settings') },
        { name: 'parseFloat', message: 'Do not use floating point for money or rates.' },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: pure('the date') },
        { selector: "MemberExpression[object.name='Date'][property.name='now']", message: pure('the date') },
        { selector: "MemberExpression[object.name='Math'][property.name='random']", message: pure('randomness') },
        { selector: "MemberExpression[object.name='Number'][property.name='parseFloat']", message: 'Do not use floating point for money or rates.' },
      ],
    },
  },
);
