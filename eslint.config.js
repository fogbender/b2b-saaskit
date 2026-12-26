import eslint from '@eslint/js';
import eslintPluginAstro from 'eslint-plugin-astro';
import markdown from 'eslint-plugin-markdown';
import reactRefresh from 'eslint-plugin-react-refresh';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import tseslint from 'typescript-eslint';

const authBoundaryMessage = 'Import from src/lib/auth instead of the PropelAuth SDK.';

export default tseslint.config(
	{
		ignores: [
			//
			'.astro',
			'src/.astro',
			'dist',
			'.vscode',
			'.vercel',
			'src/db/migrations',
			'src/env.d.ts',
		],
	},

	eslint.configs.recommended,
	...tseslint.configs.recommended,
	...eslintPluginAstro.configs['all'],
	{
		files: ['**/*.md', '**/*.md/*.{js,jsx,ts,tsx,astro}'],
		plugins: {
			markdown,
		},
		processor: 'markdown/markdown',
	},
	{
		plugins: {
			'simple-import-sort': simpleImportSort,
		},
		rules: {
			'simple-import-sort/imports': 'error',
			'simple-import-sort/exports': 'error',
		},
	},
	{
		plugins: {
			'react-refresh': reactRefresh,
		},
		rules: {
			'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
		},
	},
	// TODO: typescript-sort-keys with 'typescript-sort-keys/interface': 'off'
	// TODO: deprecation with 'deprecation/deprecation': 'error'
	{
		rules: {
			'@typescript-eslint/no-misused-promises': 'off',
			'@typescript-eslint/no-floating-promises': 'off',
			'@typescript-eslint/no-unsafe-return': 'off',
			'@typescript-eslint/await-thenable': 'off',
			'@typescript-eslint/restrict-template-expressions': 'off',
			'@typescript-eslint/no-unsafe-call': 'off',
			'@typescript-eslint/no-unsafe-member-access': 'off',
			'@typescript-eslint/no-explicit-any': 'off',
			'@typescript-eslint/no-unused-vars': 'off',
			'@typescript-eslint/no-non-null-assertion': 'off',
			'@typescript-eslint/no-empty-function': 'off',
			'no-empty-pattern': 'error',
			'@typescript-eslint/no-unused-expressions': ['error', { allowShortCircuit: true }],
			// Stylistic concerns that don't interfere with Prettier
			'no-mixed-spaces-and-tabs': 'off',
			'padding-line-between-statements': 'off',
			'@typescript-eslint/padding-line-between-statements': 'off',
		},
	},
	{
		// Only the auth boundary can use the PropelAuth SDK, everything else should import from src/lib/auth
		ignores: ['src/lib/auth/**'],
		rules: {
			// import and export declarations, including type-only ones
			'@typescript-eslint/no-restricted-imports': [
				'error',
				{ patterns: [{ regex: '^@propelauth(/|$)', message: authBoundaryMessage }] },
			],
			// import('...'), typeof import('...') and require('...')
			'no-restricted-syntax': [
				'error',
				...[
					'ImportExpression[source.value=/^@propelauth\\u002F/]',
					'ImportExpression > TemplateLiteral.source[quasis.0.value.raw=/^@propelauth\\u002F/]',
					'TSImportType[argument.literal.value=/^@propelauth\\u002F/]',
					"CallExpression[callee.name='require'][arguments.0.value=/^@propelauth\\u002F/]",
				].map((selector) => ({ selector, message: authBoundaryMessage })),
			],
		},
	},
	{
		files: ['**/*.cjs'],
		rules: {
			'no-undef': 'off',
			'@typescript-eslint/no-require-imports': 'off',
		},
	},
	{
		files: ['src/pages/demo/htmx/*.astro', 'src/components/landing/B2B.astro'],
		rules: {
			'astro/no-unused-css-selector': 'off',
		},
	}
);
