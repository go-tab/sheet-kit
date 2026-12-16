import { Modal, Spin } from 'antd';
import { Eye } from 'lucide-react';
import React from 'react';
import { UniverEditorCore, UniverViewerCore, type WorkbookSnapshot } from '@go-tab/sheet';

export interface EditorWithPreviewProps {
    /** Univer 快照 */
    snapshot?: WorkbookSnapshot;
    /** 编辑器就绪后回填快照获取函数 */
    onSnapshotReady: (getSnapshot: () => WorkbookSnapshot) => void;
    /** 预览按钮的自定义渲染（可选，默认渲染一个「预览」按钮） */
    renderPreviewTrigger?: (onPreview: () => void) => React.ReactNode;
    /** 预览浮层标题，默认「预览」 */
    previewTitle?: string;
    /** 编辑器额外 props */
    editorProps?: Omit<React.ComponentProps<typeof UniverEditorCore>, 'snapshot' | 'onSnapshotReady'>;
}

/**
 * 带预览浮层的电子表格编辑器。
 *
 * 点击预览按钮时，取当前编辑器快照用只读查看器渲染，模拟发布后的展示效果。
 * 编辑器本身仍然是 @go-tab/sheet 的 UniverEditorCore，无 antd 依赖；
 * 预览浮层使用 antd Modal（宿主通常已安装 antd）。
 */
export const EditorWithPreview: React.FC<EditorWithPreviewProps> = ({
    snapshot,
    onSnapshotReady,
    renderPreviewTrigger,
    previewTitle = '预览',
    editorProps,
}) => {
    const [previewOpen, setPreviewOpen] = React.useState(false);
    const [previewSnapshot, setPreviewSnapshot] = React.useState<WorkbookSnapshot>(null);
    const snapshotGetterRef = React.useRef<(() => WorkbookSnapshot) | null>(null);

    const handleReady = (getter: () => WorkbookSnapshot) => {
        snapshotGetterRef.current = getter;
        onSnapshotReady(getter);
    };

    const handlePreview = () => {
        const getter = snapshotGetterRef.current;
        if (!getter) return;
        setPreviewSnapshot(getter());
        setPreviewOpen(true);
    };

    return (
        <>
            {renderPreviewTrigger ? (
                renderPreviewTrigger(handlePreview)
            ) : (
                <button
                    onClick={handlePreview}
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '4px 12px',
                        border: '1px solid #d9d9d9',
                        borderRadius: 6,
                        background: '#fff',
                        cursor: 'pointer',
                        fontSize: 14,
                    }}
                >
                    <Eye size={14} />
                    预览
                </button>
            )}
            <UniverEditorCore
                snapshot={snapshot}
                onSnapshotReady={handleReady}
                {...editorProps}
            />
            <Modal
                title={previewTitle}
                open={previewOpen}
                onCancel={() => setPreviewOpen(false)}
                footer={null}
                width="90vw"
                styles={{ body: { height: '75vh', padding: 0 } }}
                destroyOnHidden
            >
                {previewSnapshot && (
                    <React.Suspense fallback={<div style={{ padding: 40, textAlign: 'center' }}><Spin /></div>}>
                        <UniverViewerCore
                            snapshot={previewSnapshot}
                            displayMode="paging"
                            showHeaders={false}
                            showGridLines={false}
                            showZoomControls={false}
                        />
                    </React.Suspense>
                )}
            </Modal>
        </>
    );
};

export default EditorWithPreview;
