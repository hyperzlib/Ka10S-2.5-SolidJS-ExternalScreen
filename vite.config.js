import path from 'path';
import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';

export default defineConfig(({ mode }) => {
	const isProd = mode === 'production';

	return {
		plugins: [solid()],
		resolve: {
			alias: {
				'solid-js$': path.resolve(__dirname, 'node_modules/solid-js/dist/solid.cjs'),
				'solid-js/web$': path.resolve(__dirname, 'node_modules/solid-js/web/dist/web.cjs')
			},
			extensions: ['.js', '.jsx']
		},
		build: {
			// Keep output compatible with legacy <script src="remote/dist/bundle.js"> usage.
			lib: {
				entry: path.resolve(__dirname, 'src/index.jsx'),
				name: 'ExternalScreenApp',
				formats: ['iife'],
				fileName: () => 'bundle.js'
			},
			outDir: 'dist',
			emptyOutDir: false,
			target: 'es2015',
			sourcemap: !isProd,
			minify: isProd,
			rollupOptions: {
				output: {
					inlineDynamicImports: true
				}
			}
		}
	};
});
