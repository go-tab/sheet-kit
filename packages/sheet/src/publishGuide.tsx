import { ICommandService, IUniverInstanceService, UniverInstanceType, type Univer, type Workbook } from '@univerjs/core';
import { IRenderManagerService, SHEET_VIEWPORT_KEY, type RenderUnit } from '@univerjs/engine-render';
import { SheetSkeletonManagerService } from '@univerjs/sheets-ui';
import '@univerjs/sheets/facade';
import React from 'react';
import { sheetContentSize } from './snapshotMetrics';

/**
 * 发布边界参考线：在编辑器画布上标出「发布到网页后一屏能直接看到的区域」。
 *
 * 边界按发布页的参考可视区（画布像素）与发布缩放换算成内容坐标：
 *   - 适配宽度：发布缩放 = 参考宽 / 内容宽（与查看器同口径夹在 [0.25, 2]），
 *     一屏可见内容 = 参考尺寸 / 发布缩放；
 *   - 实际大小：发布缩放 100%，一屏可见内容 = 参考尺寸。
 * 超出边界的内容在发布页需要滚动才能看到，覆盖层用虚线 + 边界外淡色提示。
 *
 * 屏幕坐标换算与引擎渲染同口径：(内容坐标 + 表头 - 视口滚动) * 缩放；
 * 冻结行列不随主视口滚动，边界线在冻结分界处按各自视口分段绘制。
 */

export interface ViewportGuide {
    /** 发布页参考可视区宽（画布像素，已扣外壳） */
    width: number;
    /** 发布页参考可视区高（画布像素，已扣外壳） */
    height: number;
    /** 发布缩放口径：适配宽度 / 实际大小 */
    zoom: 'fit-width' | 'actual';
}

export interface GuideRuntime {
    univer: Univer;
    workbook: { save?: () => unknown } | null;
}

interface GuideArea {
    visibleW: number;
    visibleH: number;
    publishZoom: number;
    contentW: number;
    contentH: number;
}

interface GuideLine {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
}

interface GuideFrame {
    w: number;
    h: number;
    /** 画布在容器内的偏移与尺寸（容器顶部还有 ribbon/公式栏） */
    ox: number;
    oy: number;
    cw: number;
    ch: number;
    lines: GuideLine[];
    corner: { x: number; y: number };
    tint: { bx: number; by: number };
    area: GuideArea;
}

const GUIDE_COLOR = '#2f54eb';

/** 按当前 sheet 内容与参考可视区换算发布缩放与一屏可见内容尺寸 */
export function computeGuideArea(snapshot: unknown, guide: ViewportGuide, activeSheetId?: string): GuideArea {
    const wb = snapshot as { sheets?: Record<string, unknown>; sheetOrder?: string[]; activeSheetId?: string } | null;
    const id = activeSheetId ?? wb?.activeSheetId ?? wb?.sheetOrder?.[0];
    const sheet = id ? wb?.sheets?.[id] : undefined;
    const { width: contentW, height: contentH } = sheetContentSize(sheet);
    let publishZoom = 1;
    let visibleW = guide.width;
    let visibleH = guide.height;
    if (guide.zoom === 'fit-width' && contentW > 0) {
        publishZoom = Math.min(Math.max(guide.width / contentW, 0.25), 2);
        visibleW = guide.width / publishZoom;
        visibleH = guide.height / publishZoom;
    }
    return { visibleW, visibleH, publishZoom, contentW, contentH };
}

/**
 * 编辑器画布上的发布边界覆盖层。
 *
 * 只读覆盖：pointer-events 全穿透，不影响编辑操作；随滚动 / 缩放 / 改内容 /
 * 换 sheet / 容器尺寸实时重算（命令订阅 + ResizeObserver，rAF 合帧）。
 */
