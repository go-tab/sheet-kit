import { Segmented, Switch, Tooltip } from 'antd';
import { Eye, Grid3x3, Rows3 } from 'lucide-react';
import React from 'react';
import { UniverViewerCore, type ViewerDisplayMode, type WorkbookSnapshot } from '@go-tab/sheet';

export interface ViewerWithModeSwitchProps {
    /** Univer 快照 */
    snapshot: WorkbookSnapshot;
    /** 显示模式，默认 'tabs' */
    defaultDisplayMode?: ViewerDisplayMode;
    /** 是否显示行号列标，默认 true */
    defaultShowHeaders?: boolean;
    /** 查看器额外 props */
    viewerProps?: Omit<React.ComponentProps<typeof UniverViewerCore>, 'snapshot' | 'displayMode' | 'showHeaders'>;
}

/**
 * 带显示模式切换 + 行号列标开关的电子表格查看器。
 *
 * 在 UniverViewerCore（纯引擎，无 UI 库依赖）之上，用 antd Segmented + Switch 提供
 * 显示模式（标签页/翻页/缩略图）和行号列标可见性的用户控制。
 */
export const ViewerWithModeSwitch: React.FC<ViewerWithModeSwitchProps> = ({
    snapshot,
    defaultDisplayMode = 'tabs',
    defaultShowHeaders = true,
    viewerProps,
}) => {
    const [displayMode, setDisplayMode] = React.useState<ViewerDisplayMode>(defaultDisplayMode);
    const [showHeaders, setShowHeaders] = React.useState(defaultShowHeaders);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '6px 12px',
                borderBottom: '1px solid #f0f0f0',
                background: '#fafafa',
            }}>
                <Segmented
                    size="small"
                    value={displayMode}
                    onChange={(v) => setDisplayMode(v as ViewerDisplayMode)}
                    options={[
                        { value: 'tabs', icon: <Rows3 size={14} />, title: '标签页' },
                        { value: 'paging', icon: <Eye size={14} />, title: '翻页' },
                        { value: 'thumbnails', icon: <Grid3x3 size={14} />, title: '缩略图' },
                    ]}
                />
                <Tooltip title="隐藏行号列标，更像页面展示">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
                        行号列标
                        <Switch size="small" checked={showHeaders} onChange={setShowHeaders} />
                    </span>
                </Tooltip>
            </div>
            <div style={{ flex: 1, minHeight: 0 }}>
                <UniverViewerCore
                    key={`${displayMode}-${showHeaders}`}
                    snapshot={snapshot}
                    displayMode={displayMode}
                    showHeaders={showHeaders}
                    {...viewerProps}
                />
            </div>
        </div>
    );
};

export default ViewerWithModeSwitch;
