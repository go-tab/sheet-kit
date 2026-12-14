import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// antd / react / @go-tab/sheet 由宿主提供（peerDependencies / dependencies），
// 不打进本包产物，避免重复打包。
const externalDeps = [
    'react',
    'react/jsx-runtime',
    'react-dom',
    'antd',
    '@go-tab/sheet',
    '@go-tab/sheet/core',
    '@go-tab/sheet/viewer',
    'lucide-react',
];

const isExternal = (id: string) =>
    externalDeps.includes(id) ||
    id.startsWith('@go-tab/sheet') ||
    id.startsWith('lucide-react') ||
    id.startsWith('antd');

export default defineConfig({
    base: './',
    build: {
        emptyOutDir: true,
        lib: {
            entry: {
                index: resolve(__dirname, 'src/index.ts'),
                editor: resolve(__dirname, 'src/editor.tsx'),
                viewer: resolve(__dirname, 'src/viewer.tsx'),
                icons: resolve(__dirname, 'src/icons.tsx'),
                meta: resolve(__dirname, 'src/meta.ts'),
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
