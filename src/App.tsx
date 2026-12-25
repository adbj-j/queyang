import { useUnitPreferences } from './units/useUnitPreferences';
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { useTranslation } from 'react-i18next';
import { LeftPanel } from './components/LeftPanel';
import { CategoryBar, type CatKey } from './components/CategoryBar';
import { Canvas } from './components/Canvas';
import { BalanceBar } from './components/BalanceBar';
import { CanvasHint } from './components/CanvasHint';
import { EmptyCanvasEntry } from './components/EmptyCanvasEntry';
import { Toast } from './components/Toast';
import { ToolBar } from './components/ToolBar';
import { CanvasMenu } from './components/CanvasMenu';
import { FeedbackButton } from './components/FeedbackButton';
import { ShareDialog } from './components/ShareDialog';
import { SharedCanvasDialog } from './components/SharedCanvasDialog';
import { HelpDialog } from './components/HelpDialog';
import { DocumentationCenter } from './components/DocumentationCenter';
import { documentationHash, parseDocumentationHash, preferredQuickStartDocument } from './components/docs/documentRoutes';
import { SettingsDialog } from './components/SettingsDialog';
import { EdgeInspectorPanel } from './components/detail/EdgeInspectorPanel';
import { EdgePortSettings } from './components/detail/EdgePortSettings';
import { locateGraphAtPath } from './explain/edgeCertificate';
import { driverOf } from './driverPortState';
import { resolveEdgeExplanation } from './explain/runtime';
import { selectedNodesDeep, useStore } from './store';
import { clearNativeTextSelection, preservesNativeTextSelection } from './nativeTextSelection';
import type { PlacementSelection } from './components/Palette';
import {
  CANVAS_FILE_MAX_BYTES,
  CanvasDocumentError,
  canvasDocumentErrorTranslationKey,
} from './persistence/canvasDocument';
import { useCanvasPersistenceNotice } from './persistence/canvasPersistenceNotice';
import { isHelpShortcut, TOOL_SHORTCUT_BY_KEY } from './canvasShortcuts';

function onAppPointerDownCapture(event: ReactPointerEvent<HTMLDivElement>) {
  if (!preservesNativeTextSelection(event.target)) clearNativeTextSelection();
}

function EdgeInspectorHost() {
  const { t } = useTranslation('calculation');
  const nodes = useStore((state) => state.nodes);
  const edges = useStore((state) => state.edges);
  const inspectedEdge = useStore((state) => state.inspectedEdge);
  const solveTrace = useStore((state) => state.solveTrace);
  const clearInspectedEdge = useStore((state) => state.clearInspectedEdge);
  const [showCalculation, setShowCalculation] = useState(false);
  const referenceKey = JSON.stringify(inspectedEdge);
  useEffect(() => setShowCalculation(false), [referenceKey]);
  const explanation = useMemo(
    () => inspectedEdge
      ? resolveEdgeExplanation({ nodes, edges, ref: inspectedEdge, solveTrace })
      : null,
    [edges, inspectedEdge, nodes, solveTrace],
  );

  if (!explanation) return null;
  const located = inspectedEdge ? locateGraphAtPath(nodes, edges, inspectedEdge) : null;
  const driverEdge = located?.ok ? located.location.edges.find((edge) => edge.id === inspectedEdge?.edgeId) : undefined;
  const hasSettings = !!driverEdge && !!driverOf(driverEdge);
  return <EdgeInspectorPanel
    explanation={explanation}
    onClose={clearInspectedEdge}
    settings={hasSettings && !showCalculation && inspectedEdge
      ? <EdgePortSettings reference={inspectedEdge} onViewCalculation={() => setShowCalculation(true)} /> : undefined}
    onBack={hasSettings && showCalculation ? () => setShowCalculation(false) : undefined}
    notice={driverEdge && (driverOf(driverEdge)?.ignoredInput || driverOf(driverEdge)?.ignoredOutput)
      ? t('edgeSettings.ignoredFormula') : undefined}
  />;
}

function useMobileLayout() {
  const [mobile, setMobile] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches
  ));

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const update = () => setMobile(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  return mobile;
}

type PlacementInputMode = 'click' | 'drag';

function usePlacementInputMode() {
  const [mode, setMode] = useState<PlacementInputMode>(() => (
    typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches ? 'click' : 'drag'
  ));

  useEffect(() => {
    const updateFromPointer = (event: PointerEvent) => {
      const coarseOnly = window.matchMedia('(pointer: coarse)').matches
        && !window.matchMedia('(any-pointer: fine)').matches;
      setMode(event.pointerType === 'mouse' && !coarseOnly ? 'drag' : 'click');
    };
    window.addEventListener('pointerdown', updateFromPointer, true);
    return () => window.removeEventListener('pointerdown', updateFromPointer, true);
  }, []);

  return mode;
}

