import { temperatureFromC, temperatureSymbol } from '../../units/temperature';
import { useUnitPreferences } from '../../units/useUnitPreferences';
import { isRocketTravelMaterialId } from '../../data/rocketIdentity';
import { Handle, Position, useStoreApi, useUpdateNodeInternals, type NodeProps } from '@xyflow/react';
import { useLayoutEffect, useRef } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useCanvasPresentationStore as useStore } from '../canvasPresentationStore';
import type { MaterialNodeData } from '../../types';
import { iconUrl } from '../../data/database';
import { flowLabel } from '../../units/flowPresentation';
import {
  materialTemperaturePresentation,
  type VisibleMaterialTemperaturePresentation,
} from '../../utils/materialTemperaturePresentation';
import { LOGISTICS_ICON, logisticsIconTintOverlayStyle, logisticsPortIcon, transportPhaseOfMaterial, type TransportPhase } from '../logisticsIcons';
import { DEFAULT_LOGISTICS_PRIORITY, logisticsChannelMeta, normalizeLogisticsChannel } from '../../logisticsChannels';
import { normalizeTransportData } from '../../transportGraph';
import { activeExternalFlowDirection } from '../../materialInterfaces';
import { materialExternalPortPresentation } from '../../utils/materialExternalPortPresentation';
import { materialQuantityPresentation } from '../../utils/materialQuantityPresentation';
import { formatStockCycles, materialStockRunway, stockRunwayUnitKind } from '../../utils/materialStockRunway';
import { materialSettlementContext } from '../../utils/materialSettlementContext';
import { materialNodeDisplayName } from '../../data/itemMaterialDisplay';
import { officialGameName } from '../../i18n/game';
import { localizedLogisticsChannel } from '../../i18n/logistics';
import { localizedIndeterminateReason, withSolverStatusTitle } from '../../i18n/solverStatus';
import { useResolvedTheme } from '../../theme/themePreference';
import {
  CANVAS_COLOR_TOKENS as canvasColor,
  CANVAS_THEME_PALETTES,
  canvasChannelTextColor,
  canvasPaletteFor,
} from '../../theme/canvasPalette';
import { foldGraphContainingNodeData } from '../foldGraphContext';
import { MATERIAL_BODY_HANDLE_ID, MATERIAL_BODY_HORIZONTAL_PADDING } from '../../graph/materialBodyGeometry';
import { observeMaterialBody } from './materialBodyObserver';

// 连线 handle 保留(浮动边需要 source/target)但始终隐形 —— 不显示灰圆点
const handleCls = 'nodrag !h-2 !w-2 !min-w-0 !border-0 !bg-transparent !opacity-0';
const halo = { textShadow: '0 1px 3px var(--color-paper), 0 0 2px var(--color-paper)' };
const tempHalo = { textShadow: '0 1px 0 var(--color-paper), 0 0 4px var(--color-paper), 0 0 2px var(--color-paper)' };
const HEAT_ICON = '/oni-icons/ui/temperature/heat_source_red.png';

type InteractionT = TFunction<'interaction'>;

const temperatureToneClass: Record<VisibleMaterialTemperaturePresentation['tone'], string> = {
  pending: 'text-purple-700',
  fixed: 'text-blue-600',
  variable: 'text-temperature-variable',
  muted: 'text-ink-soft',
};

function localizedLineNoun(phase: TransportPhase, t: InteractionT): string {
  if (phase === 'solid') return t('material.lines.rail');
  if (phase === 'power') return t('material.lines.grid');
  if (phase === 'heat') return t('material.lines.heatPipe');
  if (phase === 'other') return t('material.lines.transfer');
  return t('material.lines.pipe');
}