export const PublishGuideOverlay: React.FC<{
    runtimeRef: React.MutableRefObject<GuideRuntime | null>;
    containerRef: React.RefObject<HTMLDivElement | null>;
    guide: ViewportGuide;
}> = ({ runtimeRef, containerRef, guide }) => {
    const [frame, setFrame] = React.useState<GuideFrame | null>(null);
    const clipId = `guide-clip-${React.useId().replace(/\W/g, '')}`;

    React.useEffect(() => {
        let disposed = false;
        let raf = 0;
        let poll = 0;
        let unsub: (() => void) | null = null;
        let cache: { area: GuideArea; freeze?: { startRow?: number; startColumn?: number } } | null = null;
        let cacheAt = 0;

        const update = () => {
            if (disposed) return;
            const rt = runtimeRef.current;
            const container = containerRef.current;
            if (!rt || !container) return;
            const injector = rt.univer.__getInjector();
            const unit = injector.get(IUniverInstanceService).getCurrentUnitOfType<Workbook>(UniverInstanceType.UNIVER_SHEET);
            const renderUnit = (unit ? injector.get(IRenderManagerService).getRenderUnitById(unit.getUnitId()) : null) as RenderUnit | null;
            const skeleton = renderUnit?.with(SheetSkeletonManagerService).getCurrentSkeleton();
            const scene = renderUnit?.scene;
            if (!skeleton || !scene) return; // 骨架未就绪：轮询会再触发

            // 内容尺寸与冻结取 live 快照，限频 250ms，滚动帧复用缓存；
            // 快照可能不带 activeSheetId，激活 sheet 以引擎单元为准
            const activeId = unit ? unit.getActiveSheet().getSheetId() : undefined;
            const now = performance.now();
            if (!cache || now - cacheAt > 250) {
                const snap = rt.workbook?.save?.() as {
                    sheets?: Record<string, { freeze?: { startRow?: number; startColumn?: number } }>;
                } | null;
                cache = {
                    area: computeGuideArea(snap, guide, activeId),
                    freeze: activeId ? snap?.sheets?.[activeId]?.freeze : undefined,
                };
                cacheAt = now;
            }
            const area = cache.area;
            const { visibleW, visibleH } = area;

            const scale = scene.getAncestorScale();
            const zx = scale.scaleX || 1;
            const zy = scale.scaleY || 1;
            const main = scene.getViewport(SHEET_VIEWPORT_KEY.VIEW_MAIN);
            const sx = main?.viewportScrollX ?? 0;
            const sy = main?.viewportScrollY ?? 0;
            const hdrW = skeleton.rowHeaderWidth;
            const hdrH = skeleton.columnHeaderHeight;

            // 画布在容器内的偏移：容器顶部还有 ribbon / 公式栏，覆盖层坐标需加偏移
            const canvasRect = renderUnit.engine.getCanvasElement().getBoundingClientRect();
            const boxRect = container.getBoundingClientRect();
            if (canvasRect.width <= 0 || canvasRect.height <= 0) return; // 画布未落布局：等下次触发
            const ox = canvasRect.left - boxRect.left;
            const oy = canvasRect.top - boxRect.top;

            // 冻结分界（内容像素）：冻结区不随主视口滚动
            const startCol = cache.freeze?.startColumn ?? 0;
            const startRow = cache.freeze?.startRow ?? 0;
            const fw = startCol > 0 ? skeleton.columnWidthAccumulation[startCol - 1] ?? 0 : 0;
            const fh = startRow > 0 ? skeleton.rowHeightAccumulation[startRow - 1] ?? 0 : 0;

            const lines: GuideLine[] = [];
            // 右边界（内容 x = visibleW）：冻结行带与主区各一段，纵向滚动只作用于主区
            const rx = (hdrW + visibleW - (visibleW >= fw ? sx : 0)) * zx + ox;
            const vSegs: Array<[number, number, number]> = [[0, Math.min(visibleH, fh), 0]];
            if (visibleH > fh) vSegs.push([fh, visibleH, sy]);
            for (const [ya, yb, scrollY] of vSegs) {
                if (yb <= ya) continue;
                lines.push({ x1: rx, y1: (hdrH + ya - scrollY) * zy + oy, x2: rx, y2: (hdrH + yb - scrollY) * zy + oy });
            }
            // 下边界（内容 y = visibleH）：冻结列带与主区各一段，横向滚动只作用于主区
            const by = (hdrH + visibleH - (visibleH >= fh ? sy : 0)) * zy + oy;
            const hSegs: Array<[number, number, number]> = [[0, Math.min(visibleW, fw), 0]];
            if (visibleW > fw) hSegs.push([fw, visibleW, sx]);
            for (const [xa, xb, scrollX] of hSegs) {
                if (xb <= xa) continue;
                lines.push({ x1: (hdrW + xa - scrollX) * zx + ox, y1: by, x2: (hdrW + xb - scrollX) * zx + ox, y2: by });
            }

            setFrame({
                w: container.clientWidth,
                h: container.clientHeight,
                ox,
                oy,
                cw: canvasRect.width,
                ch: canvasRect.height,
                lines,
                corner: { x: hdrW * zx + ox, y: hdrH * zy + oy },
                tint: { bx: rx, by },
                area,
            });
            if (poll) {
                window.clearInterval(poll);
                poll = 0;
            }
        };

        const schedule = () => {
            if (disposed) return;
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(update);
        };

        // 命令订阅等运行时就绪后挂一次：滚动 / 缩放 / 编辑 / 换 sheet 都会发命令
        const ensureSub = () => {
            if (unsub || disposed) return;
            const rt = runtimeRef.current;
            if (!rt) return;
            const disposable = rt.univer.__getInjector().get(ICommandService).onCommandExecuted(schedule);
            unsub = () => disposable.dispose();
        };

        const ro = new ResizeObserver(schedule);
        if (containerRef.current) ro.observe(containerRef.current);
        poll = window.setInterval(() => {
            ensureSub();
            schedule();
        }, 150);
        schedule();

        return () => {
            disposed = true;
            cancelAnimationFrame(raf);
            if (poll) window.clearInterval(poll);
            ro.disconnect();
            unsub?.();
        };
    }, [runtimeRef, containerRef, guide.width, guide.height, guide.zoom]);

    if (!frame) return null;
    const { area } = frame;
    const overflow = area.contentW > area.visibleW + 1 || area.contentH > area.visibleH + 1;
    const zoomLabel = guide.zoom === 'fit-width' ? `适配宽度 ${Math.round(area.publishZoom * 100)}%` : '实际大小 100%';
    const sizeLabel = `${Math.round(area.contentW)}×${Math.round(area.contentH)}`;
    // 标签贴在边界右下角内侧，越界时夹回容器，保证始终可读
    const chipW = 252;
    const chipH = 46;
    const chipLeft = Math.min(Math.max(frame.tint.bx - chipW - 10, 8), Math.max(frame.w - chipW - 8, 8));
    const chipTop = Math.min(Math.max(frame.tint.by + 10, 8), Math.max(frame.h - chipH - 8, 8));

    return (
        <div
            data-publish-guide
            style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 8 }}
        >
            <svg width={frame.w} height={frame.h} style={{ position: 'absolute', inset: 0, display: 'block' }}>
                <defs>
                    <clipPath id={clipId}>
                        <rect x={frame.ox} y={frame.oy} width={frame.cw} height={frame.ch} />
                    </clipPath>
                </defs>
                <g clipPath={`url(#${clipId})`}>
                    {/* 边界外淡色：发布页需要滚动才能看到的区域 */}
                    <rect x={frame.tint.bx} y={frame.oy} width={Math.max(frame.ox + frame.cw - frame.tint.bx, 0)} height={frame.ch} fill="rgba(47, 84, 235, 0.05)" />
                    <rect x={frame.ox} y={frame.tint.by} width={frame.cw} height={Math.max(frame.oy + frame.ch - frame.tint.by, 0)} fill="rgba(47, 84, 235, 0.05)" />
                    {frame.lines.map((l, i) => (
                        <line
                            key={i}
                            x1={l.x1}
                            y1={l.y1}
                            x2={l.x2}
                            y2={l.y2}
                            stroke={GUIDE_COLOR}
                            strokeWidth={1.5}
                            strokeDasharray="6 4"
                        />
                    ))}
                    {/* A1 起点角标 */}
                    <path
                        d={`M ${frame.corner.x + 12} ${frame.corner.y} L ${frame.corner.x} ${frame.corner.y} L ${frame.corner.x} ${frame.corner.y + 12}`}
                        fill="none"
                        stroke={GUIDE_COLOR}
                        strokeWidth={2}
                    />
                </g>
            </svg>
            <div
                style={{
                    position: 'absolute',
                    left: chipLeft,
                    top: chipTop,
                    width: chipW,
                    padding: '4px 10px',
                    borderRadius: 6,
                    border: `1px solid rgba(47, 84, 235, 0.35)`,
                    background: 'rgba(255, 255, 255, 0.94)',
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.12)',
                    fontSize: 12,
                    lineHeight: '19px',
                    color: '#1f2937',
                    whiteSpace: 'nowrap',
                }}
            >
                <div>
                    发布可视区 {guide.width}×{guide.height} · {zoomLabel}
                </div>
                <div style={{ color: '#6b7280' }}>
                    {area.contentW <= 0
                        ? '当前 sheet 无内容'
                        : overflow
                          ? `内容 ${sizeLabel}，超出部分需滚动`
                          : `内容 ${sizeLabel}，一屏可完整展示`}
                </div>
            </div>
        </div>
    );
};

export default PublishGuideOverlay;