// 视图切换药丸已去掉（数据库入口暂时撤下，Database 组件保留待后续再挂）。画布全屏。
export default function App() {
  useUnitPreferences();
  const { t } = useTranslation('common');
  const mobile = useMobileLayout();
  useEffect(() => {
    if (window.location.hash === '#thermal-plugins') window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }, []);
  const placementInputMode = usePlacementInputMode();
  const persistenceNotice = useCanvasPersistenceNotice();
  const [cat, setCat] = useState<CatKey>('building');
  const [paletteOpen, setPaletteOpen] = useState(() => (
    typeof window !== 'undefined'
    && !window.matchMedia('(max-width: 767px)').matches
    && useStore.getState().nodes.length > 0
  )); // 空画布保持安静；恢复已有桌面画布时仍展开侧栏。手机始终先回画布。
  const [placement, setPlacement] = useState<PlacementSelection | null>(null);
  const [mobileNodeDetailOpen, setMobileNodeDetailOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [documentationDocumentId, setDocumentationDocumentId] = useState(() => (
    typeof window === 'undefined' ? null : parseDocumentationHash(window.location.hash, preferredQuickStartDocument())
  ));
  const documentationOpen = documentationDocumentId != null;
  const canvasFileRef = useRef<HTMLInputElement>(null);
  const canvasEmpty = useStore((state) => state.nodes.length === 0);
  const notice = useStore((state) => state.notice);
  const hasBlockingError = useStore((state) => (
    state.diagnostics.some((diagnostic) => diagnostic.blocking)
    || !!state.conflict?.messages.length
  ));
  // 画中画里的内部节点也属于手机端当前选择；切换内部节点时必须重新等待用户点“配置”。
  const selectedNodeKey = useStore((state) => selectedNodesDeep(state.nodes).map((node) => node.id).sort().join('|'));
  const diagnosticFocus = useStore((state) => state.diagnosticFocus);
  const brand = {
    accent: t('app.brandAccent'),
    body: t('app.brandBody'),
    domain: t('app.brandDomain'),
  };
  const emptyEntryVisible = canvasEmpty && !documentationOpen && !paletteOpen && placement == null && !notice && !hasBlockingError;

  const closeDocumentation = useCallback(() => {
    setDocumentationDocumentId(null);
    if (parseDocumentationHash(window.location.hash)) {
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
    }
  }, []);

  const openDocumentation = useCallback(() => {
    setPlacement(null);
    setPaletteOpen(false);
    setMobileNodeDetailOpen(false);
    const documentId = parseDocumentationHash(window.location.hash, preferredQuickStartDocument()) ?? preferredQuickStartDocument();
    setDocumentationDocumentId(documentId);
    if (window.location.hash !== documentationHash(documentId)) {
      window.history.pushState(window.history.state, '', `${window.location.pathname}${window.location.search}${documentationHash(documentId)}`);
    }
  }, []);

  useEffect(() => {
    const syncDocumentationHash = () => {
      const documentId = parseDocumentationHash(window.location.hash, preferredQuickStartDocument());
      setDocumentationDocumentId(documentId);
      if (window.location.hash === '#quick-start' && documentId) {
        window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${documentationHash(documentId)}`);
      }
    };
    syncDocumentationHash();
    window.addEventListener('hashchange', syncDocumentationHash);
    window.addEventListener('popstate', syncDocumentationHash);
    return () => {
      window.removeEventListener('hashchange', syncDocumentationHash);
      window.removeEventListener('popstate', syncDocumentationHash);
    };
  }, []);

  const openCanvasFile = useCallback(() => {
    canvasFileRef.current?.click();
  }, [t]);
  const onCanvasFilePick = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // 复位：同一文件可以再次打开。
    if (!file) return;
    if (file.size > CANVAS_FILE_MAX_BYTES) {
      window.alert(t('app.errors.fileTooLarge', {
        size: Math.round(CANVAS_FILE_MAX_BYTES / 1024 / 1024),
      }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try { useStore.getState().importCanvas(String(reader.result)); }
      catch (error) {
        const reason = error instanceof CanvasDocumentError
          ? t(canvasDocumentErrorTranslationKey(error.code))
          : t('app.errors.canvasDocument.unknown');
        window.alert(t('app.errors.openFailed', { reason }));
      }
    };
    reader.onerror = () => window.alert(t('app.errors.readFailed'));
    reader.readAsText(file);
  }, [t]);

  // 浏览器从桌面宽度收窄到手机宽度时也回到画布主页；真实手机首屏与响应式调试保持一致。
  useEffect(() => {
    if (mobile) setPaletteOpen(false);
  }, [mobile]);

  // 手机端更换选中对象时先停在底部操作栏，详情必须由用户明确点击「配置」后打开。
  useEffect(() => {
    if (mobile) setMobileNodeDetailOpen(false);
  }, [mobile, selectedNodeKey]);

  useEffect(() => {
    if (!diagnosticFocus?.openSettings) return;
    setPlacement(null);
    setPaletteOpen(false);
    setMobileNodeDetailOpen(true);
  }, [diagnosticFocus]);

  // 画布快捷键：工具 H/V/P/X、剪刀兼容 Shift+D、N 添加面板、优先度 1-9、B 复制、? 帮助、Esc 逐层退出。
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const st = useStore.getState();
      if (e.key === 'Escape') {
        if (e.defaultPrevented || document.querySelector('[data-escape-layer]')) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        clearNativeTextSelection();
        // Esc 逐层收起:① 关计算原理 → ② 关折叠画中画 → ③ 关 LeftPanel → ④ 退非默认工具 → ⑤ 关建造菜单。
        if (placement) setPlacement(null);
        else if (st.inspectedEdge) st.clearInspectedEdge();
        else if (st.previewGroup) st.setPreviewGroup(null);
        else if (st.nodes.some((n) => n.selected)) { st.deselectAll(); setPaletteOpen(false); }
        else if (st.tool !== 'hand') st.setTool('hand');
        else setPaletteOpen(false);
        return;
      }
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (document.querySelector('[data-escape-layer]')) return;
      const key = e.key.toLowerCase();
      if (isHelpShortcut(e)) {
        e.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        st.setTool(st.tool === 'cut' ? 'hand' : 'cut');
      } else if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && st.tool === 'priority' && /^[1-9]$/.test(e.key)) {
        e.preventDefault();
        st.setPriorityLevel(Number(e.key));
      } else if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && TOOL_SHORTCUT_BY_KEY[key]) {
        e.preventDefault();
        st.setTool(TOOL_SHORTCUT_BY_KEY[key]);
      } else if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && key === 'n') {
        e.preventDefault();
        st.deselectAll();
        setPlacement(null);
        setPaletteOpen((open) => !open);
      } else if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && key === 'b') {
        if (st.duplicateSelectedMaterialNodes().length > 0) e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [placement, t]);

  const beginPlacement = (selection: PlacementSelection) => {
    const store = useStore.getState();
    store.deselectAll();
    store.setTool('hand');
    setPaletteOpen(false);
    setPlacement(selection);
  };

  // 待放置时重新打开选项面板，视为放弃当前对象并重新选择。
  useEffect(() => {
    if (paletteOpen) setPlacement(null);
  }, [paletteOpen]);

  return (
    <div className={`oni-app-shell relative h-screen w-screen overflow-hidden bg-canvas text-fg ${placement ? 'oni-placement-active' : ''} ${mobile && selectedNodeKey ? 'oni-mobile-selection-active' : ''} ${mobile && mobileNodeDetailOpen ? 'oni-mobile-detail-open' : ''}`} onPointerDownCapture={onAppPointerDownCapture}>
      <ReactFlowProvider>
        {/* 画布铺满，建造菜单面板 + 底部分类栏 + 工具区都浮在画布上（照搬游戏） */}
        <div className="relative h-full overflow-hidden">
          <Canvas placement={placement?.payload ?? null} onPlacementComplete={() => setPlacement(null)} />
          {emptyEntryVisible && (
            <EmptyCanvasEntry
              brand={brand}
              inputMode={placementInputMode}
              onOpenCanvas={openCanvasFile}
              onOpenHelp={() => setHelpOpen(true)}
              onOpenDocumentation={openDocumentation}
              showBalanceGuide={!persistenceNotice.notice}
            />
          )}
          {!emptyEntryVisible && <div className="oni-brand-wordmark oni-desktop-only pointer-events-none absolute left-[72px] top-2 z-10 flex h-14 flex-col items-start justify-center whitespace-nowrap leading-none" aria-hidden>
            <span className="oni-brand-wordmark-main">
              <span className="oni-brand-wordmark-oni">{brand.accent}</span>
              <span className="oni-brand-wordmark-canvas">{brand.body}</span>
            </span>
            <span className="oni-brand-wordmark-domain">{brand.domain}</span>
          </div>}
          <CanvasHint
            paletteOpen={paletteOpen}
            placement={placement}
            inputMode={placementInputMode}
            onCancelPlacement={() => setPlacement(null)}
          />
          <Toast />
          <BalanceBar />
          <LeftPanel
            cat={cat}
            setCat={setCat}
            mobile={mobile}
            mobileDetailOpen={mobileNodeDetailOpen}
            paletteOpen={paletteOpen}
            onClosePalette={() => setPaletteOpen(false)}
            onPlace={beginPlacement}
          />
          <EdgeInspectorHost />
          <CategoryBar
            cat={cat}
            setCat={setCat}
            paletteOpen={paletteOpen}
            setPaletteOpen={setPaletteOpen}
            onConfigureSelected={() => setMobileNodeDetailOpen(true)}
          />
          <ToolBar />
          <CanvasMenu
            onOpenCanvas={openCanvasFile}
            onOpenDocumentation={openDocumentation}
            onOpenHelp={() => setHelpOpen(true)}
            onOpenFeedback={() => setFeedbackOpen(true)}
            onOpenShare={() => setShareOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
          <FeedbackButton open={feedbackOpen} onOpenChange={setFeedbackOpen} />
          <ShareDialog open={shareOpen} onOpenChange={setShareOpen} />
          <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
          <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
          <SharedCanvasDialog />
          {documentationDocumentId && (
            <DocumentationCenter documentId={documentationDocumentId} onExit={closeDocumentation} />
          )}
          <input ref={canvasFileRef} type="file" accept="application/json,.json" className="hidden" onChange={onCanvasFilePick} />
        </div>
      </ReactFlowProvider>
    </div>
  );
}
