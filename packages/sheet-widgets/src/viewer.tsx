import { Button, Segmented, Switch, Tooltip } from 'antd';
import { Eye, FileText, Grid3x3, Rows3, ScrollText } from 'lucide-react';
import React from 'react';
import { UniverViewerCore, type ViewerDisplayMode, type WorkbookSnapshot } from '@go-tab/sheet';

export interface ViewerWithModeSwitchProps {
    /** Univer 快照 */
    snapshot: WorkbookSnapshot;
    /** 显示模式，默认 'tabs' */
    defaultDisplayMode?: ViewerDisplayMode;
    /** 是否显示行号列标，默认 true */
    defaultShowHeaders?: boolean;
    /** 是否显示网格线，默认 true */
    defaultShowGridLines?: boolean;
    /** 是否显示缩放控件，默认 true */
    defaultShowZoomControls?: boolean;
    /** 适配宽度初始缩放，默认 true；透传核心查看器 fitWidth */
    defaultFitWidth?: boolean;
    /** 查看器额外 props */
    viewerProps?: Omit<
        React.ComponentProps<typeof UniverViewerCore>,
        'snapshot' | 'displayMode' | 'showHeaders' | 'showGridLines' | 'showZoomControls'
    >;
}

/**
 * 带显示模式切换 + 行号列标/网格线开关的电子表格查看器。
 *
 * 在 UniverViewerCore（纯引擎，无 UI 库依赖）之上，用 antd Segmented + Switch 提供
 * 显示模式（标签页/翻页/缩略图）、行号列标、网格线的用户控制，以及「页面模式」快捷预设。
 */
export const ViewerWithModeSwitch: React.FC<ViewerWithModeSwitchProps> = ({
    snapshot,
    defaultDisplayMode = 'tabs',
    defaultShowHeaders = true,
    defaultShowGridLines = true,
    defaultShowZoomControls = true,
    defaultFitWidth = true,
    viewerProps,
}) => {
    const [displayMode, setDisplayMode] = React.useState<ViewerDisplayMode>(defaultDisplayMode);
    const [showHeaders, setShowHeaders] = React.useState(defaultShowHeaders);
    const [showGridLines, setShowGridLines] = React.useState(defaultShowGridLines);
    const [showZoomControls, setShowZoomControls] = React.useState(defaultShowZoomControls);

    // 「页面模式」预设：翻页 + 无行号列标 + 无网格线 + 无缩放，最接近网页展示
    const isPageMode =
        displayMode === 'paging' && !showHeaders && !showGridLines && !showZoomControls;

    const togglePageMode = () => {
        if (isPageMode) {
            // 退出页面模式，恢复表格默认外观
            setDisplayMode('tabs');
            setShowHeaders(true);
            setShowGridLines(true);
            setShowZoomControls(true);
        } else {
            setDisplayMode('paging');
            setShowHeaders(false);
            setShowGridLines(false);
            setShowZoomControls(false);
        }
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '6px 12px',
                borderBottom: '1px solid #f0f0f0',
                background: '#fafafa',
                flexWrap: 'wrap',
            }}>
                <Segmented
                    size="small"
                    value={displayMode}
                    onChange={(v) => setDisplayMode(v as ViewerDisplayMode)}
                    options={[
                        { value: 'tabs', icon: <Rows3 size={14} />, title: '标签页' },
                        { value: 'paging', icon: <Eye size={14} />, title: '翻页' },
                        { value: 'thumbnails', icon: <Grid3x3 size={14} />, title: '缩略图' },
                        { value: 'stacked', icon: <ScrollText size={14} />, title: '长页' },
                    ]}
                />
                <Tooltip title="隐藏行号列标，更像页面展示">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
                        行号列标
                        <Switch size="small" checked={showHeaders} onChange={setShowHeaders} />
                    </span>
                </Tooltip>
                <Tooltip title="隐藏单元格网格线，内容区更干净">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
                        网格线
                        <Switch size="small" checked={showGridLines} onChange={setShowGridLines} />
                    </span>
                </Tooltip>
                <Tooltip title="页面模式：翻页 + 无行号列标 + 无网格线，最接近网页展示">
                    <Button
                        size="small"
                        type={isPageMode ? 'primary' : 'default'}
                        icon={<FileText size={14} />}
                        onClick={togglePageMode}
                    >
                        页面模式
                    </Button>
                </Tooltip>
            </div>
            <div style={{ flex: 1, minHeight: 0 }}>
                <UniverViewerCore
                    key={`${displayMode}-${showHeaders}-${showGridLines}-${showZoomControls}`}
                    snapshot={snapshot}
                    displayMode={displayMode}
                    showHeaders={showHeaders}
                    showGridLines={showGridLines}
                    showZoomControls={showZoomControls}
                    fitWidth={defaultFitWidth}
                    {...viewerProps}
                />
            </div>
        </div>
    );
};

export default ViewerWithModeSwitch;
