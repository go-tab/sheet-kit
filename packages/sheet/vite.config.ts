import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// react/react-dom 由宿主提供（peerDependencies），不打进产物。
// @univerjs/* 作为 dependencies 安装但构建时外部化：宿主打包器从 node_modules 解析，
// 避免本包重复打包整个 Univer 引擎（5MB+）。
const externalDeps = [
    'react',
    'react/jsx-runtime',
    'react-dom',
    '@univerjs/core',
    '@univerjs/core/facade',
    '@univerjs/design',
    '@univerjs/docs',
    '@univerjs/docs-ui',
    '@univerjs/engine-formula',
    '@univerjs/engine-render',
    '@univerjs/sheets',
    '@univerjs/sheets/facade',
    '@univerjs/sheets-formula',
    '@univerjs/sheets-formula-ui',
    '@univerjs/sheets-numfmt',
    '@univerjs/sheets-numfmt-ui',
    '@univerjs/sheets-ui',
    '@univerjs/themes',
    '@univerjs/ui',
    'lucide-react',
];

const isExternal = (id: string) =>
    externalDeps.includes(id) ||
    id.startsWith('@univerjs/') ||
    id.startsWith('lucide-react');

export default defineConfig({
    base: './',
    build: {
        emptyOutDir: true,
        lib: {
            entry: {
                index: resolve(__dirname, 'src/index.ts'),
                core: resolve(__dirname, 'src/core.tsx'),
                viewer: resolve(__dirname, 'src/viewer.tsx'),
                plugins: resolve(__dirname, 'src/plugins.ts'),
                style: resolve(__dirname, 'src/style.ts'),
            },
            formats: ['es'],
            cssFileName: 'style',
        },
        outDir: 'dist',
        rollupOptions: {
            external: isExternal,
            output: {
                assetFileNames: (assetInfo) => {
                    const name = assetInfo.name || '';
                    if (name.endsWith('.css')) {
                        return 'style.css';
                    }
                    return 'assets/[name]-[hash][extname]';
                },
                chunkFileNames: 'chunks/[name]-[hash].js',
                entryFileNames: '[name].js',
            },
        },
        sourcemap: false,
    },
});