// 物质 = 资源枢纽：图标 + 名 + 「对外开口」externalPort。开口端(0 生产者/0 消费者)默认隐式输入/输出(幽灵·求解算净额);
// pin=固定值驱动(蓝)，balance=外部平衡断点(琥珀)，transport=送入/取出虚拟池的独立端点。
export function MaterialNode({ id, data, selected }: NodeProps) {
  useUnitPreferences();
  const bodyBoundsRef = useRef<HTMLDivElement>(null);
  const updateNodeInternals = useUpdateNodeInternals();
  const { getState: getFlowState } = useStoreApi();
  useLayoutEffect(() => {
    const body = bodyBoundsRef.current;
    if (!body) return;
    // 名称/温度变化可能不改变附属口撑大的外框，仍需刷新主体连接框。
    // 同一画布共用监听器，一批尺寸变化只刷新一次；预览使用独立的 provider。
    return observeMaterialBody(getFlowState, body, id, updateNodeInternals);
  }, [id, getFlowState, updateNodeInternals]);
  const { t, i18n } = useTranslation('interaction');
  const { t: tCommon } = useTranslation('common');
  const resolvedTheme = useResolvedTheme();
  const canvasPalette = canvasPaletteFor(resolvedTheme);
  const d = data as MaterialNodeData;
  const isRocketTravel = isRocketTravelMaterialId(d.materialId);
  const material = useStore((s) => s.library.materials[d.materialId]);
  // 按本地节点取外部账本；运输量另由对应端点给出，不使用池的内部净额。
  const entry = useStore((s) => s.balance.find((b) => b.nodeId === id));
  const poolPorts = useStore((s) => s.poolPorts);
  const transportSolvePending = useStore((s) => s.solveDirty || s.solveIncomplete != null || s.solveStatus === 'running');
  const conflicted = useStore((s) => s.conflict?.nodeIds.includes(id) ?? false);
  const transportConflict = useStore((s) => s.conflict != null);
  const resultBlocked = useStore((s) => s.conflict != null || s.undetermined.includes(id));
  const undet = useStore((s) => s.undetermined.includes(id)); // 欠定:流量没被唯一定下 → 琥珀
  const nodeReason = useStore((s) => s.solveTrace.nodeReasons?.[id]);
  const surplusIssue = useStore((s) => s.solveTrace.materialSurplusIssues?.find((issue) => issue.material === id));
  const isTestMaterial = !!d.testMaterial;
  const priorityTool = useStore((s) => s.tool === 'priority'); // 优先级模式开启时 → 即使默认优先级也显数字
  const materialIconSrc = isTestMaterial
    ? ''
    : d.materialId === 'Heat'
    ? HEAT_ICON
    : iconUrl(d.materialId);
  const temperatureNodes = useStore((s) => s.nodes);
  const temperatureEdges = useStore((s) => s.edges);
  const temperatureSolveDirty = useStore((s) => s.solveDirty);
  const temperatureGraph = foldGraphContainingNodeData(temperatureNodes, temperatureEdges, id, d)
    ?? { nodes: temperatureNodes, edges: temperatureEdges, groupPath: [] };
  // Zustand selector 只能返回稳定快照；presentation 在组件内派生，避免新对象触发无限订阅更新。
  const temperaturePresentation = materialTemperaturePresentation(
    temperatureGraph.nodes,
    temperatureGraph.edges,
    id,
    temperatureSolveDirty,
  );
  const temperatureValueC = temperaturePresentation.visible ? temperaturePresentation.valueC : undefined;
  const name = materialNodeDisplayName(d);
  const officialZhName = !isTestMaterial ? officialGameName(d.materialId, { locale: 'zh-CN' }) : null;
  const officialEnName = !isTestMaterial ? officialGameName(d.materialId, { locale: 'en' }) : null;
  // 仅替换能与官方中文名精确对应的单一名称；生长度、多主要材料物品等复合名保留原样。
  const mainTitle = i18n.resolvedLanguage === 'en' && officialZhName === name
    ? officialEnName ?? name
    : name;
  const roundedTemperature = Number.isFinite(temperatureValueC) ? Number(temperatureFromC(temperatureValueC ?? 0).toFixed(2)) : undefined;
  const tempLabel = !temperaturePresentation.visible || temperaturePresentation.variant === 'ignored'
    ? undefined
    : temperaturePresentation.variant === 'variable'
      ? temperaturePresentation.status === 'pending' || roundedTemperature == null
        ? temperaturePresentation.variableName ?? '?'
        : t('material.temperature.variableSolved', { name: temperaturePresentation.variableName ?? '?', value: roundedTemperature, unit: temperatureSymbol() })
      : temperaturePresentation.variant === 'solve' && temperaturePresentation.status === 'pending'
        ? t('material.temperature.pending')
        : roundedTemperature != null
          ? `${roundedTemperature}${temperatureSymbol()}`
          : undefined;
  const tempClass = temperaturePresentation.visible
    ? temperatureToneClass[temperaturePresentation.tone]
    : temperatureToneClass.pending;
  const traceEdges = useStore((s) => s.solveTrace.edges);
  const stockRunway = stockRunwayUnitKind(d.materialId) ? materialStockRunway({
    nodeId: id,
    materialId: d.materialId,
    stockAmount: d.stockAmount,
    edges: temperatureEdges,
    traceEdges,
    externalOutputGs: entry?.externalOutput,
    pending: transportSolvePending || resultBlocked || undet,
  }) : undefined;
  const stockBadgeText = !stockRunway || d.stockAmount == null || d.stockAmount <= 0
    ? undefined
    : stockRunway.status === 'ok'
      ? t('material.stockRunway.badge', { cycles: formatStockCycles(stockRunway.cycles ?? 0) })
      : stockRunway.status === 'no-consumption'
        ? t('material.stockRunway.badgeNoConsumption')
        : stockRunway.status === 'pending'
          ? t('material.stockRunway.badgePending')
          : undefined;
  const mainIcon = !isTestMaterial ? (
    <img src={materialIconSrc} alt="" className="oni-mat-icon h-9 w-9 shrink-0 object-contain"
      onError={(e) => (e.currentTarget.style.display = 'none')} />
  ) : null;

  const settlementContext = materialSettlementContext(temperatureNodes, temperatureEdges);
  const settlement = settlementContext.settlement(id, d);
  const effectivePort = settlementContext.externalPort(id, d);
  const surplusPolicy = settlement === 'all' ? 'all' : undefined;
  const ep = effectivePort?.mode === 'pool' || (surplusPolicy === 'all' && effectivePort?.mode === 'balance' && effectivePort.dir !== 'in')
    ? undefined : effectivePort;
  const pinned = ep?.mode === 'pin';
  const balance = settlement === 'breakpoint';
  const quantity = materialQuantityPresentation({
    port: ep, entry, explicitPolicy: surplusPolicy != null,
    pending: transportSolvePending, blocked: resultBlocked,
  });
  const net = quantity.ready ? entry?.net ?? 0 : 0;
  // 已填写的条件始终保留；旧结果不能与新条件相加，或伪装为新条件下的实际量。
  const dispVal = pinned ? ep.value : quantity.ready ? quantity.actualOutput! - quantity.actualInput! : 0;
  const settlementTitle = settlement === 'normal' ? undefined
    : t(settlement === 'all' ? 'material.surplus.all' : 'material.surplus.hold');
  const balDir = ep?.mode === 'balance' ? ep.dir : undefined; // 无实际流量时的旧端口配置方向。
  // 自动平衡优先级(默认 1=内部优先):1 时平时不显数字、只在优先级模式开启时显;>1 一直显(照搬游戏「非默认才常驻」)。
  const balPri = ep?.mode === 'balance' ? (ep.priority ?? 1) : 1;
  const showBalPri = balance && ep?.mode === 'balance' && ep.dir === 'in' && (balPri > 1 || priorityTool);
  // 实际求解方向优先：默认输出的平衡断点在严格无解后可能反向兜底输入。
  const activeExternalDirection = activeExternalFlowDirection(ep, dispVal);
  const isInput = activeExternalDirection === 'in';
  const isOutput = activeExternalDirection === 'out';
  const phase = transportPhaseOfMaterial(d.materialId, material?.category);
  const storagePhase = phase === 'gas' || phase === 'liquid' ? phase : 'solid';
  const externalPresentation = materialExternalPortPresentation({
    externalPort: ep,
    settlement,
    actualDirection: activeExternalDirection,
    configuredDirection: balDir ?? null,
    storagePhase,
  });
  const foldInterfaceDirection = d.foldPortDirection === 'input'
    ? 'in'
    : d.foldPortDirection === 'output'
      ? 'out'
      : null;
  // foldPortDirection 只存在于所属系统的子图副本。画中画里优先显示系统接口，
  // 不把共享根物质上的固定值或净流量误当成该系统自己的接口说明。
  const showExt = externalPresentation.visible && foldInterfaceDirection == null
    && (!balance || pinned || isInput || isOutput);
  const showExternalOnLeft = showExt && externalPresentation.placementDirection === 'in';
  const showExternalOnRight = showExt && externalPresentation.placementDirection === 'out';
  const showFoldOnLeft = foldInterfaceDirection === 'in';
  const showFoldOnRight = foldInterfaceDirection === 'out';

  // 配置决定标记和方向；只有本端点已认证的求解值才显示为转运量。
  const transportConfig = normalizeTransportData(d).transport;
  const transportRole = transportConfig?.role;
  const transport = transportConfig ? logisticsChannelMeta(transportConfig.channel) : undefined;
  const transportText = transport ? localizedLogisticsChannel(transport, tCommon, i18n.resolvedLanguage) : undefined;
  const transportFlow = transportConfig && transportRole ? poolPorts.find((port) => (
    port.matNodeId === id && port.role === transportRole
      && normalizeLogisticsChannel(port.poolName) === transportConfig.channel
  )) : undefined;
  const transportDetermined = !transportSolvePending && !transportConflict && transportFlow?.determined === true;
  const transportPriority = transportConfig?.priority ?? DEFAULT_LOGISTICS_PRIORITY;
  const showTransportPriority = transportRole != null && (transportPriority !== DEFAULT_LOGISTICS_PRIORITY || priorityTool);
  const lineNoun = localizedLineNoun(phase, t);
  const transportName = transportText ? t('material.logisticsName', {
    channel: transportText.name, material: mainTitle, line: lineNoun,
  }) : '';
  const transportWord = transportRole
    ? t(transportRole === 'deposit' ? 'material.depositInto' : 'material.withdrawFrom', { name: transportName })
    : t('material.transportDirectionPending', { name: transportName });
  const transportTitle = transportRole
    ? t('material.logisticsTooltip', { action: transportWord, priority: transportPriority })
    : t('material.transportDirectionRequired');
  const transportIcon = transportRole ? logisticsPortIcon(phase, transportRole) : LOGISTICS_ICON;
  const transportValue = transportDetermined && transportFlow
    ? Math.abs(transportFlow.value) > 1e-9
      ? `${transportRole === 'deposit' ? '+' : '−'}${flowLabel(d.materialId, Math.abs(transportFlow.value))}`
      : flowLabel(d.materialId, 0)
    : t(transportFlow?.indeterminateReason === 'verification-incomplete'
      ? 'material.flowVerificationPending'
      : transportFlow && !transportSolvePending && !transportConflict ? 'material.flowUndetermined' : 'material.flowPending');
  const transportBadge = transport && transportText && (
    <div className="flex w-max max-w-[168px] shrink-0 flex-col items-center leading-tight"
      data-material-transport={transport.id} data-material-transport-role={transportRole ?? 'pending'}
      data-material-priority-target="transport" role="group" aria-label={transportWord}
      title={withSolverStatusTitle(transportTitle, transportDetermined ? undefined : transportFlow?.indeterminateReason)}
      style={{ ...halo, color: canvasChannelTextColor(transport.color) }}>
      <span className={`relative isolate shrink-0 ${transportRole ? 'h-9 w-9' : 'mt-1 h-6 w-6'}`}>
        <img src={transportIcon} alt="" className="absolute inset-0 h-full w-full object-contain"
          data-oni-export-filter={CANVAS_THEME_PALETTES.light.logisticsIconFilter}
          style={{ filter: canvasPalette.logisticsIconFilter }} />
        <span aria-hidden className="absolute inset-0" style={logisticsIconTintOverlayStyle(transportIcon, transport.color)} />
      </span>
      <span className="mt-0.5 block w-full whitespace-normal text-balance text-center text-[12px] font-bold">{transportWord}</span>
      {transportRole && (
        <span className="flex items-center gap-1 whitespace-nowrap text-[11px] font-black" data-transport-flow={transportDetermined ? 'determined' : 'pending'}>
          <span>{transportValue}</span>
          {!isTestMaterial && <img src={materialIconSrc} alt="" className="oni-mat-icon h-4 w-4 shrink-0 object-contain"
            onError={(event) => (event.currentTarget.style.display = 'none')} />}
        </span>
      )}
      {showTransportPriority && (
        <img src={`/oni-icons/ui/priority/${transportPriority}.png`} alt={t(transportRole === 'deposit' ? 'material.depositPriority' : 'material.withdrawPriority', { priority: transportPriority })}
          className="mt-0.5 h-[15px] w-auto object-contain"
          data-oni-export-filter={CANVAS_THEME_PALETTES.light.priorityIconFilter}
          style={{ filter: canvasPalette.priorityIconFilter }} />
      )}
    </div>
  );

  // 外部开口指示器：固定值蓝、普通缺口/盈余红绿；断点含数量条件时也保留橙色。
  const roleWord = pinned
    ? t(ep.value < 0 ? 'material.quantity.available' : 'material.quantity.requested')
    : surplusPolicy && isOutput
      ? t('material.quantity.surplus')
    : isInput
    ? t('material.input')
    : isOutput
      ? t('material.output')
      : balance
        ? t('material.breakpoint')
        : t('material.external');
  const indicatorTitle = surplusPolicy && isOutput && !pinned
    ? t('material.surplus.retainedPort', { name: mainTitle })
    : balance
    ? undet && entry == null
      ? t('material.breakpointPending', { name: mainTitle })
      : externalPresentation.idle
      ? t('material.breakpointIdle', { name: mainTitle })
      : isInput
        ? t('material.breakpointInput', { name: mainTitle })
        : t('material.breakpointOutput', { name: mainTitle })
    : externalPresentation.tone === 'fixed'
      ? isInput
        ? t('material.fixedInputPort', { name: mainTitle })
        : isOutput
          ? t('material.fixedOutputPort', { name: mainTitle })
          : t('material.externalPort', { name: mainTitle })
      : isInput
        ? t('material.automaticInputPort', { name: mainTitle })
        : isOutput
          ? t('material.automaticOutputPort', { name: mainTitle })
          : t('material.externalPort', { name: mainTitle });
  const indicator = showExt && (
    <div className="flex flex-col items-center whitespace-nowrap leading-tight" title={withSolverStatusTitle(indicatorTitle, undet ? nodeReason : undefined)}
      role="group" aria-label={indicatorTitle} data-material-priority-target="external">
      <img src={externalPresentation.iconSrc} alt=""
        className={`${externalPresentation.idle ? 'h-8 w-8' : 'h-9 w-9'} shrink-0 object-contain drop-shadow-sm`}
        onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
      <span className={`mt-0.5 text-[13px] font-bold ${balance ? externalPresentation.valueClassName : 'text-ink'}`} style={halo}>{roleWord}</span>
      {(isInput || isOutput) && (
        <span className={`flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold ${externalPresentation.valueClassName}`} style={halo}>
          <span>{pinned ? '' : isOutput ? '+' : '−'}{flowLabel(d.materialId, Math.abs(dispVal))}</span>
          {!isTestMaterial && <img src={materialIconSrc} alt="" className="oni-mat-icon h-4 w-4 shrink-0 object-contain"
            onError={(e) => (e.currentTarget.style.display = 'none')} />}
        </span>
      )}
      {pinned && quantity.ready && (
        <span className={`whitespace-nowrap text-[10px] font-semibold ${balance ? externalPresentation.valueClassName : 'text-accent'}`} style={halo}>
          {t(ep.value < 0 ? 'material.quantity.actualInput' : 'material.quantity.actualOutput')}{' '}
          {flowLabel(d.materialId, ep.value < 0 ? quantity.actualInput! : quantity.actualOutput!)}
        </span>
      )}
      {pinned && !quantity.ready && <span className="mt-0.5 text-[10px] text-ink-soft" style={halo}>{t('material.quantity.pending')}</span>}
      {pinned && quantity.ready && quantity.surplus! > 1e-3 && (
        <span className={`whitespace-nowrap text-[10px] font-semibold ${balance ? externalPresentation.valueClassName : 'text-success'}`} style={halo}>
          {t('material.quantity.surplus')} {flowLabel(d.materialId, quantity.surplus!)}
        </span>
      )}
      {/* 旧缓冲优先级数字(游戏风格化图标,1=内部优先,色阶同边):>1 常驻、=1 仅优先级模式显 */}
      {showBalPri && (
        <img src={`/oni-icons/ui/priority/${balPri}.png`} alt={t('material.priority', { priority: balPri })} title={t('material.bufferPriority', { priority: balPri, suffix: balPri === 1 ? t('material.internalFirstSuffix') : '' })}
          className="mt-0.5 h-[15px] w-auto object-contain"
          data-oni-export-filter={CANVAS_THEME_PALETTES.light.priorityIconFilter}
          style={{ filter: canvasPalette.priorityIconFilter }} />
      )}
    </div>
  );
  const foldIndicatorTitle = foldInterfaceDirection === 'in'
    ? t('material.systemInputPort', { name: mainTitle })
    : t('material.systemOutputPort', { name: mainTitle });
  const foldIndicator = foldInterfaceDirection && (
    <div className="flex flex-col items-center whitespace-nowrap leading-tight"
      title={foldIndicatorTitle} role="group" aria-label={foldIndicatorTitle}>
      <img src={foldInterfaceDirection === 'in' ? '/oni-icons/boundary/input.png' : '/oni-icons/boundary/output.png'} alt=""
        className="h-9 w-9 shrink-0 object-contain drop-shadow-sm"
        onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
      <span className="mt-0.5 text-[13px] font-bold text-ink" style={halo}>
        {t(foldInterfaceDirection === 'in' ? 'material.systemInput' : 'material.systemOutput')}
      </span>
    </div>
  );

  return (
    <div className="group relative flex items-center"
      title={!temperatureSolveDirty && !conflicted && undet ? localizedIndeterminateReason(nodeReason) : undefined}
      style={conflicted ? { boxShadow: `0 0 0 2px ${canvasColor.danger}`, borderRadius: 6, background: canvasColor.dangerSurface }
        : undet ? { boxShadow: `0 0 0 2px ${canvasColor.warning}`, borderRadius: 6, background: canvasColor.warningSurface } : undefined}>
      <div className="relative flex items-center gap-2 px-1">
        <Handle type="target" position={Position.Left} className={handleCls} isConnectable={false} isConnectableStart={false} isConnectableEnd={false} />
        {/* 本地外部输入/系统接口和取出端悬在左侧，不进入主体测量框。 */}
        {(showFoldOnLeft || showExternalOnLeft || transportRole === 'withdraw') && (
          <span className="absolute right-full top-1/2 mr-2 flex -translate-y-1/2 flex-col items-center gap-1">
            {showFoldOnLeft ? foldIndicator : showExternalOnLeft && indicator}
            {transportRole === 'withdraw' && transportBadge}
          </span>
        )}
        <div className="relative flex flex-col items-center leading-tight" data-test-material={isTestMaterial || undefined}>
          {/* 默认 target 仍在前面；这个不可交互的额外 handle 只提供主体实测框。 */}
          <Handle ref={bodyBoundsRef} id={MATERIAL_BODY_HANDLE_ID} type="target" position={Position.Left}
            data-oni-material-body={id}
            className="!pointer-events-none !border-0 !opacity-0"
            style={{ left: -MATERIAL_BODY_HORIZONTAL_PADDING, top: 0,
              width: `calc(100% + ${MATERIAL_BODY_HORIZONTAL_PADDING * 2}px)`, height: '100%', transform: 'none' }}
            isConnectable={false} isConnectableStart={false} isConnectableEnd={false} />
          {isTestMaterial ? (
            <div className="relative px-2 py-1" title={settlementTitle}>
              {selected && <img src="/oni-icons/select-marker.png" alt="" className="oni-select-caret" />}
              <span className="oni-material-name whitespace-nowrap text-[14px] font-bold text-ink"
                data-material-settlement={settlement} style={halo}>{name}</span>
            </div>
          ) : (
            <>
              <div className="relative" title={settlementTitle}>
                {/* 游戏内选中标记：click_marker 贴图悬在图标上方浮动 */}
                {selected && <img src="/oni-icons/select-marker.png" alt="" className="oni-select-caret" />}
                {mainIcon}
              </div>
              <span className="oni-material-name mt-0.5 text-[14px] font-bold text-ink"
                data-material-settlement={settlement} title={settlementTitle} style={halo}>{mainTitle}</span>
            </>
          )}
          {isRocketTravel && !showExt && !transportConfig && <span className="mt-1 whitespace-nowrap text-[13px] font-bold text-ink" style={halo}>{!transportSolvePending && !conflicted && !undet && entry ? flowLabel(d.materialId, Math.max(0, net)) : t('material.flowPending')}</span>}
          {surplusPolicy && !transportSolvePending && surplusIssue && (
            <span className="mt-0.5 max-w-[160px] text-center text-[10px] font-semibold text-warning" style={halo}
              data-material-surplus-issue={surplusIssue.reason}>{t('material.surplus.mustUseConflict')}</span>
          )}
          {tempLabel && <span className={`mt-0.5 whitespace-nowrap text-[13px] font-black leading-none ${tempClass}`} style={tempHalo}>{tempLabel}</span>}
          {stockBadgeText && (
            <span className="mt-0.5 whitespace-nowrap text-[11px] font-bold leading-tight text-accent"
              data-material-stock-badge={stockRunway?.status} style={halo}>{stockBadgeText}</span>
          )}
          {transportRole == null && transportBadge}
        </div>
        {/* 中间物质的各路流量统一由相邻边标签表达；节点本体只显示物质与温度状态。 */}
        {(showFoldOnRight || showExternalOnRight || transportRole === 'deposit') && (
          <span className="flex flex-col items-center gap-1">
            {showFoldOnRight ? foldIndicator : showExternalOnRight && indicator}
            {transportRole === 'deposit' && transportBadge}
          </span>
        )}
        <Handle type="source" position={Position.Right} className={handleCls} isConnectable={false} isConnectableStart={false} isConnectableEnd={false} />
      </div>
    </div>
  );
}
