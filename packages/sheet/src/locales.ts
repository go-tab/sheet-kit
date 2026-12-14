// Univer 1.x 移除了 Tools.deepMerge；语言包聚合改用本地轻量深合并。
// 语言包均为嵌套纯对象（数组/布尔为叶子值），按键递归合并即可，后注册插件覆盖同名键。
import type { ILanguagePack } from '@univerjs/core';

const isPlainObject = (value: unknown): value is ILanguagePack =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

export const mergeLocales = (...sources: ILanguagePack[]): ILanguagePack => {
    const out: ILanguagePack = {};
    for (const source of sources) {
        if (!isPlainObject(source)) continue;
        for (const [key, value] of Object.entries(source)) {
            const prev = out[key];
            out[key] = isPlainObject(prev) && isPlainObject(value) ? mergeLocales(prev, value) : value;
        }
    }
    return out;
};
