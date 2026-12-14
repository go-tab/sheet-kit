/** 通用文件状态映射（与具体业务类型解耦） */
export interface FileStatusMeta {
    text: string;
    color: string;
}

export const STATUS_MAP: Record<string, FileStatusMeta> = {
    draft: { text: '草稿', color: 'default' },
    published: { text: '已发布', color: 'green' },
};

export function statusMeta(status: string): FileStatusMeta {
    return STATUS_MAP[status] ?? { text: status, color: 'default' };
}

/** 通用文件元信息（与具体业务类型解耦） */
export interface FileMeta {
    current_version?: number;
    published_version?: number;
    updated_at?: string;
}

export function versionLabel(file: FileMeta): string {
    return `v${file.current_version ?? 0}${file.published_version ? ` / 发布 v${file.published_version}` : ''}`;
}

export function formatUpdatedAt(value?: string): string {
    return value ? new Date(value).toLocaleString() : '-';
}
